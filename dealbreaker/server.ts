import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AnalystNotes,
  DifficultyLevel,
  IndustryOption,
  LendingDecision,
  SubmittedRecommendation,
} from './src/types/dealbreaker.ts';
import {
  deleteCase,
  getCase,
  saveCase,
  toPublicCaseState,
} from './server/caseStore.ts';
import {
  generateNewCase,
  runCreditAssessment,
  runManagementInterviewTurn,
} from './server/caseService.ts';
import { GeminiServiceError } from './server/geminiClient.ts';
import { logDiag } from './server/logger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_INDUSTRIES = new Set<IndustryOption>([
  'Random',
  'Manufacturing',
  'Transportation',
  'Hospitality',
  'Construction',
  'Healthcare',
  'Wholesale distribution',
  'Technology',
  'Professional services',
]);

const VALID_DIFFICULTIES = new Set<DifficultyLevel>(['beginner', 'intermediate', 'advanced']);

const VALID_DECISIONS = new Set<LendingDecision>([
  'Approve',
  'Approve with Conditions',
  'Defer Pending Additional Information',
  'Decline',
]);

function validateRecommendationInput(body: {
  decision?: unknown;
  supportingReasoning?: unknown;
  safeguardsAndNextSteps?: unknown;
}): { ok: true; data: SubmittedRecommendation } | { ok: false; fieldErrors: Record<string, string>; message: string } {
  const fieldErrors: Record<string, string> = {};
  const decision = typeof body.decision === 'string' ? body.decision.trim() : '';
  const supportingReasoning = typeof body.supportingReasoning === 'string' ? body.supportingReasoning.trim() : '';
  const safeguardsAndNextSteps = typeof body.safeguardsAndNextSteps === 'string' ? body.safeguardsAndNextSteps.trim() : '';

  if (!VALID_DECISIONS.has(decision as LendingDecision)) {
    fieldErrors.decision = 'Please select one of the four lending decisions.';
  }

  const reasoningWords = supportingReasoning.split(/\s+/).filter(Boolean);
  if (supportingReasoning.length < 40 || reasoningWords.length < 8) {
    fieldErrors.supportingReasoning =
      'Please provide substantive supporting reasoning grounded in the borrower’s financials and risks (at least 8 words).';
  }

  const safeguardWords = safeguardsAndNextSteps.split(/\s+/).filter(Boolean);
  if (decision === 'Approve with Conditions' || decision === 'Defer Pending Additional Information') {
    if (safeguardsAndNextSteps.length < 20 || safeguardWords.length < 4) {
      fieldErrors.safeguardsAndNextSteps =
        decision === 'Approve with Conditions'
          ? 'Please specify concrete loan conditions, covenants, or collateral safeguards.'
          : 'Please specify the additional information or due diligence items required before making a decision.';
    }
  } else if (safeguardsAndNextSteps.length < 12 || safeguardWords.length < 3) {
    fieldErrors.safeguardsAndNextSteps =
      decision === 'Decline'
        ? 'Please note the key rationale or constructive next steps to communicate with the borrower.'
        : 'Please note standard monitoring covenants, reporting conditions, or closing next steps.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      message: 'Please complete all required recommendation fields before submitting for assessment.',
    };
  }

  return {
    ok: true,
    data: {
      decision: decision as LendingDecision,
      supportingReasoning,
      safeguardsAndNextSteps,
      submittedAt: new Date().toISOString(),
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Create a fresh credit case
  app.post('/api/cases', async (req, res) => {
    const requestId = crypto.randomUUID();
    const reqStart = Date.now();
    try {
      const requestedIndustry = (req.body?.industry ?? 'Random') as IndustryOption;
      const requestedDifficulty = (req.body?.difficulty ?? 'intermediate') as DifficultyLevel;

      const industry: IndustryOption = VALID_INDUSTRIES.has(requestedIndustry) ? requestedIndustry : 'Random';
      const difficulty: DifficultyLevel = VALID_DIFFICULTIES.has(requestedDifficulty)
        ? requestedDifficulty
        : 'intermediate';

      logDiag('api_cases', 'request_received', { requestId, industry, difficulty });

      const record = await generateNewCase(industry, difficulty, requestId);
      saveCase(record);

      logDiag('api_cases', 'request_succeeded', {
        requestId,
        caseId: record.caseId,
        durationMs: Date.now() - reqStart,
      });

      res.status(201).json(toPublicCaseState(record));
    } catch (err) {
      const durationMs = Date.now() - reqStart;
      if (err instanceof GeminiServiceError) {
        logDiag(
          'api_cases',
          'request_failed',
          { requestId, statusCode: err.statusCode, code: err.code, message: err.message, durationMs },
          'error'
        );
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      logDiag('api_cases', 'request_failed_unexpected', { requestId, message, durationMs }, 'error');
      res.status(500).json({ error: 'Failed to generate credit case. Please try again.' });
    }
  });

  // Get active public case state
  app.get('/api/cases/:caseId', (req, res) => {
    const record = getCase(req.params.caseId);
    if (!record) {
      res.status(404).json({ error: 'Case session not found or expired. Please start a new case.' });
      return;
    }
    res.json(toPublicCaseState(record));
  });

  // Save analyst notes
  app.put('/api/cases/:caseId/notes', (req, res) => {
    const record = getCase(req.params.caseId);
    if (!record) {
      res.status(404).json({ error: 'Case session not found.' });
      return;
    }
    const notes = req.body?.analystNotes as Partial<AnalystNotes> | undefined;
    if (!notes || typeof notes !== 'object') {
      res.status(400).json({ error: 'Invalid notes payload.' });
      return;
    }
    record.analystNotes = {
      observations: typeof notes.observations === 'string' ? notes.observations.slice(0, 4000) : record.analystNotes.observations,
      strengths: typeof notes.strengths === 'string' ? notes.strengths.slice(0, 4000) : record.analystNotes.strengths,
      risks: typeof notes.risks === 'string' ? notes.risks.slice(0, 4000) : record.analystNotes.risks,
      dueDiligence: typeof notes.dueDiligence === 'string' ? notes.dueDiligence.slice(0, 4000) : record.analystNotes.dueDiligence,
    };
    res.json({ analystNotes: record.analystNotes });
  });

  // Update allowed workflow stage (server enforces stage gating)
  app.put('/api/cases/:caseId/stage', (req, res) => {
    const record = getCase(req.params.caseId);
    if (!record) {
      res.status(404).json({ error: 'Case session not found.' });
      return;
    }
    const targetStage = req.body?.stage;
    if (targetStage === 'investigation' || targetStage === 'recommendation') {
      record.stage = targetStage;
      res.json(toPublicCaseState(record));
      return;
    }
    if ((targetStage === 'assessment' || targetStage === 'completed') && record.originalAssessment) {
      record.stage = targetStage;
      res.json(toPublicCaseState(record));
      return;
    }
    res.status(403).json({
      error: 'Cannot access assessment stage before submitting a complete lending recommendation.',
    });
  });

  // Management interview message
  app.post('/api/cases/:caseId/interview', async (req, res) => {
    const record = getCase(req.params.caseId);
    if (!record) {
      res.status(404).json({ error: 'Case session not found or expired.' });
      return;
    }
    if (record.inFlight) {
      res.status(409).json({ error: 'A request is already being processed for this case.' });
      return;
    }

    const messageText = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!messageText) {
      res.status(400).json({ error: 'Please enter a question or observation before sending.' });
      return;
    }
    if (messageText.length > 2000) {
      res.status(400).json({ error: 'Message exceeds the 2,000-character limit.' });
      return;
    }

    record.inFlight = true;
    const reqStart = Date.now();
    logDiag('api_interview', 'request_received', { caseId: record.caseId, messageLength: messageText.length });
    try {
      const userMsg = {
        id: crypto.randomUUID(),
        role: 'user' as const,
        content: messageText,
        timestamp: new Date().toISOString(),
      };

      const replyMsg = await runManagementInterviewTurn(record, messageText);
      record.messages.push(userMsg, replyMsg);

      logDiag('api_interview', 'request_succeeded', {
        caseId: record.caseId,
        responseType: replyMsg.responseType,
        durationMs: Date.now() - reqStart,
      });

      res.json({
        userMessage: userMsg,
        replyMessage: replyMsg,
        messages: record.messages,
      });
    } catch (err) {
      const durationMs = Date.now() - reqStart;
      if (err instanceof GeminiServiceError) {
        logDiag(
          'api_interview',
          'request_failed',
          { caseId: record.caseId, statusCode: err.statusCode, code: err.code, message: err.message, durationMs },
          'error'
        );
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      logDiag('api_interview', 'request_failed_unexpected', { caseId: record.caseId, message, durationMs }, 'error');
      res.status(500).json({ error: 'Unable to obtain management response. Please retry.' });
    } finally {
      record.inFlight = false;
    }
  });

  // Submit or revise lending recommendation for assessment
  app.post('/api/cases/:caseId/assess', async (req, res) => {
    const record = getCase(req.params.caseId);
    if (!record) {
      res.status(404).json({ error: 'Case session not found or expired.' });
      return;
    }
    if (record.inFlight) {
      res.status(409).json({ error: 'An assessment is already in progress for this case.' });
      return;
    }

    const validation = validateRecommendationInput(req.body ?? {});
    if (!validation.ok) {
      res.status(400).json({
        error: validation.message,
        fieldErrors: validation.fieldErrors,
      });
      return;
    }

    record.inFlight = true;
    const reqStart = Date.now();
    const isRevision = record.originalSubmission !== null && record.originalAssessment !== null;
    logDiag('api_assess', 'request_received', { caseId: record.caseId, isRevision, decision: validation.data.decision });
    try {
      const assessment = await runCreditAssessment(record, validation.data, isRevision);

      if (!isRevision) {
        record.originalSubmission = validation.data;
        record.originalAssessment = assessment;
      } else {
        record.revisedSubmission = validation.data;
        record.revisedAssessment = assessment;
      }

      record.stage = 'assessment';
      logDiag('api_assess', 'request_succeeded', {
        caseId: record.caseId,
        isRevision,
        durationMs: Date.now() - reqStart,
      });
      res.json(toPublicCaseState(record));
    } catch (err) {
      const durationMs = Date.now() - reqStart;
      if (err instanceof GeminiServiceError) {
        logDiag(
          'api_assess',
          'request_failed',
          { caseId: record.caseId, statusCode: err.statusCode, code: err.code, message: err.message, durationMs },
          'error'
        );
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      logDiag('api_assess', 'request_failed_unexpected', { caseId: record.caseId, message, durationMs }, 'error');
      res.status(500).json({ error: 'Unable to complete credit assessment. Your recommendation has been preserved—please retry.' });
    } finally {
      record.inFlight = false;
    }
  });

  // Delete / reset a case session
  app.delete('/api/cases/:caseId', (req, res) => {
    deleteCase(req.params.caseId);
    res.json({ reset: true });
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist', 'index.html'));

  if (isProd) {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Dealbreaker server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Dealbreaker server:', err);
  process.exit(1);
});
