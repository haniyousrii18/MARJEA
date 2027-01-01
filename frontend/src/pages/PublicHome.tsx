import React from 'react';
import { useLang } from '../context/LangContext.js';
import { LetterReveal } from '../components/LetterReveal.js';
import { ArrowIcon, LeafIcon, ShieldIcon } from '../components/LineIcon.js';
import { Reveal } from '../components/motion.js';
import { HeroShare } from '../components/landing/HeroShare.js';
import { Controls, Finale, Recall, Story, Views } from '../components/landing/Sections.js';

interface Props {
  setCurrentView: (view: string) => void;
}

/**
 * Landing page. Narrative: hero (your files, one code, the doctor reads), the details that slip away at a visit, four
 * steps, the same summary seen by both sides, sharing controls, closing call to action. Every statement describes
 * something the product does today; nothing here is a metric, award, testimonial or capability it does not have.
 */
export const PublicHome: React.FC<Props> = ({ setCurrentView }) => {
  const { t } = useLang();
  const L = t.landing;
  const toHow = () => {
    const el = document.getElementById('steps-title');
    if (!el) return setCurrentView('workflow');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  };
  const head = (id: string, title: string, lead: string, focusable = false) => (
    <Reveal className="l-head">
      <h2 id={id} className="l-h2" tabIndex={focusable ? -1 : undefined}>
        {title}
      </h2>
      <p className="l-lead">{lead}</p>
    </Reveal>
  );

  return (
    <div className="landing nh">
      <section className="nh-hero" aria-labelledby="hero-title">
        <div className="l-container nh-hero-grid">
          <div className="hero-copy motion-stagger">
            <span className="hero-pill">
              <LeafIcon />
              {t.brand.tagline}
            </span>
            <h1 id="hero-title" className="hero-title">
              <span className="hero-title-lead">{L.heroTitleLead}</span>{' '}
              <LetterReveal text={L.heroTitleAccent} className="hero-title-accent" delay={0.35} />
            </h1>
            <p className="hero-lead">{t.hero.description}</p>
            <div className="hero-actions">
              <button type="button" className="btn-pill btn-pill-charcoal hero-cta" onClick={() => setCurrentView('login')}>
                {t.hero.ctaLogin}
                <ArrowIcon />
              </button>
              <button type="button" className="btn-pill btn-pill-ghost hero-cta" onClick={toHow}>
                {t.hero.ctaHow}
              </button>
            </div>
          </div>
          <HeroShare />
        </div>
      </section>

      <div className="landing-body">
        <section className="l-section l-section--tint" aria-labelledby="human-title">
          <div className="l-container">
            {head('human-title', L.humanTitle, L.humanLead)}
            <Recall />
            <p className="nh-note">{L.humanNote}</p>
          </div>
        </section>

        <section className="l-section" aria-labelledby="steps-title">
          <div className="l-container">
            {head('steps-title', L.stepsTitle, L.stepsLead, true)}
            <Story />
            <div className="nh-center">
              <button type="button" className="btn-pill btn-pill-ghost" onClick={() => setCurrentView('workflow')}>
                {L.stepsFull}
                <ArrowIcon />
              </button>
            </div>
          </div>
        </section>

        <section className="l-section l-section--tint" aria-labelledby="views-title">
          <div className="l-container nh-centered">
            {head('views-title', L.home.viewsTitle, L.home.viewsLead)}
            <Views />
          </div>
        </section>

        <section className="l-section" aria-labelledby="trust-title">
          <div className="l-container">
            <Reveal className="l-head">
              <span className="sec-tag">
                <ShieldIcon />
                {L.trustEyebrow}
              </span>
              <h2 id="trust-title" className="l-h2">
                {L.trustTitle}
              </h2>
              <p className="l-lead">{L.trustBody}</p>
              <button type="button" className="btn-pill btn-pill-ghost trust-link" onClick={() => setCurrentView('workflow')}>
                {t.nav.workflow}
                <ArrowIcon />
              </button>
            </Reveal>
            <Controls />
          </div>
        </section>

        <section className="l-section l-section--tint l-section--last nh-centered" aria-labelledby="final-title">
          <div className="l-container">
            <Finale />
            {head('final-title', L.home.finalTitle, t.brand.tagline)}
            <div className="nh-center">
              <button type="button" className="btn-pill btn-pill-charcoal hero-cta" onClick={() => setCurrentView('register')}>
                {t.nav.register}
              </button>
              <button type="button" className="btn-pill btn-pill-ghost hero-cta" onClick={() => setCurrentView('login')}>
                {t.nav.login}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
