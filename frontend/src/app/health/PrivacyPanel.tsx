import React, { useState } from 'react';
import { useApiData, useFileDownload, useMutation } from '../api.js';
import { useAuth } from '../../context/AuthContext.js';
import { fill, formatDate } from '../format.js';
import { AppIcon, type IconName } from '../AppIcons.js';
import { Async, Button, Dialog, EmptyState, Field, Notice, Pill } from '../ui.js';
import { useA } from '../useA.js';
import { EmergencyCardSection } from './EmergencyCard.js';

/**
 * Privacy & sharing (Settings): the patient's active doctor shares, each revocable here; exporting their own
 * data (a readable PDF summary or an HL7 FHIR file, generated on demand); and deleting the account for good.
 * Creating a share and its full history live on the sharing page; this tab is the control surface — what is
 * shared right now, stopping it, the emergency card and its QR, taking the record out, and removing it entirely.
 */

interface Share {
  id: string;
  label: string | null;
  state: 'active' | 'expired' | 'revoked';
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  viewCount: number;
  lastViewedAt: string | null;
  documentCount: number;
}

export interface PrivacyAccount {
  email: string;
  isPatient: boolean;
  hasPassword: boolean;
}

/** The export dialog: two format cards, as approved — PDF to read/print, FHIR to move systems. */
const ExportDialog: React.FC<{ onClose: () => void; onDone: () => void }> = ({ onClose, onDone }) => {
  const A = useA();
  const P = A.settings.privacyTab;
  const download = useFileDownload();
  const [busy, setBusy] = useState<'pdf' | 'fhir' | null>(null);
  const [failed, setFailed] = useState(false);
  const day = new Date().toISOString().slice(0, 10);

  const run = async (format: 'pdf' | 'fhir') => {
    setBusy(format);
    setFailed(false);
    const error = await download(
      `/api/account/export/${format}?lang=${A.lang}`,
      format === 'pdf' ? `marjea-record-${day}.pdf` : `marjea-record-${day}.fhir.json`
    );
    setBusy(null);
    if (error) setFailed(true);
    else {
      onDone();
      onClose();
    }
  };

  const card = (format: 'pdf' | 'fhir', icon: IconName, title: string, meta: string, body: string, points: string[], when: string, button: string) => (
    <div className="na-set-export-card">
      <span className="na-set-share-icon" aria-hidden="true">
        <AppIcon name={icon} size={22} />
      </span>
      <h4 className="na-set-export-title">{title}</h4>
      <p className="na-set-export-meta">{meta}</p>
      <p className="na-set-export-body">{body}</p>
      <ul className="na-set-export-points">
        {points.map((point) => (
          <li key={point}>
            <AppIcon name="check" size={16} />
            <span>{point}</span>
          </li>
        ))}
      </ul>
      <p className="na-set-export-when">{when}</p>
      <Button variant="primary" className="na-set-export-btn" disabled={busy !== null} onClick={() => void run(format)}>
        {busy === format ? P.downloading : button}
      </Button>
    </div>
  );

  return (
    <Dialog title={P.exportDialogTitle} onClose={onClose}>
      <p className="na-set-export-intro">{P.exportIntro}</p>
      {failed && (
        <Notice tone="danger" live>
          {P.exportFailed}
        </Notice>
      )}
      <div className="na-set-export-cards">
        {card('pdf', 'summary', P.pdfTitle, P.pdfMeta, P.pdfBody, P.pdfPoints, P.pdfWhen, P.pdfButton)}
        {card('fhir', 'grid', P.fhirTitle, P.fhirMeta, P.fhirBody, P.fhirPoints, P.fhirWhen, P.fhirButton)}
      </div>
      <p className="na-set-export-note">{P.exportNote}</p>
    </Dialog>
  );
};

/** Deleting the account: the consequences first, then re-confirmation (password, or the account email for a
 *  Google-only account), then sign-out. The server does the deletion; nothing here can undo it. */
