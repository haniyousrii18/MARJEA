import fs from 'fs';
import { Router, Request, Response } from 'express';
import { query, withTransaction } from '../config/db.js';
import { authProvider } from '../auth/authProvider.js';
import { authenticate } from '../middleware/auth.js';
import { requirePatient } from '../middleware/rbac.js';
import { logAuditEvent } from '../services/auditService.js';
import { apiError, serverError } from '../services/validation.js';
import { rateLimit } from '../services/rateLimit.js';
import { apiLimiter } from '../services/apiLimit.js';
import { resolveStoredPath } from '../services/storageService.js';
import { buildFhirBundle, buildSummaryPdf, collectPatientExport, type ExportLang } from '../services/dataExport.js';

/**
 * /api/account/export/* and /api/account/delete: the patient taking their record out, or removing it entirely
 * (Settings > Privacy & sharing). Patient-only and own-data only: the patient id always comes from the
 * authenticated account, never from the request. Exports are generated on demand and never stored; the audit
 * log records that an export or a deletion happened, never its contents.
 */
export const accountDataRouter = Router();
accountDataRouter.use(apiLimiter, authenticate, requirePatient);

// An export is the whole record in one file, and deletion is irreversible: both are rare, deliberate acts.
const exportLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  key: (req) => `export:${req.user!.id}`,
  message: 'Too many exports. Please wait a while before exporting again.',
});
const deleteLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  key: (req) => `delete:${req.user!.id}`,
  message: 'Too many deletion attempts. Please wait a while before trying again.',
});

const langOf = (req: Request): ExportLang => (req.query.lang === 'en' ? 'en' : 'ar');
const fileDay = (d: Date) => d.toISOString().slice(0, 10);

const auditExport = (req: Request, format: 'pdf' | 'fhir') =>
  logAuditEvent({
    actorId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: 'patient',
    action: 'ACCOUNT_DATA_EXPORTED',
    resourceType: 'account',
    resourceId: req.user!.id,
    ipAddress: req.ip,
    details: { format, patientId: req.user!.patientProfileId },
  });

