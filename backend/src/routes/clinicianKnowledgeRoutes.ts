import { Router, Request, Response, NextFunction } from 'express';
import { ENV } from '../config/env.js';
import { searchKnowledge } from '../services/rag/retrieve.js';
import { rateLimit } from '../services/rateLimit.js';
import { apiError, serverError } from '../services/validation.js';
import { apiLimiter } from '../services/apiLimit.js';

/**
 * Clinician knowledge search (RAG over the audience='clinician' collection ONLY).
 *
 * Access model — read this before changing it:
 * - This is NOT a doctor account system, and it is deliberately NOT reachable with a patient session
 *   (no `authenticate`/`requirePatient` here) nor from the public share page (no share token is accepted).
 * - The single gate is the X-Clinician-Session header, compared against ENV.CLINICIAN_SESSION_TOKEN.
 *   That token is a PLACEHOLDER for the future clinician verification session (the short-lived, single-use
 *   session a patient starts during a visit, proposed in the MARJEA proposals doc): when that session exists,
 *   this middleware is where its validated session id will be checked instead of a shared token.
 * - When CLINICIAN_SESSION_TOKEN is empty the endpoint answers 503 (disabled), never open-by-default.
 */
export const clinicianKnowledgeRouter = Router();

function requireClinicianSession(req: Request, res: Response, next: NextFunction): void {
  if (!ENV.CLINICIAN_SESSION_TOKEN) {
    res.status(503).json(apiError('CLINICIAN_SESSION_NOT_CONFIGURED', 'Clinician knowledge search is not enabled on this server.'));
    return;
  }
  if (req.header('x-clinician-session') !== ENV.CLINICIAN_SESSION_TOKEN) {
    res.status(401).json(apiError('CLINICIAN_SESSION_REQUIRED', 'A valid clinician session is required.'));
    return;
  }
  next();
}

const burst = rateLimit({ windowMs: 10_000, max: 12, key: (req) => `clinician-knowledge:${req.ip}`, code: 'RATE_LIMITED', message: 'Slow down a little and try again in a few seconds.' });

// POST /api/clinician-knowledge/search  { question, language? }  -> cited guideline passages, clinician collection only
clinicianKnowledgeRouter.post('/search', apiLimiter, requireClinicianSession, burst, async (req: Request, res: Response): Promise<void> => {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 1000) : '';
  if (!question) return void res.status(400).json(apiError('VALIDATION_ERROR', 'question is required.'));
  const language = req.body?.language === 'en' ? 'en' : req.body?.language === 'ar' ? 'ar' : undefined;
  try {
    const result = await searchKnowledge(question, { audience: 'clinician', language });
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});
