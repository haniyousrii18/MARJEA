import React, { useEffect, useState } from 'react';
import { useApiData, useMutation } from '../api.js';
import { fill, formatDate, localDigits } from '../format.js';
import { AppIcon } from '../AppIcons.js';
import { Async, Button, Dialog, Notice, Pill } from '../ui.js';
import { useA } from '../useA.js';
import { emergencyUrl, type EmergencyCardStatus, type IssuedEmergencyCard } from './emergency.js';
import { BrandMark } from '../../components/BrandMark.js';
import '../../styles/emergency.css';

/**
 * The emergency card in Settings > Privacy & sharing: its status, when it was issued and last
 * opened, and the three deliberate acts — create, revoke (card lost: the printed QR dies at
 * once) and reissue (old QR dies, a new one is printed). The token is shown once, in the print
 * dialog, exactly like a visit share: only its hash is stored, so there is no "show my QR
 * again" — a patient who did not print reissues instead.
 */

const QrImage: React.FC<{ value: string; label: string }> = ({ value, label }) => {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    void import('qrcode').then(async (mod) => {
      const url = await mod.toDataURL(value, { errorCorrectionLevel: 'M', margin: 2, width: 320, color: { dark: '#182b36', light: '#ffffff' } });
      if (alive) setSrc(url);
    });
    return () => {
      alive = false;
    };
  }, [value]);
  return src ? <img className="na-emg-qr" src={src} width={320} height={320} alt={label} /> : <div className="na-emg-qr na-emg-qr--wait" aria-hidden="true" />;
};

/** The physical card: name, big blood type, allergies and conditions in words (so it still
 *  helps with no phone or no connection), the QR, and the emergency contact. The preview
 *  follows the app theme; printing forces the white paper version (emergency.css). */
