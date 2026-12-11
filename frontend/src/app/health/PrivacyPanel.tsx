import React from 'react';
import { useApiData } from '../api.js';
import { Button, Pill } from '../ui.js';
import { useA } from '../useA.js';

/** Privacy controls for the patient-owned record: the assistant status (always on, no switch), a way to the share list and the deleted documents. */
export const PrivacySection: React.FC<{ navigate: (route: string) => void }> = ({ navigate }) => {
  const A = useA();
  const P = A.health.privacy;
  const status = useApiData<{ configured: boolean; provider: string | null }>('/api/assistant/status');

  const st = status.state.status === 'ready' ? status.state.data : null;

  return (
    <div className="na-stack">
      <div className="na-stack">
        <div className="na-row na-row--between">
          <strong>{P.assistantTitle}</strong>
          <Pill tone={st?.configured ? 'ok' : 'neutral'}>{st?.configured ? P.assistantActive : P.assistantUnavailable}</Pill>
        </div>
        <p className="na-muted">{st?.configured ? P.assistantOn : P.assistantUnavailable}</p>
      </div>
      <div className="na-stack">
        <strong>{P.sharesTitle}</strong>
        <p className="na-muted">{P.sharesBody}</p>
        <div>
          <Button small onClick={() => navigate('patient/sharing')}>
            {P.openShares}
          </Button>
        </div>
      </div>
      <div className="na-stack">
        <strong>{P.trashTitle}</strong>
        <p className="na-muted">{P.trashBody}</p>
        <div>
          <Button small onClick={() => navigate('patient/documents?trash=1')}>
            {P.openTrash}
          </Button>
        </div>
      </div>
      <div className="na-stack">
        <strong>{P.storageTitle}</strong>
        <p className="na-muted">{P.storageBody}</p>
      </div>
    </div>
  );
};