const DeleteDialog: React.FC<{ account: PrivacyAccount; onClose: () => void }> = ({ account, onClose }) => {
  const A = useA();
  const P = A.settings.privacyTab;
  const { logout } = useAuth();
  const remove = useMutation();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const commit = async () => {
    setError(null);
    const res = await remove.run('/api/account/delete', 'POST', account.hasPassword ? { password: value } : { confirmEmail: value });
    if (res.ok) {
      logout();
      return;
    }
    if (res.error.code === 'CURRENT_PASSWORD_INCORRECT') setError(P.deleteWrongPassword);
    else if (res.error.code === 'CONFIRMATION_MISMATCH') setError(P.deleteWrongEmail);
    else if (res.error.code === 'ACCOUNT_DELETE_STAFF') setError(P.deleteStaff);
    else setError(P.deleteFailed);
  };

  return (
    <Dialog title={P.deleteDialogTitle} onClose={onClose}>
      <p>{P.deleteIntro}</p>
      <ul className="na-set-delete-points">
        {P.deletePoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <Notice icon="download">{P.deleteExportFirst}</Notice>
      <form
        className="na-set-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void commit();
        }}
      >
        <Field
          label={account.hasPassword ? P.deletePasswordLabel : P.deleteEmailLabel}
          htmlFor="set-delete-confirm"
          help={account.hasPassword ? P.deletePasswordHelp : P.deleteEmailHelp}
          error={error ?? undefined}
        >
          <input
            id="set-delete-confirm"
            className="na-input"
            type={account.hasPassword ? 'password' : 'email'}
            dir="ltr"
            autoComplete={account.hasPassword ? 'current-password' : 'email'}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </Field>
        <div className="na-form-actions">
          <Button type="submit" variant="danger" disabled={remove.pending || value.trim() === ''}>
            {remove.pending ? P.deleting : P.deleteConfirm}
          </Button>
          <Button variant="quiet" onClick={onClose} disabled={remove.pending}>
            {A.settings.account.cancel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};

export const PrivacySection: React.FC<{ navigate: (route: string) => void; account: PrivacyAccount }> = ({ navigate, account }) => {
  const A = useA();
  const P = A.settings.privacyTab;
  const shares = useApiData<Share[]>('/api/shares');
  const revoke = useMutation();
  const [revoking, setRevoking] = useState<Share | null>(null);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [flash, setFlash] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  const commit = async () => {
    if (!revoking) return;
    const res = await revoke.run(`/api/shares/${revoking.id}/revoke`, 'POST');
    setRevoking(null);
    if (res.ok) {
      setFlash({ tone: 'ok', text: P.revoked });
      void shares.reload();
    } else {
      setFlash({ tone: 'danger', text: P.loadError });
    }
  };

  const views = (n: number) => (n === 0 ? P.neverOpened : n === 1 ? P.openedOnce : fill(P.openedTimes, { n }));

  return (
    <>
      {/* Emergency card first, then active shares (Mostafa's approved order). */}
      {account.isPatient && <EmergencyCardSection />}

      <div className="na-set-group">
        <h3 className="na-set-group-h">{P.sharesGroup}</h3>
        {flash && (
          <Notice tone={flash.tone} live>
            {flash.text}
          </Notice>
        )}
        <Async state={shares.state} onRetry={shares.reload}>
          {(list) => {
            const active = list.filter((s) => s.state === 'active');
            if (active.length === 0) {
              return (
                <EmptyState
                  icon="lock"
                  title={P.noShares}
                  body={P.noSharesBody}
                  action={
                    <Button small onClick={() => navigate('patient/sharing')}>
                      {P.openSharing}
                    </Button>
                  }
                />
              );
            }
            return (
              <div className="na-set-shares">
                {active.map((s) => (
                  <div key={s.id} className="na-set-share">
                    <span className="na-set-share-icon" aria-hidden="true">
                      <AppIcon name="link" size={20} />
                    </span>
                    <div className="na-set-share-text">
                      <strong>{s.label ? `${P.shareTitle} — ${s.label}` : P.shareTitle}</strong>
                      <span className="na-muted">{fill(P.shareMeta, { date: formatDate(A.lang, s.expiresAt, true), views: views(s.viewCount) })}</span>
                    </div>
                    <Button small variant="danger" className="na-set-edit" onClick={() => { setFlash(null); setRevoking(s); }}>
                      {P.revoke}
                    </Button>
                  </div>
                ))}
                <div>
                  <Button small variant="quiet" onClick={() => navigate('patient/sharing')}>
                    {P.openSharing}
                  </Button>
                </div>
              </div>
            );
          }}
        </Async>
      </div>

      {account.isPatient && (
        <>
          <div className="na-set-group">
            <h3 className="na-set-group-h">{P.dataGroup}</h3>
            <div className="na-set-row">
              <div className="na-set-row-text">
                <div className="na-set-row-title">
                  {P.exportTitle} <Pill tone="info">{P.newBadge}</Pill>
                </div>
                <p className="na-set-row-help">{P.exportHelp}</p>
              </div>
              <div className="na-set-row-end">
                <Button small className="na-set-edit" onClick={() => { setFlash(null); setExporting(true); }}>
                  {P.exportButton}
                </Button>
              </div>
            </div>
          </div>

          <div className="na-set-danger">
            <div className="na-set-row-title na-set-danger-title">
              {P.deleteTitle} <Pill tone="info">{P.newBadge}</Pill>
            </div>
            <p className="na-set-row-help">{P.deleteHelp}</p>
            <div>
              <Button small variant="danger" className="na-set-edit" onClick={() => setDeleting(true)}>
                {P.deleteButton}
              </Button>
            </div>
          </div>
        </>
      )}

      {revoking && (
        <Dialog title={P.revokeTitle} onClose={() => setRevoking(null)}>
          <p>{P.revokeBody}</p>
          <div className="na-form-actions">
            <Button variant="danger" onClick={commit} disabled={revoke.pending}>
              {revoke.pending ? A.settings.actions.saving : P.revokeConfirm}
            </Button>
            <Button variant="quiet" onClick={() => setRevoking(null)}>
              {A.settings.account.cancel}
            </Button>
          </div>
        </Dialog>
      )}
      {exporting && <ExportDialog onClose={() => setExporting(false)} onDone={() => setFlash({ tone: 'ok', text: P.exportDone })} />}
      {deleting && <DeleteDialog account={account} onClose={() => setDeleting(false)} />}
    </>
  );
};
