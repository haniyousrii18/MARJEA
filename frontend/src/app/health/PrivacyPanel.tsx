import React, { useState } from 'react';
import { useApiData, useMutation } from '../api.js';
import { fill, formatDate } from '../format.js';
import { AppIcon } from '../AppIcons.js';
import { Async, Button, Dialog, EmptyState, Notice } from '../ui.js';
import { useA } from '../useA.js';

/**
 * Privacy & sharing (Settings): the patient's active doctor shares, each revocable here. Creating a share and
 * its full history live on the sharing page; this tab is the control surface — what is shared right now, and
 * stopping it. Data export, account deletion and the emergency card arrive in later changes and are not shown
 * until they work.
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

export const PrivacySection: React.FC<{ navigate: (route: string) => void }> = ({ navigate }) => {
  const A = useA();
  const P = A.settings.privacyTab;
  const shares = useApiData<Share[]>('/api/shares');
  const revoke = useMutation();
  const [revoking, setRevoking] = useState<Share | null>(null);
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
    </div>
  );
};
