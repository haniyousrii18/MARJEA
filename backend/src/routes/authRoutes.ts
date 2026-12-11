import { Router, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { apiError } from '../services/validation.js';
import { apiLimiter } from '../services/apiLimit.js';
import { query } from '../config/db.js';
import { ENV } from '../config/env.js';
import { authProvider } from '../auth/authProvider.js';
import { patientSessionInfo, profileIsComplete } from '../services/profileIntake.js';
import { authenticate } from '../middleware/auth.js';
import { logAuditEvent } from '../services/auditService.js';
import { issueSessionToken, revokeSession } from '../services/sessions.js';

export const authRouter = Router();

const tooMany = (_req: Request, res: Response) => {
  res.status(429).json(apiError('RATE_LIMITED', 'Too many attempts. Please wait a while and try again.'));
};
// Plain express-rate-limit (not ../services/rateLimit) so CodeQL recognises it. Per process, in memory, like the other limiters.
const loginPerIp = rateLimit({ windowMs: 15 * 60_000, limit: 200, standardHeaders: 'draft-7', legacyHeaders: false, handler: tooMany });
const loginPerEmail = rateLimit({
  windowMs: 15 * 60_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `login:${typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'unknown'}`,
  validate: { keyGeneratorIpFallback: false },
  handler: tooMany,
});

// POST /api/auth/login
authRouter.post('/login', loginPerIp, loginPerEmail, async (req: Request, res: Response): Promise<void> => {
  const { email, password, remember } = req.body;
  if (!email || !password) {
    res.status(400).json({
      success: false,
      error: { code: 'INVALID_CREDENTIALS', message: 'Email and password are required.' },
    });
    return;
  }

  try {
    const userRes = await query(
      'SELECT id, auth_provider_id, email, password_hash, full_name_ar, full_name_en, phone, national_id, system_role, is_active, email_verified_at FROM users WHERE LOWER(email) = LOWER($1)',
      [email.trim()]
    );

    if (userRes.rowCount === 0) {
      res.status(401).json({
        success: false,
        error: { code: 'AUTH_FAILED', message: 'Invalid email or password.' },
      });
      return;
    }

    const user = userRes.rows[0];
    if (!user.is_active) {
      res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_SUSPENDED', message: 'Account is deactivated. Contact platform administrator.' },
      });
      return;
    }

    const passwordValid = await authProvider.verifyPassword(password, user.password_hash);
    if (!passwordValid) {
      logAuditEvent({
        actorEmail: email,
        action: 'AUTH_LOGIN_FAILED',
        resourceType: 'auth',
        ipAddress: req.ip,
        details: { reason: 'Incorrect password' },
      });

      res.status(401).json({
        success: false,
        error: { code: 'AUTH_FAILED', message: 'Invalid email or password.' },
      });
      return;
    }

    // A self-registered account signs in only after its email address has been confirmed. Checked after the password, so this
    // never tells a stranger whether an address is registered.
    if (!user.email_verified_at) {
      res.status(403).json({ success: false, error: { code: 'EMAIL_NOT_VERIFIED', message: 'Confirm your email address first. We sent you a link.' } });
      return;
    }

    // Fetch memberships
    const memRes = await query(
      `SELECT m.*, o.name_ar as organization_name_ar, o.name_en as organization_name_en, o.code as organization_code 
       FROM organization_memberships m
       JOIN organizations o ON m.organization_id = o.id
       WHERE m.user_id = $1 AND m.status = 'active'`,
      [user.id]
    );

    // Fetch patient profile
    const patientRes = await query(
      'SELECT id, phone, date_of_birth, emergency_contact_name, emergency_contact_phone FROM patient_profiles WHERE user_id = $1',
      [user.id]
    );

    // PATIENT-ONLY MODE: non-patient accounts are blocked at the API level.
    // To restore full access, revert commit on branch feat/patient-only-login.
    if (ENV.PATIENT_ONLY_MODE && !patientRes.rowCount) {
      res.status(403).json({
        success: false,
        error: {
          code: 'PATIENT_ONLY_MODE',
          message: 'This portal is currently available to patients only.',
        },
      });
      return;
    }

    const token = await issueSessionToken(
      { id: user.id, email: user.email, systemRole: user.system_role },
      req,
      { remember: remember === true, provider: 'password' },
    );

    logAuditEvent({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.system_role,
      action: 'AUTH_LOGIN_SUCCESS',
      resourceType: 'auth',
      ipAddress: req.ip,
      details: { role: user.system_role, membershipsCount: memRes.rowCount },
    });

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullNameAr: user.full_name_ar,
          fullNameEn: user.full_name_en,
          systemRole: user.system_role,
          patientProfileId: patientRes.rowCount && patientRes.rowCount > 0 ? patientRes.rows[0].id : null,
          profileComplete: patientRes.rowCount && patientRes.rowCount > 0 ? profileIsComplete(patientRes.rows[0]) : true,
          memberships: memRes.rows,
        },
      },
    });
  } catch (err: any) {
    console.error('Login error:', err);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Authentication service encountered an error.' },
    });
  }
});

// GET /api/auth/me
authRouter.get('/me', apiLimiter, authenticate, async (req: Request, res: Response): Promise<void> => {
  const info = req.user!.patientProfileId ? await patientSessionInfo(req.user!.id) : { patientProfileId: null, profileComplete: true };
  res.json({
    success: true,
    data: {
      user: {
        id: req.user!.id,
        email: req.user!.email,
        fullNameAr: req.user!.full_name_ar,
        fullNameEn: req.user!.full_name_en,
        phone: req.user!.phone,
        nationalId: req.user!.national_id,
        systemRole: req.user!.system_role,
        patientProfileId: req.user!.patientProfileId || null,
        profileComplete: info.profileComplete,
        memberships: req.user!.memberships,
      },
    },
  });
});

// POST /api/auth/logout
// Signing out ends the session on the server too, so the token stops working everywhere,
// not only in the browser that discarded it.
authRouter.post('/logout', apiLimiter, authenticate, async (req: Request, res: Response): Promise<void> => {
  if (req.sessionId) await revokeSession(req.user!.id, req.sessionId);
  logAuditEvent({
    actorId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: req.user!.system_role,
    action: 'AUTH_LOGOUT',
    resourceType: 'auth',
    resourceId: req.sessionId ?? null,
    ipAddress: req.ip,
  });
  res.json({ success: true, data: { signedOut: true } });
});