// GET /api/account/export/pdf?lang=ar|en — the readable summary, as a download.
accountDataRouter.get('/export/pdf', exportLimit, async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await collectPatientExport(req.user!.patientProfileId!);
    const pdf = await buildSummaryPdf(data, langOf(req));
    await auditExport(req, 'pdf');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="marjea-record-${fileDay(data.generatedAt)}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdf);
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// GET /api/account/export/fhir?lang=ar|en — the HL7 FHIR R4 Bundle, as a download.
accountDataRouter.get('/export/fhir', exportLimit, async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await collectPatientExport(req.user!.patientProfileId!);
    await auditExport(req, 'fhir');
    res.setHeader('Content-Type', 'application/fhir+json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="marjea-record-${fileDay(data.generatedAt)}.fhir.json"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(JSON.stringify(buildFhirBundle(data), null, 2));
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

/**
 * Nullable "who did this" columns that may point at the account being deleted. They are cleared, not deleted:
 * the rows they sit on belong to other people's records (a consent they granted, a document they reviewed).
 */
const NULLABLE_ACTOR_COLUMNS: Array<[string, string]> = [
  ['patient_consents', 'granted_by'],
  ['patient_consents', 'revoked_by'],
  ['documents', 'reviewed_by'],
  ['lab_results', 'reviewed_by'],
  ['visits', 'approved_by'],
  ['prescriptions', 'approved_by'],
  ['patient_messages', 'responded_by'],
  ['document_processing', 'requested_by'],
  ['caregiver_delegations', 'ended_by'],
  ['appointments', 'created_by'],
  ['ops_messages', 'to_user_id'],
  ['ops_messages', 'resolved_by'],
  ['care_referrals', 'receipt_confirmed_by'],
  ['patient_messages', 'sent_by_caregiver_id'],
];

// POST /api/account/delete  { password }  or, for a Google-only account with no password,  { confirmEmail }
// Deletes the account, the patient record and the document files, and kills every share link with them.
// Re-confirmation first: a stolen session token alone cannot erase the record. An account that also works at
// a center is refused here — deleting it would cascade into other patients' clinical records; a center
// manager or platform administrator owns that path.
accountDataRouter.post('/delete', deleteLimit, async (req: Request, res: Response): Promise<void> => {
  const user = req.user!;
  const patientId = user.patientProfileId!;
  const body = req.body || {};

  try {
    const account = (await query('SELECT password_hash, google_sub FROM users WHERE id = $1', [user.id])).rows[0];
    const fail = (code: string, message: string, field: string) => {
      logAuditEvent({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: 'patient',
        action: 'ACCOUNT_DELETE_FAILED',
        resourceType: 'account',
        resourceId: user.id,
        ipAddress: req.ip,
        details: { reason: code },
      });
      res.status(403).json(apiError(code, message, { field }));
    };

    if (account?.password_hash) {
      const valid = typeof body.password === 'string' && body.password !== '' && (await authProvider.verifyPassword(body.password, account.password_hash));
      if (!valid) return void fail('CURRENT_PASSWORD_INCORRECT', 'The password is incorrect.', 'password');
    } else {
      // No password on the account (Google sign-in only): typing the account email is the honest equivalent
      // this system can check itself. It confirms intent on top of the already-authenticated session.
      const typed = typeof body.confirmEmail === 'string' ? body.confirmEmail.trim().toLowerCase() : '';
      if (typed !== user.email.toLowerCase()) {
        return void fail('CONFIRMATION_MISMATCH', 'Type your account email exactly to confirm.', 'confirmEmail');
      }
    }

    const staff = (
      await query(
        `SELECT
           (SELECT COUNT(*) FROM organization_memberships WHERE user_id = $1 AND status = 'active') AS memberships,
           (SELECT COUNT(*) FROM visits WHERE clinician_id = $1) +
           (SELECT COUNT(*) FROM prescriptions WHERE clinician_id = $1) +
           (SELECT COUNT(*) FROM lab_orders WHERE clinician_id = $1) +
           (SELECT COUNT(*) FROM appointments WHERE clinician_id = $1) +
           (SELECT COUNT(*) FROM clinician_schedules WHERE clinician_id = $1) AS clinical,
           (SELECT COUNT(*) FROM documents WHERE uploaded_by = $1 AND patient_id <> $2) AS others_documents`,
        [user.id, patientId]
      )
    ).rows[0];
    if (user.system_role === 'platform_admin' || Number(staff.memberships) > 0 || Number(staff.clinical) > 0 || Number(staff.others_documents) > 0) {
      res.status(409).json(
        apiError(
          'ACCOUNT_DELETE_STAFF',
          'This account also works at a medical center, so it cannot be deleted from here: that would remove other patients’ records. Ask the center manager or platform administrator.'
        )
      );
      return;
    }

    const removed = await withTransaction(async (client) => {
      const docs = await client.query('SELECT storage_path FROM documents WHERE patient_id = $1', [patientId]);
      const shares = await client.query('SELECT COUNT(*)::int AS c FROM record_shares WHERE patient_id = $1', [patientId]);

      // The audit trail keeps that things happened, not who they happened to: the email goes with the account.
      await client.query('UPDATE audit_logs SET actor_email = NULL WHERE actor_id = $1', [user.id]);
      // Rows this account authored outside its own record.
      await client.query('DELETE FROM ops_message_replies WHERE author_id = $1', [user.id]);
      await client.query('DELETE FROM ops_messages WHERE from_user_id = $1', [user.id]);
      // Caregiver access this account held to other patients ends, and its email leaves their records.
      await client.query('DELETE FROM caregiver_delegations WHERE caregiver_user_id = $1 OR LOWER(caregiver_email) = LOWER($2)', [user.id, user.email]);
      for (const [table, column] of NULLABLE_ACTOR_COLUMNS) {
        await client.query(`UPDATE ${table} SET ${column} = NULL WHERE ${column} = $1`, [user.id]);
      }
      // The record itself: entries, documents, shares, preps, symptoms, consents and the rest cascade from here,
      // so every share link dies in the same transaction.
      await client.query('DELETE FROM patient_profiles WHERE id = $1', [patientId]);
      // The account: memberships, tokens, codes, notifications and preferences cascade.
      await client.query('DELETE FROM users WHERE id = $1', [user.id]);
      // Proof of deletion without the deleted person: no id, no email, no content — counts only.
      await client.query(
        `INSERT INTO audit_logs (actor_id, actor_email, actor_role, action, resource_type, resource_id, ip_address, details)
         VALUES (NULL, NULL, 'patient', 'ACCOUNT_DELETED', 'account', NULL, $1, $2)`,
        [req.ip ?? null, JSON.stringify({ documentsDeleted: docs.rowCount ?? 0, sharesRevoked: shares.rows[0].c })]
      );
      return { storagePaths: docs.rows.map((d: any) => d.storage_path as string) };
    });

    // Files after the commit: a file left behind by a crash is inert (nothing references it), while a record
    // pointing at a file deleted before a rollback would not be.
    for (const relative of removed.storagePaths) {
      const full = resolveStoredPath(relative);
      if (full) await fs.promises.rm(full, { force: true }).catch(() => undefined);
    }

    res.json({ success: true, data: { deleted: true } });
  } catch (err: any) {
    // The pg code/constraint only: error details can carry the very identity being deleted.
    console.error('[account delete failed]', err?.code ?? '', err?.constraint ?? '', err?.message ?? err);
    res.status(500).json(serverError(err));
  }
});