const PrintableCard: React.FC<{ issued: IssuedEmergencyCard }> = ({ issued }) => {
  const A = useA();
  const P = A.settings.privacyTab;
  const e = issued.essentials;
  const name = A.lang === 'ar' ? e.nameAr || e.nameEn : e.nameEn || e.nameAr;
  const allergies = e.allergies.map((a) => (A.lang === 'ar' ? a.nameAr || a.nameEn : a.nameEn || a.nameAr));
  return (
    <div className="na-emg-card" dir={A.lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="na-emg-card-main">
        <div className="na-emg-card-head">
          <BrandMark size={34} />
          <span>{P.emergencyTitle}</span>
        </div>
        <div className="na-emg-card-name">{name}</div>
        <div className="na-emg-card-blood">
          <span>{P.cardBlood}</span>
          <strong dir="ltr">{e.bloodType ?? '—'}</strong>
        </div>
        <div className="na-emg-card-line na-emg-card-line--allergy">
          <span>{P.cardAllergies}</span>
          <strong>{allergies.length ? allergies.join('، ') : P.cardNone}</strong>
        </div>
        <div className="na-emg-card-line">
          <span>{P.cardConditions}</span>
          <strong>{e.conditions.length ? e.conditions.join('، ') : P.cardNone}</strong>
        </div>
        <div className="na-emg-card-line">
          <span>{P.cardContact}</span>
          <strong>
            {e.emergencyContact.name ?? P.cardNone}
            {e.emergencyContact.phone ? (
              <>
                {' · '}
                <span dir="ltr">{localDigits(A.lang, e.emergencyContact.phone)}</span>
              </>
            ) : null}
          </strong>
        </div>
        <div className="na-emg-card-issued">{fill(P.cardIssued, { date: formatDate(A.lang, issued.issuedAt) })}</div>
      </div>
      <div className="na-emg-card-qr">
        <QrImage value={emergencyUrl(issued.token)} label={P.cardScan} />
        <span>{P.cardScan}</span>
      </div>
    </div>
  );
};

/** Shown once, right after issue/reissue: print now, because the QR cannot be shown again. */
const PrintDialog: React.FC<{ issued: IssuedEmergencyCard; onClose: () => void }> = ({ issued, onClose }) => {
  const A = useA();
  const P = A.settings.privacyTab;
  // While this dialog is open, printing prints the card alone (see emergency.css).
  useEffect(() => {
    document.body.classList.add('emg-printing-card');
    return () => document.body.classList.remove('emg-printing-card');
  }, []);
  return (
    <Dialog title={P.emergencyPrintTitle} onClose={onClose}>
      <p className="na-emg-print-intro">{P.emergencyPrintIntro}</p>
      <PrintableCard issued={issued} />
      <div className="na-form-actions na-emg-noprint">
        <Button variant="primary" icon="download" onClick={() => window.print()}>
          {P.emergencyPrintButton}
        </Button>
        <Button variant="quiet" onClick={onClose}>
          {P.emergencyDone}
        </Button>
      </div>
    </Dialog>
  );
};

export const EmergencyCardSection: React.FC = () => {
  const A = useA();
  const P = A.settings.privacyTab;
  const card = useApiData<EmergencyCardStatus>('/api/account/emergency-card');
  const act = useMutation();
  const [confirming, setConfirming] = useState<'revoke' | 'reissue' | null>(null);
  const [issued, setIssued] = useState<IssuedEmergencyCard | null>(null);
  const [flash, setFlash] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  const create = async (kind: 'issue' | 'reissue') => {
    setFlash(null);
    const res = await act.run<IssuedEmergencyCard>(`/api/account/emergency-card/${kind}`, 'POST');
    setConfirming(null);
    if (res.ok) {
      setIssued(res.data);
      void card.reload();
    } else {
      setFlash({ tone: 'danger', text: P.emergencyFailed });
      void card.reload();
    }
  };

  const revoke = async () => {
    setFlash(null);
    const res = await act.run('/api/account/emergency-card/revoke', 'POST');
    setConfirming(null);
    if (res.ok) {
      setFlash({ tone: 'ok', text: P.emergencyRevoked });
      void card.reload();
    } else {
      setFlash({ tone: 'danger', text: P.emergencyFailed });
    }
  };

  const views = (n: number) => (n === 1 ? P.openedOnce : fill(P.openedTimes, { n }));

  return (
    <div className="na-set-group">
      <h3 className="na-set-group-h">
        {P.emergencyGroup} <Pill tone="info">{P.newBadge}</Pill>
      </h3>
      {flash && (
        <Notice tone={flash.tone} live>
          {flash.text}
        </Notice>
      )}
      <Async state={card.state} onRetry={card.reload}>
        {(s) => (
          <div className="na-emg-box">
            <div className="na-emg-head">
              <span className="na-set-share-icon" aria-hidden="true">
                <AppIcon name="grid" size={20} />
              </span>
              <div className="na-set-row-title">
                {P.emergencyTitle}{' '}
                <Pill tone={s.active ? 'ok' : 'neutral'}>{s.active ? P.emergencyActive : P.emergencyInactive}</Pill>
              </div>
            </div>
            <p className="na-set-row-help">{P.emergencyHelp}</p>
            {s.active ? (
              <>
                <p className="na-set-row-help">
                  {fill(P.emergencyLastIssued, { date: formatDate(A.lang, s.issuedAt) })}
                  {' · '}
                  {s.viewCount > 0 && s.lastViewedAt
                    ? fill(P.emergencyOpened, { views: views(s.viewCount), date: formatDate(A.lang, s.lastViewedAt, true) })
                    : P.emergencyNeverOpened}
                </p>
                <p className="na-set-row-help">{P.emergencyLostNote}</p>
                <div className="na-emg-actions">
                  <Button small variant="danger" className="na-set-edit" disabled={act.pending} onClick={() => setConfirming('revoke')}>
                    {P.emergencyRevoke}
                  </Button>
                  <Button small className="na-set-edit" disabled={act.pending} onClick={() => setConfirming('reissue')}>
                    {P.emergencyReissue}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="na-set-row-help">{P.emergencyNone}</p>
                <div className="na-emg-actions">
                  <Button small variant="primary" className="na-set-edit" disabled={act.pending} onClick={() => void create('issue')}>
                    {P.emergencyCreate}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Async>

      {confirming && (
        <Dialog
          title={confirming === 'revoke' ? P.emergencyRevokeTitle : P.emergencyReissueTitle}
          onClose={() => setConfirming(null)}
        >
          <p>{confirming === 'revoke' ? P.emergencyRevokeBody : P.emergencyReissueBody}</p>
          <div className="na-form-actions">
            <Button
              variant={confirming === 'revoke' ? 'danger' : 'primary'}
              disabled={act.pending}
              onClick={() => void (confirming === 'revoke' ? revoke() : create('reissue'))}
            >
              {act.pending ? A.settings.actions.saving : confirming === 'revoke' ? P.emergencyRevokeConfirm : P.emergencyReissueConfirm}
            </Button>
            <Button variant="quiet" onClick={() => setConfirming(null)} disabled={act.pending}>
              {A.settings.account.cancel}
            </Button>
          </div>
        </Dialog>
      )}
      {issued && <PrintDialog issued={issued} onClose={() => setIssued(null)} />}
    </div>
  );
};
