import type { AsyncState } from '../api.js';
import type { TimelineItem } from '../record/Timeline.js';
import type { Prep } from './Visits.js';

/**
 * The one place the Visits page gets its data. The assistant (with its retrieval system) will create the patient's upcoming
 * appointments and write each visit's summary; until it exists nothing is shown, so no sample records appear.
 * To connect it, return the assistant's output here in these two shapes:
 *   upcoming: appointments and visits as timeline items (`type: 'appointment'` with data.date / startTime / reason / status,
 *             or `type: 'patient_entry'` with data.kind === 'visit' and data.title), past ones included;
 *   preps:    one summary per visit (see `Prep`: visitDate, status draft | approved, content.reason / sections).
 */
export interface VisitsFeed {
  upcoming: AsyncState<TimelineItem[]>;
  preps: AsyncState<Prep[]>;
  reload: () => void;
}

export function useVisitsFeed(_version: number): VisitsFeed {
  return { upcoming: { status: 'ready', data: [] }, preps: { status: 'ready', data: [] }, reload: () => {} };
}
