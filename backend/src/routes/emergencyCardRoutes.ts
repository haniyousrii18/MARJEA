import { Router, Request, Response, NextFunction } from 'express';
import { query, withTransaction } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { requirePatient } from '../middleware/rbac.js';
import { logAuditEvent } from '../services/auditService.js';
import { collectEmergencyEssentials } from '../services/emergencyCard.js';
import { deviceClass, generateToken, hashIp, hashToken, isTokenShape } from '../services/health/shareToken.js';
import { rateLimit, SlidingWindow } from '../services/rateLimit.js';
import { apiError, serverError } from '../services/validation.js';
import { apiLimiter } from '../services/apiLimit.js';

/**
 * The emergency QR card (Settings > Privacy & sharing).
 *  - patientEmergencyCardRouter (/api/account/emergency-card)  the signed-in patient issues,
 *    revokes and reissues their card and sees its status and last opening.
 *  - publicEmergencyRouter      (/api/emergency-view)          whoever scans the printed QR
 *    opens the essentials-only page. No account, no app.
 *
 * The token is long-lived (it lives on a printed card), shown once at issue for printing, and
 * only its SHA-256 is stored — the same shape as a visit share, without the expiry. Revoking
 * (card lost) or reissuing kills the old QR immediately. The public side answers an unknown
 * token and a revoked one identically, so a dead card reveals nothing, not even that it existed.
 */
export const patientEmergencyCardRouter = Router();
patientEmergencyCardRouter.use(apiLimiter, authenticate, requirePatient);

const pid = (req: Request) => req.user!.patientProfileId!;
const audit = (req: Request, action: string, id?: string, details?: Record<string, unknown>) =>
  logAuditEvent({ actorId: req.user!.id, actorEmail: req.user!.email, actorRole: 'patient', action, resourceType: 'emergency_card', resourceId: id, ipAddress: req.ip, details });

// Issuing churns printed cards; it is a rare, deliberate act.
const issueLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  key: (req) => `emergency-card:${req.user!.id}`,
  message: 'Too many card changes. Please wait a while before trying again.',
});

const ACTIVE_SQL = `SELECT id, issued_at, view_count, last_viewed_at FROM emergency_cards
                     WHERE patient_id = $1 AND revoked_at IS NULL`;

const statusOut = (r: any | undefined) =>
  r
    ? { active: true, issuedAt: r.issued_at, viewCount: r.view_count, lastViewedAt: r.last_viewed_at }
    : { active: false, issuedAt: null, viewCount: 0, lastViewedAt: null };

// GET /api/account/emergency-card — status only; the token itself is never retrievable.
patientEmergencyCardRouter.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const rows = await query(ACTIVE_SQL, [pid(req)]);
    res.json({ success: true, data: statusOut(rows.rows[0]) });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

/** Creates a fresh card row and returns the one-time token with the essentials to print on it. */
async function issueCard(req: Request, action: 'EMERGENCY_CARD_ISSUED' | 'EMERGENCY_CARD_REISSUED') {
  const token = generateToken();
  const card = await withTransaction(async (client) => {
    // Reissue and first issue share this path: any live card dies in the same transaction that
    // creates its replacement, so there is never a moment with two working QRs (or none, if the
    // insert fails). The partial unique index is the backstop.
    const killed = await client.query(
      `UPDATE emergency_cards SET revoked_at = NOW() WHERE patient_id = $1 AND revoked_at IS NULL RETURNING id`,
      [pid(req)]
    );
    const ins = await client.query(
      `INSERT INTO emergency_cards (patient_id, token_hash) VALUES ($1, $2) RETURNING id, issued_at`,
      [pid(req), hashToken(token)]
    );
    return { ...ins.rows[0], replaced: killed.rowCount ?? 0 };
  });
  audit(req, action, card.id, { replaced: card.replaced });
  const essentials = await collectEmergencyEssentials(pid(req));
  return { token, issuedAt: card.issued_at, essentials };
}

