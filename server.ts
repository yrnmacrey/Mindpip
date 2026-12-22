import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Dynamic server-side Gemini clients (picks up GEMINI_API_KEY changes immediately)
let cachedTextKey = '';
let cachedTextClient: GoogleGenAI | null = null;
let cachedAudioKey = '';
let cachedAudioClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!cachedTextClient || cachedTextKey !== apiKey) {
    cachedTextKey = apiKey;
    cachedTextClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedTextClient;
}

// Dedicated v1beta client for pre-recorded audio transcription (SDK >= 3.0 defaults to v1)
function getAudioAiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!cachedAudioClient || cachedAudioKey !== apiKey) {
    cachedAudioKey = apiKey;
    cachedAudioClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAudioClient;
}

const COACH_SYSTEM_INSTRUCTION = `You are the TradeMind Trading Psychology & Process Coach.
Your philosophy: "The trader is the edge." You evaluate trading behavior strictly on process, discipline, emotional regulation, risk adherence, and patience—NEVER purely on whether a trade made or lost money.
Always separate:
- Financial outcome (Win/Loss/P&L) vs execution quality (A/B/C/D) and rule adherence (Followed/Minor Deviation/Rule Break).
- Explicitly call out "profitable rule-breaks" (lucky wins that reinforce bad habits) and praise "disciplined losses" (losses where the plan and risk limits held).
- Strictly respect account separation between Live and Demo trades.
Be direct, objective, supportive, and grounded only in the journal evidence provided. Do not invent facts or prices not present in the input. Do not give financial advice or trade signals.`;

const REVIEW_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    processVerdict: {
      type: 'string',
      description:
        'Short 2-4 word process verdict, e.g. Disciplined Execution, Disciplined Loss, Profitable Rule-Break, Impulsive Entry, Strong Patience.',
    },
    summary: {
      type: 'string',
      description: 'Focused 2-4 sentence behavioral and process summary based strictly on the provided evidence.',
    },
    strengths: {
      type: 'array',
      items: { type: 'string' },
      description: 'Concrete discipline, risk, or emotional-regulation strengths observed.',
    },
    challenges: {
      type: 'array',
      items: { type: 'string' },
      description: 'Specific process leaks, rule deviations, or emotional friction points observed.',
    },
    patternsDetected: {
      type: 'array',
      items: { type: 'string' },
      description: 'Recurring behavioral or psychological patterns grounded in the logged entries.',
    },
    correctiveExercises: {
      type: 'array',
      items: { type: 'string' },
      description: 'Practical, immediately actionable drills or rules to apply before the next session.',
    },
    evidenceRefs: {
      type: 'array',
      items: { type: 'string' },
      description: 'Short citations to dates, pairs, or quotes from the provided entries/check-ins.',
    },
  },
  required: [
    'processVerdict',
    'summary',
    'strengths',
    'challenges',
    'patternsDetected',
    'correctiveExercises',
    'evidenceRefs',
  ],
};

function sanitizeApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|invalid api key|PERMISSION_DENIED|403/i.test(raw)) {
    return {
      status: 403,
      message: 'Please check your GEMINI_API_KEY in Settings > Secrets and try again.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message: 'Gemini API quota reached. Wait a moment and try again, or select a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return {
      status: 404,
      message: 'Requested Gemini model endpoint was not found. Please verify SDK and model configuration.',
    };
  }
  return {
    status: 500,
    message: raw.slice(0, 300) || 'AI request failed unexpectedly.',
  };
}

function parseJsonReview(rawText: string | undefined): Record<string, unknown> {
  const cleaned = (rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('The AI coach returned an empty response. Please try again.');
  }
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;
  const asStringList = (val: unknown): string[] =>
    Array.isArray(val) ? val.map((item) => String(item).trim()).filter(Boolean).slice(0, 12) : [];

  return {
    processVerdict: String(parsed.processVerdict || 'Process Review').trim().slice(0, 80),
    summary: String(parsed.summary || '').trim().slice(0, 1800),
    strengths: asStringList(parsed.strengths),
    challenges: asStringList(parsed.challenges),
    patternsDetected: asStringList(parsed.patternsDetected),
    correctiveExercises: asStringList(parsed.correctiveExercises),
    evidenceRefs: asStringList(parsed.evidenceRefs),
  };
}

function ensureApiKey(res: Response): boolean {
  if (!(process.env.GEMINI_API_KEY || '').trim()) {
    res.status(503).json({
      error: 'Add your GEMINI_API_KEY in Settings > Secrets to enable AI Coach reviews and voice transcription.',
    });
    return false;
  }
  return true;
}

const app = express();
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, aiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()) });
});

