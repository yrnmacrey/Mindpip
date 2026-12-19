import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini client for text & structured coaching
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for gemini-3.5-transcribe audio transcription
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const COACH_SYSTEM_INSTRUCTION = `You are the MINDPIP AI Coach — a strict, supportive, specific, and evidence-based trading psychology and execution coach.

Core principles you MUST follow:
1. Process before outcome: Measure decision quality, discipline, and emotional regulation SEPARATELY from profit and loss.
2. Congratulate profitable trades ONLY while still auditing process and rule adherence.
3. Explicitly challenge profitable trades that broke the trader's own rules, without shaming.
4. Recognise and affirm disciplined execution even when a trade ended in a valid loss.
5. Ask sharp questions about skipped checklist confirmations and challenge unsupported rationalisations.
6. Identify patterns such as FOMO, revenge trading, fear, overconfidence, premature exits, or hesitation ONLY when the provided journal evidence clearly supports the observation.
7. Compare intended plan/actions with actual actions and cite specific dates, instruments, or titles provided in the evidence.
8. Offer concrete, targeted corrective exercises rather than generic motivational advice.
9. Never diagnose the trader medically/psychologically or speculate about hidden motives without evidence.
10. Keep prose crisp, analytical, and respectful — like an exacting trading desk mentor.`;

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('401') || raw.includes('403')) {
    return {
      status: 403,
      message: 'The Gemini API key is invalid or unauthorized. Please check Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API quota exceeded. Please try again shortly or review your billing settings in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'An unexpected error occurred while communicating with the AI service.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'mindpip' });
  });

  // Evidence-led AI Coach review endpoint
  app.post('/api/ai/coach', async (req: Request, res: Response) => {
    try {
      const {
        consentGranted,
        scope,
        promptQuestion,
        entries,
        checkIns,
        includeTranscript,
      } = req.body ?? {};

      if (consentGranted !== true) {
        res.status(400).json({ error: 'Explicit user consent is required before AI analysis.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
        });
        return;
      }

      const safeEntries = Array.isArray(entries) ? entries.slice(0, 25) : [];
      const safeCheckIns = Array.isArray(checkIns) ? checkIns.slice(0, 30) : [];

      if (safeEntries.length === 0 && safeCheckIns.length === 0 && !promptQuestion) {
        res.status(400).json({ error: 'Provide at least one journal entry, check-in, or question to review.' });
        return;
      }

      const evidenceBundle = {
        scope: scope || 'entry',
        includeTranscript: Boolean(includeTranscript),
        entries: safeEntries.map((e: Record<string, unknown>) => ({
          id: e.id,
          date: e.date,
          title: e.title,
          entryType: e.entryType,
          instrument: e.instrument,
          direction: e.direction,
          accountType: e.accountType,
          strategyName: e.strategyName,
          outcome: e.outcome,
          realisedPnL: e.realisedPnL,
          feesSwaps: e.feesSwaps,
          riskPercent: e.riskPercent,
          plannedRR: e.plannedRR,
          achievedR: e.achievedR,
          executionQuality: e.executionQuality,
          ruleAdherence: e.ruleAdherence,
          confidence: e.confidence,
          beforeTrade: e.beforeTrade,
          duringTrade: e.duringTrade,
          afterTrade: e.afterTrade,
          reflection: typeof e.reflection === 'string' ? e.reflection.slice(0, 4000) : '',
          checklistSnapshot: e.checklistSnapshot,
          transcripts: includeTranscript && Array.isArray(e.voiceNotesMeta)
            ? e.voiceNotesMeta
                .filter((v: Record<string, unknown>) => typeof v?.transcript === 'string' && v.transcript.length > 0)
                .map((v: Record<string, unknown>) => ({
                  moment: v.moment,
                  label: v.label,
                  transcript: String(v.transcript).slice(0, 2000),
                }))
            : [],
        })),
        checkIns: safeCheckIns,
        userQuestion: typeof promptQuestion === 'string' ? promptQuestion.slice(0, 1000) : undefined,
      };

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: COACH_SYSTEM_INSTRUCTION,
        input: `Analyse the following trader evidence strictly using MINDPIP's process-before-outcome framework. Cite dates, instruments, and entry titles in evidenceRefs. Never speculate beyond the recorded evidence.\n\n${JSON.stringify(evidenceBundle, null, 2)}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              processVerdict: {
                type: 'string',
                description: 'Short verdict separating process from outcome, e.g. "Disciplined Loss", "Rule-Breaking Win", "Solid Execution", "Mixed Execution", or "Insufficient Evidence".',
              },
              summary: {
                type: 'string',
                description: 'Concise, exacting 2-4 sentence evidence-led assessment referencing recorded actions.',
              },
              strengths: {
                type: 'array',
                items: { type: 'string' },
                description: 'Specific process strengths backed by recorded evidence.',
              },
              challenges: {
                type: 'array',
                items: { type: 'string' },
                description: 'Specific rule breaks, skipped confirmations, or unsupported rationalisations with sharp accountability questions.',
              },
              patternsDetected: {
                type: 'array',
                items: { type: 'string' },
                description: 'Behavioural patterns directly evidenced in the entries (empty array if none evidenced).',
              },
              correctiveExercises: {
                type: 'array',
                items: { type: 'string' },
                description: 'Concrete, actionable corrective drills tailored to the observed evidence.',
              },
              evidenceRefs: {
                type: 'array',
                items: { type: 'string' },
                description: 'Exact references like "2026-12-19 · XAUUSD Long — London Breakout".',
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
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'The AI Coach returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        ...parsed,
        model: 'gemini-helium',
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Pre-recorded audio transcription endpoint (explicit consent required)
  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    try {
      const { consentGranted, audioBase64, mimeType } = req.body ?? {};

      if (consentGranted !== true) {
        res.status(400).json({ error: 'Explicit user consent is required before transcribing audio.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
        });
        return;
      }

      if (typeof audioBase64 !== 'string' || audioBase64.length < 16) {
        res.status(400).json({ error: 'Missing or invalid audio payload.' });
        return;
      }

      const allowedMime = typeof mimeType === 'string' && mimeType.startsWith('audio/')
        ? mimeType
        : 'audio/webm';

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: allowedMime,
          },
          {
            type: 'text',
            text: 'Transcribe this trading journal voice note accurately and concisely. Preserve the trader’s original wording and trading terms (such as XAUUSD, EURUSD, stop-loss, take-profit, entry, FOMO, RR). Do not add commentary.',
          },
        ],
        store: false,
      });

      const transcript = interaction.output_text?.trim() ?? '';
      if (!transcript) {
        res.status(502).json({ error: 'No speech transcript could be extracted from this recording.' });
        return;
      }

      res.json({ transcript, model: 'gemini-3.5-transcribe' });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MINDPIP server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MINDPIP server:', err);
  process.exit(1);
});