// POST /api/account/emergency-card/issue — the first card. Refused while one is active: the
// patient reissues instead, so replacing a card is always a deliberate, confirmed step.
patientEmergencyCardRouter.post('/issue', issueLimit, async (req: Request, res: Response): Promise<void> => {
  try {
    const active = await query(ACTIVE_SQL, [pid(req)]);
    if (active.rows[0]) {
      return void res.status(409).json(apiError('EMERGENCY_CARD_ALREADY_ACTIVE', 'An emergency card is already active. Issue a new QR code to replace it.'));
    }
    const issued = await issueCard(req, 'EMERGENCY_CARD_ISSUED');
    res.status(201).json({ success: true, data: issued });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/account/emergency-card/reissue — the old QR dies and a new one is returned to print.
patientEmergencyCardRouter.post('/reissue', issueLimit, async (req: Request, res: Response): Promise<void> => {
  try {
    const issued = await issueCard(req, 'EMERGENCY_CARD_REISSUED');
    res.status(201).json({ success: true, data: issued });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/account/emergency-card/revoke — the card is lost: its QR stops working immediately.
patientEmergencyCardRouter.post('/revoke', issueLimit, async (req: Request, res: Response): Promise<void> => {
  try {
    const upd = await query(
      `UPDATE emergency_cards SET revoked_at = NOW() WHERE patient_id = $1 AND revoked_at IS NULL RETURNING id`,
      [pid(req)]
    );
    if (upd.rows[0]) audit(req, 'EMERGENCY_CARD_REVOKED', upd.rows[0].id);
    res.json({ success: true, data: { active: false, revoked: !!upd.rows[0] } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// ============================================================================================ public (scan) side

export const publicEmergencyRouter = Router();

/** Every response on this surface is private, uncacheable, not indexed and carries no referrer. */
publicEmergencyRouter.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
publicEmergencyRouter.use(apiLimiter);
publicEmergencyRouter.use(rateLimit({ windowMs: 60_000, max: 60, code: 'RATE_LIMITED', message: 'Too many requests. Please wait a minute and try again.' }));

// Unknown tokens are counted per address, as on the share surface: guessing a 256-bit token is
// hopeless, but a client that keeps failing is stopped early.
const failures = new SlidingWindow(10 * 60_000, 10);
const addressOf = (req: Request) => req.ip || 'unknown';

const record = (req: Request, cardId: string, event: 'view' | 'denied_revoked') =>
  query('INSERT INTO emergency_card_access_events (card_id, event, device, ip_hash) VALUES ($1,$2,$3,$4)', [
    cardId,
    event,
    deviceClass(req.headers['user-agent']),
    hashIp(req.ip),
  ]).catch(() => undefined);

// POST /api/emergency-view/view  { token }
publicEmergencyRouter.post('/view', async (req: Request, res: Response): Promise<void> => {
  if (failures.count(addressOf(req)) >= 10) {
    res.setHeader('Retry-After', '600');
    return void res.status(429).json(apiError('RATE_LIMITED', 'Too many attempts. Please try again later.'));
  }
  try {
    const token = req.body?.token;
    const card = isTokenShape(token)
      ? (await query('SELECT id, patient_id, revoked_at FROM emergency_cards WHERE token_hash = $1', [hashToken(token)])).rows[0]
      : undefined;
    if (!card || card.revoked_at) {
      // One neutral answer for unknown and revoked alike: a dead card confirms nothing.
      if (card) void record(req, card.id, 'denied_revoked');
      else failures.hit(addressOf(req));
      return void res.status(404).json(apiError('EMERGENCY_CARD_NOT_FOUND', 'This link is not valid.'));
    }
    const essentials = await collectEmergencyEssentials(card.patient_id);
    if (!essentials) return void res.status(404).json(apiError('EMERGENCY_CARD_NOT_FOUND', 'This link is not valid.'));
    await query('UPDATE emergency_cards SET view_count = view_count + 1, last_viewed_at = NOW() WHERE id = $1', [card.id]);
    await record(req, card.id, 'view');
    res.json({ success: true, data: { essentials } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});
