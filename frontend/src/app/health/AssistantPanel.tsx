import React, { useEffect, useRef, useState } from 'react';
import { AppIcon } from '../AppIcons.js';
import { Button, Drawer, Notice } from '../ui.js';
import { fill } from '../format.js';
import { useA } from '../useA.js';
import { SymptomForm } from './forms.js';
import { Toast } from './kit.js';
import { Bubble, useAssistantChat } from './Assistant.js';

const OPEN_EVENT = 'marjea:assistant';

/** Opens the floating panel from anywhere (the home capability chips use it). A prompt is sent once the assistant is ready. */
export const openAssistantPanel = (prompt?: string) => window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: prompt ?? null }));

/**
 * The floating assistant: a second surface over the same engine as the assistant page (`useAssistantChat`), so the consent
 * gate, the safety path and the endpoints are the page's own. Mounted once in the shell.
 */
export const AssistantPanel: React.FC<{ navigate: (r: string) => void }> = ({ navigate }) => {
  const A = useA();
  const T = A.health.assistant;
  const c = useAssistantChat();
  const [open, setOpen] = useState(false);
  const [seed, setSeed] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const on = (e: Event) => {
      setOpen(true);
      setSeed((e as CustomEvent<string | null>).detail);
    };
    window.addEventListener(OPEN_EVENT, on);
    return () => window.removeEventListener(OPEN_EVENT, on);
  }, []);

  useEffect(() => {
    if (seed && c.ready) {
      void c.send(seed);
      setSeed(null);
    }
  }, [seed, c.ready]);

  useEffect(() => {
    if (open) closeBtn.current?.focus();
  }, [open]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [c.msgs.length, c.sending]);

  const close = () => {
    setOpen(false);
    launcher.current?.focus();
  };

  const quick = [T.quick.lastTest, T.quick.meds, T.quick.prepare];

  return (
    <>
      {!open && (
        <button ref={launcher} type="button" className="hp-ap-launch" aria-label={T.title} aria-haspopup="dialog" aria-expanded={false} onClick={() => setOpen(true)}>
          <AppIcon name="message" size={24} />
        </button>
      )}
      {open && (
        <div className="hp-ap" role="dialog" aria-labelledby="ap-title" onKeyDown={(e) => e.key === 'Escape' && close()}>
          <header className="hp-ap-head">
            <span className="hp-ap-mark" aria-hidden="true">
              <AppIcon name="message" size={20} />
            </span>
            <h2 id="ap-title">{T.title}</h2>
            <button ref={closeBtn} type="button" className="hp-ap-close" aria-label={A.health.common.close} onClick={close}>
              <AppIcon name="close" size={18} />
            </button>
          </header>

          <div className="hp-ap-body">
            {c.status.state.status === 'ready' && !c.configured && (
              <Notice tone="info" icon="alert">
                <strong>{T.notConnectedTitle}</strong>
                <br />
                {T.notConnectedBody}
              </Notice>
            )}
            {c.configured && !c.consented && (
              <section className="hp-consent" aria-labelledby="ap-consent">
                <h3 id="ap-consent" className="hp-h2">
                  {T.consentTitle}
                </h3>
                <p>{fill(T.consentBody, { provider: c.st?.provider ?? '' })}</p>
                <Button variant="primary" onClick={() => void c.setConsent(true)} disabled={c.consent.pending}>
                  {T.consentOn}
                </Button>
              </section>
            )}
            <ol className="hp-thread" aria-live="polite" aria-label={T.title}>
              {c.msgs.length === 0 && (
                <li className="hp-msg">
                  <span className="hp-msg-who">{T.assistant}</span>
                  <p>{T.welcome}</p>
                </li>
              )}
              {c.msgs.map((m) => (
                <Bubble
                  key={m.id}
                  m={m}
                  navigate={navigate}
                  savedIds={c.saved}
                  discarded={c.discarded}
                  onDraft={(d, id) => c.setEditing({ id, value: c.draftToValue(d), origin: 'assistant' })}
                  onDiscard={(id) => c.setDiscarded((x) => new Set(x).add(id))}
                />
              ))}
              {c.sending && (
                <li className="hp-msg hp-msg--typing" role="status">
                  <span className="hp-msg-who">{T.assistant}</span>
                  <p className="na-muted">{T.thinking}</p>
                </li>
              )}
            </ol>
            <div ref={end} />
            {c.error && (
              <Notice tone="danger" icon="alert" live>
                {(T.errors as Record<string, string>)[c.error.code] ?? T.errors.default}{' '}
                {c.error.code !== 'AI_CONSENT_REQUIRED' && c.error.code !== 'AI_NOT_CONFIGURED' && (
                  <button type="button" className="na-link" onClick={c.retry}>
                    {A.health.common.retry}
                  </button>
                )}
              </Notice>
            )}
            {!c.online && (
              <Notice tone="warn" icon="alert" live>
                {T.errors.NETWORK}
              </Notice>
            )}
          </div>

          {c.ready && (
            <div className="hp-ap-chips" role="group" aria-label={T.suggestions}>
              {quick.map((q) => (
                <button key={q} type="button" className="hp-ap-chip" disabled={c.sending} onClick={() => void c.send(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            className="hp-ap-composer"
            onSubmit={(e) => {
              e.preventDefault();
              void c.send(c.input);
            }}
          >
            <label className="hp-visually-hidden" htmlFor="ap-input">
              {T.placeholder}
            </label>
            <input id="ap-input" dir="auto" maxLength={2000} placeholder={c.ready ? T.placeholder : c.configured ? T.consentTitle : T.notConnectedTitle} value={c.input} disabled={!c.ready} onChange={(e) => c.setInput(e.target.value)} />
            <button type="submit" className="hp-ap-send" aria-label={T.send} disabled={!c.ready || c.sending || !c.input.trim()}>
              <AppIcon name="chevron" size={18} />
            </button>
          </form>
        </div>
      )}
      {c.editing && (
        <Drawer title={A.health.symptoms.newTitle} subtitle={T.draft.note} onClose={() => c.setEditing(null)}>
          <SymptomForm
            initial={c.editing.value}
            origin={c.editing.origin}
            onCancel={() => c.setEditing(null)}
            onSaved={() => {
              if (c.editing && c.editing.id !== null) c.setSaved((s) => new Set(s).add(c.editing!.id!));
              c.setEditing(null);
              c.show({ text: A.health.symptoms.saved });
            }}
          />
        </Drawer>
      )}
      <Toast toast={c.toast} onClose={c.hide} />
    </>
  );
};