app.post('/api/ai/review-entry', async (req: Request, res: Response) => {
  try {
    if (!ensureApiKey(res)) return;
    const body = (req.body || {}) as {
      consentGranted?: boolean;
      entry?: Record<string, unknown>;
      checkIns?: unknown[];
      includeTranscript?: boolean;
      transcripts?: string[];
    };

    if (!body.consentGranted) {
      res.status(400).json({ error: 'Explicit trader consent is required before running an AI Coach review.' });
      return;
    }
    if (!body.entry || typeof body.entry !== 'object') {
      res.status(400).json({ error: 'Journal entry payload is required.' });
      return;
    }

    const promptPayload = {
      scope: 'single_entry',
      entry: body.entry,
      linkedCheckIns: Array.isArray(body.checkIns) ? body.checkIns.slice(0, 20) : [],
      voiceTranscripts:
        body.includeTranscript && Array.isArray(body.transcripts)
          ? body.transcripts.map((t) => String(t).slice(0, 4000)).slice(0, 8)
          : [],
    };

    const interaction = await getAiClient().interactions.create({
      model: 'gemini-helium',
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      input: [
        {
          type: 'text',
          text: `Review this single trading journal book and return a grounded, process-first JSON critique.\n\n${JSON.stringify(
            promptPayload,
            null,
            2
          )}`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: REVIEW_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const parsed = parseJsonReview(interaction.output_text);
    res.json({ ...parsed, model: 'gemini-helium' });
  } catch (err) {
    const info = sanitizeApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/ai/audit-patterns', async (req: Request, res: Response) => {
  try {
    if (!ensureApiKey(res)) return;
    const body = (req.body || {}) as {
      consentGranted?: boolean;
      accountScope?: string;
      entries?: unknown[];
      checkIns?: unknown[];
      weeklyPlans?: unknown[];
    };

    if (!body.consentGranted) {
      res.status(400).json({ error: 'Explicit trader consent is required before running a pattern audit.' });
      return;
    }

    const entries = Array.isArray(body.entries) ? body.entries.slice(0, 60) : [];
    const checkIns = Array.isArray(body.checkIns) ? body.checkIns.slice(0, 60) : [];
    if (entries.length === 0 && checkIns.length === 0) {
      res.status(400).json({ error: 'Log at least one journal entry or psychology check-in before running an audit.' });
      return;
    }

    const accountScope = ['Live', 'Demo', 'Combined'].includes(String(body.accountScope))
      ? String(body.accountScope)
      : 'Live';

    const promptPayload = {
      scope: 'pattern_audit',
      accountScope,
      entries,
      checkIns,
      weeklyPlans: Array.isArray(body.weeklyPlans) ? body.weeklyPlans.slice(0, 12) : [],
    };

    const interaction = await getAiClient().interactions.create({
      model: 'gemini-helium',
      system_instruction: `${COACH_SYSTEM_INSTRUCTION}\n\nAccount scope for this audit: ${accountScope}. Flag any differences between Live and Demo behavior if Combined is requested.`,
      input: [
        {
          type: 'text',
          text: `Perform a multi-entry behavioral and psychological pattern audit across the trader's ${accountScope} records. Identify repeating leaks, strengths, emotional triggers, rule adherence trends, and concrete drills.\n\n${JSON.stringify(
            promptPayload,
            null,
            2
          )}`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: REVIEW_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const parsed = parseJsonReview(interaction.output_text);
    res.json({ ...parsed, model: 'gemini-helium' });
  } catch (err) {
    const info = sanitizeApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
  try {
    if (!ensureApiKey(res)) return;
    const body = (req.body || {}) as {
      consentGranted?: boolean;
      audioBase64?: string;
      mimeType?: string;
    };

    if (!body.consentGranted) {
      res.status(400).json({ error: 'Explicit consent is required before transcribing a voice note.' });
      return;
    }
    if (!body.audioBase64 || typeof body.audioBase64 !== 'string') {
      res.status(400).json({ error: 'Audio data is required for transcription.' });
      return;
    }

    const cleanBase64 = body.audioBase64.replace(/^data:[^;]+;base64,/, '');
    const rawMime = String(body.mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    const safeMime = rawMime.startsWith('audio/') ? rawMime : 'audio/webm';

    const interaction = await getAudioAiClient().interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: cleanBase64,
          mime_type: safeMime,
        },
        {
          type: 'text',
          text: 'Transcribe this trading journal voice note accurately, preserving trading terms, currency pairs, prices, and emotional expressions. Output only the clean transcript text.',
        },
      ],
      store: false,
    });

    const transcript = (interaction.output_text || '').trim();
    if (!transcript) {
      res.status(502).json({ error: 'No speech could be transcribed from this recording.' });
      return;
    }

    res.json({ transcript, model: 'gemini-3.5-transcribe' });
  } catch (err) {
    const info = sanitizeApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req: Request, res: Response, next: NextFunction) => {
        if (req.method !== 'GET' || req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TradeMind server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TradeMind server:', err);
  process.exit(1);
});
