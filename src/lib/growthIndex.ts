import type { GrowthDimensionScore, JournalEntry, PsychCheckIn } from '../types/mindpip';

export const METHODOLOGY_VERSION = 'v1.0';

export interface GrowthIndexResult {
  methodologyVersion: string;
  compositeScore: number | null;
  confidenceLabel: 'Unavailable' | 'Low' | 'Moderate' | 'High';
  evidenceCount: number;
  dimensions: GrowthDimensionScore[];
  baselineDelta: number | null;
  consistencyLabel: string;
}

// Blueprint exact formula:
// 0.20A + 0.25R + 0.25D + 0.15P + 0.15L
// Insufficient evidence displays as Unavailable — NEVER zero or fabricated.
export function calculateGrowthIndex(
  entries: JournalEntry[],
  checkIns: PsychCheckIn[],
  baselineScore?: number | null
): GrowthIndexResult {
  const trades = entries.filter((e) => e.entryType === 'trade');
  const ratedRuleTrades = trades.filter((e) => e.ruleAdherence && e.ruleAdherence !== 'Unrated');
  const ratedExecTrades = trades.filter((e) => e.executionQuality && e.executionQuality !== 'Unrated');
  const checklistTrades = trades.filter((e) => e.checklistSnapshot && e.checklistSnapshot.items.length > 0);
  const reflectiveEntries = entries.filter(
    (e) =>
      (e.reflection && e.reflection.trim().length >= 30) ||
      (e.afterTrade?.lessons && e.afterTrade.lessons.trim().length >= 20) ||
      (e.voiceNotesMeta && e.voiceNotesMeta.length > 0)
  );
  const triggerCheckIns = checkIns.filter(
    (c) => (c.trigger && c.trigger.trim().length > 0) || (c.emotionLabel && c.emotionLabel.trim().length > 0)
  );
  const regCheckIns = checkIns.filter((c) => typeof c.emotionIntensity === 'number');

  // 1. Emotional Awareness (20%): Requires >= 2 check-ins with mood/emotion/trigger logged
  let awarenessScore: number | null = null;
  if (triggerCheckIns.length >= 2) {
    const detailed = triggerCheckIns.filter(
      (c) => c.trigger && c.trigger.trim().length > 0 && c.emotionLabel && c.emotionLabel.trim().length > 0
    ).length;
    const beforeAndAfter = new Set(checkIns.map((c) => c.phase)).size;
    const depthRatio = detailed / triggerCheckIns.length;
    const phaseCoverage = Math.min(1, beforeAndAfter / 3);
    awarenessScore = Math.round((0.6 * depthRatio + 0.4 * phaseCoverage) * 100);
  }

  // 2. Emotional Regulation (25%): Requires >= 2 intensity check-ins or post-trade emotional responses
  let regulationScore: number | null = null;
  const regEvidence = regCheckIns.length + trades.filter((t) => t.duringTrade?.emotionalChanges || t.afterTrade?.emotionalResponse).length;
  if (regCheckIns.length >= 2) {
    const avgIntensity = regCheckIns.reduce((sum, c) => sum + c.emotionIntensity, 0) / regCheckIns.length;
    const lossAcceptVals = regCheckIns.map((c) => c.lossAcceptance).filter((v): v is number => typeof v === 'number');
    const readinessVals = regCheckIns.map((c) => c.readiness).filter((v): v is number => typeof v === 'number');
    // Moderate/composed intensity scores higher than extreme spikes; loss acceptance boosts score
    const composure = Math.max(0, Math.min(100, 100 - Math.max(0, avgIntensity - 4) * 12));
    const acceptanceScore = lossAcceptVals.length > 0
      ? (lossAcceptVals.reduce((a, b) => a + b, 0) / lossAcceptVals.length) * 10
      : composure;
    const readinessScore = readinessVals.length > 0
      ? (readinessVals.reduce((a, b) => a + b, 0) / readinessVals.length) * 10
      : composure;
    regulationScore = Math.round(0.45 * composure + 0.3 * acceptanceScore + 0.25 * readinessScore);
  }

  // 3. Discipline / Rule Adherence (25%): Requires >= 2 trades with explicit rule adherence rating
  let disciplineScore: number | null = null;
  if (ratedRuleTrades.length >= 2) {
    const total = ratedRuleTrades.reduce((acc, t) => {
      if (t.ruleAdherence === 'Followed') return acc + 100;
      if (t.ruleAdherence === 'Minor Deviation') return acc + 55;
      return acc + 10;
    }, 0);
    const ruleAvg = total / ratedRuleTrades.length;
    if (checklistTrades.length > 0) {
      const mandatoryAvg =
        checklistTrades.reduce((acc, t) => {
          const mand = t.checklistSnapshot!.items.filter((i) => i.mandatory);
          if (mand.length === 0) return acc + 100;
          const done = mand.filter((i) => i.checked).length;
          return acc + (done / mand.length) * 100;
        }, 0) / checklistTrades.length;
      disciplineScore = Math.round(0.75 * ruleAvg + 0.25 * mandatoryAvg);
    } else {
      disciplineScore = Math.round(ruleAvg);
    }
  }

  // 4. Patience / Impulse Control (15%): Requires >= 2 trades rated for execution or check-ins with urges
  let patienceScore: number | null = null;
  const urgeCheckIns = checkIns.filter((c) => c.urge && c.urge.trim().length > 0);
  if (ratedExecTrades.length >= 2 || urgeCheckIns.length >= 2) {
    const execPart =
      ratedExecTrades.length > 0
        ? ratedExecTrades.reduce((acc, t) => {
            if (t.executionQuality === 'A') return acc + 100;
            if (t.executionQuality === 'B') return acc + 78;
            if (t.executionQuality === 'C') return acc + 52;
            return acc + 25;
          }, 0) / ratedExecTrades.length
        : 60;
    const controlledCount = urgeCheckIns.filter((c) => {
      const txt = (c.actionTaken || '').toLowerCase();
      return txt.includes('waited') || txt.includes('followed') || txt.includes('skipped') || txt.includes('no trade') || txt.includes('paused');
    }).length;
    const urgePart = urgeCheckIns.length > 0 ? (controlledCount / urgeCheckIns.length) * 100 : execPart;
    patienceScore = Math.round(0.6 * execPart + 0.4 * urgePart);
  }

  // 5. Self-reflection / Learning (15%): Requires >= 2 reflective entries (quality over volume — never inflated simply by count!)
  let reflectionScore: number | null = null;
  if (reflectiveEntries.length >= 2) {
    const withLessons = reflectiveEntries.filter(
      (e) => e.afterTrade?.lessons && e.afterTrade.lessons.trim().length >= 15
    ).length;
    const withNextAction = reflectiveEntries.filter(
      (e) => e.afterTrade?.nextAction && e.afterTrade.nextAction.trim().length >= 10
    ).length;
    const lessonRatio = withLessons / reflectiveEntries.length;
    const actionRatio = withNextAction / reflectiveEntries.length;
    reflectionScore = Math.round((0.5 * lessonRatio + 0.35 * actionRatio + 0.15) * 100);
  }

  const dimensions: GrowthDimensionScore[] = [
    {
      key: 'awareness',
      label: 'Emotional awareness',
      weight: 0.2,
      score: awarenessScore,
      evidenceCount: triggerCheckIns.length,
      available: awarenessScore !== null,
      note:
        awarenessScore !== null
          ? `Based on ${triggerCheckIns.length} labelled check-ins across ${new Set(checkIns.map((c) => c.phase)).size} phase(s).`
          : 'Requires at least 2 check-ins with emotion or trigger logged.',
    },
    {
      key: 'regulation',
      label: 'Emotional regulation',
      weight: 0.25,
      score: regulationScore,
      evidenceCount: regEvidence,
      available: regulationScore !== null,
      note:
        regulationScore !== null
          ? `Derived from ${regCheckIns.length} intensity ratings, readiness, and willingness to accept a loss.`
          : 'Requires at least 2 psychology check-ins with intensity ratings.',
    },
    {
      key: 'discipline',
      label: 'Discipline / rule adherence',
      weight: 0.25,
      score: disciplineScore,
      evidenceCount: ratedRuleTrades.length + checklistTrades.length,
      available: disciplineScore !== null,
      note:
        disciplineScore !== null
          ? `Derived from ${ratedRuleTrades.length} rule-rated trades and ${checklistTrades.length} checklist snapshots (independent of P&L).`
          : 'Requires at least 2 trades with Rule Adherence rated.',
    },
    {
      key: 'patience',
      label: 'Patience / impulse control',
      weight: 0.15,
      score: patienceScore,
      evidenceCount: ratedExecTrades.length + urgeCheckIns.length,
      available: patienceScore !== null,
      note:
        patienceScore !== null
          ? `Based on ${ratedExecTrades.length} execution ratings and ${urgeCheckIns.length} logged urges.`
          : 'Requires at least 2 execution-rated trades or urge check-ins.',
    },
    {
      key: 'reflection',
      label: 'Self-reflection / learning',
      weight: 0.15,
      score: reflectionScore,
      evidenceCount: reflectiveEntries.length,
      available: reflectionScore !== null,
      note:
        reflectionScore !== null
          ? `Quality ratio across ${reflectiveEntries.length} reflective records (never inflated by entry count alone).`
          : 'Requires at least 2 reflective journal entries or lessons.',
    },
  ];

  const allAvailable = dimensions.every((d) => d.available && d.score !== null);
  const compositeScore = allAvailable
    ? Math.round(
        0.2 * (awarenessScore ?? 0) +
          0.25 * (regulationScore ?? 0) +
          0.25 * (disciplineScore ?? 0) +
          0.15 * (patienceScore ?? 0) +
          0.15 * (reflectionScore ?? 0)
      )
    : null;

  const evidenceCount = entries.length + checkIns.length;
  let confidenceLabel: GrowthIndexResult['confidenceLabel'] = 'Unavailable';
  if (allAvailable) {
    if (evidenceCount >= 18) confidenceLabel = 'High';
    else if (evidenceCount >= 8) confidenceLabel = 'Moderate';
    else confidenceLabel = 'Low';
  }

  // Consistency across recent rule-adherence ratings
  let consistencyLabel = 'Insufficient data';
  if (ratedRuleTrades.length >= 3) {
    const followedPct = Math.round(
      (ratedRuleTrades.filter((t) => t.ruleAdherence === 'Followed').length / ratedRuleTrades.length) * 100
    );
    consistencyLabel = `${followedPct}% full rule adherence (${ratedRuleTrades.length} trades)`;
  }

  return {
    methodologyVersion: METHODOLOGY_VERSION,
    compositeScore,
    confidenceLabel,
    evidenceCount,
    dimensions,
    baselineDelta:
      compositeScore !== null && typeof baselineScore === 'number'
        ? compositeScore - baselineScore
        : null,
    consistencyLabel,
  };
}
