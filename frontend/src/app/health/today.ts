/** What the home page asks the patient to do next. Pure, so the order can be tested. Nothing here is a clinical judgement. */

export const REFILL_SOON_DAYS = 7;
/** A visit further off than this is shown in its section but does not ask for anything yet. */
export const PREPARE_WITHIN_DAYS = 30;

export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Whole calendar days from `today` to an ISO date; negative when it has passed. */
export const daysUntil = (iso: string, today: Date) => Math.round((Date.parse(iso) - Date.parse(isoDay(today))) / 86_400_000);

export interface HomeFacts {
  counts: { entries: number; symptoms: number; documents: number };
  upcoming: { date: string } | null;
  latestPrep: { id: string; visitDate: string | null; status: 'draft' | 'approved' } | null;
  documentsWithSuggestions: number;
}

export type Step<M> =
  | { kind: 'refill'; med: M; days: number }
  | { kind: 'prepare'; date: string }
  | { kind: 'draft'; id: string }
  | { kind: 'review'; n: number }
  | { kind: 'start' };

/** Most pressing first. An empty list means nothing is waiting. */
export function waitingSteps<M extends { refillDate: string | null }>(home: HomeFacts, meds: M[], today = new Date()): Step<M>[] {
  const refills = meds
    .flatMap((med) => (med.refillDate ? [{ kind: 'refill' as const, med, days: daysUntil(med.refillDate, today) }] : []))
    .filter((r) => r.days <= REFILL_SOON_DAYS)
    .sort((a, b) => a.days - b.days);
  const { upcoming, latestPrep: prep } = home;
  const draft: Step<M>[] = prep?.status === 'draft' ? [{ kind: 'draft', id: prep.id }] : [];
  // a draft written for another visit does not count as preparing this one
  const draftForIt = prep?.status === 'draft' && (!prep.visitDate || prep.visitDate === upcoming?.date);
  const prepared = prep?.status === 'approved' && (!prep.visitDate || prep.visitDate === upcoming?.date);
  const prepare: Step<M>[] = upcoming && !draftForIt && !prepared && daysUntil(upcoming.date, today) <= PREPARE_WITHIN_DAYS ? [{ kind: 'prepare', date: upcoming.date }] : [];

  const steps: Step<M>[] = [
    ...refills.filter((r) => r.days <= 0),
    ...prepare,
    ...refills.filter((r) => r.days > 0),
    ...draft,
    ...(home.documentsWithSuggestions > 0 ? [{ kind: 'review' as const, n: home.documentsWithSuggestions }] : []),
  ];
  const { entries, symptoms, documents } = home.counts;
  return steps.length || entries + symptoms + documents > 0 ? steps : [{ kind: 'start' }];
}
