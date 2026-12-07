import { describe, expect, it } from 'vitest';
import { daysUntil, waitingSteps, type HomeFacts } from './today.js';

const today = new Date(2026, 11, 7, 23, 30);
const home = (over: Partial<HomeFacts> = {}): HomeFacts => ({ counts: { entries: 3, symptoms: 0, documents: 0 }, upcoming: null, latestPrep: null, documentsWithSuggestions: 0, ...over });
const kinds = (h: HomeFacts, dates: Array<string | null> = []) => waitingSteps(h, dates.map((refillDate) => ({ refillDate })), today).map((s) => s.kind);

describe('waitingSteps', () => {
  it('counts calendar days, whatever the hour', () => {
    expect(daysUntil('2026-12-08', today)).toBe(1);
    expect(daysUntil('2026-12-06', today)).toBe(-1);
  });
  it('is calm when nothing waits and asks for a first entry when the record is empty', () => {
    expect(kinds(home())).toEqual([]);
    expect(kinds(home({ counts: { entries: 0, symptoms: 0, documents: 0 } }))).toEqual(['start']);
  });
  it('puts a due refill before the visit, and a coming refill after it', () => {
    const h = home({ upcoming: { date: '2026-12-10' } });
    expect(kinds(h, ['2026-12-07'])).toEqual(['refill', 'prepare']);
    expect(kinds(h, ['2026-12-12'])).toEqual(['prepare', 'refill']);
    expect(kinds(home(), ['2026-12-15', null])).toEqual([]);
  });
  it('does not ask to prepare twice, too early, or after approval', () => {
    const upcoming = { date: '2026-12-10' };
    expect(kinds(home({ upcoming, latestPrep: { id: 'p', visitDate: upcoming.date, status: 'draft' } }))).toEqual(['draft']);
    expect(kinds(home({ upcoming, latestPrep: { id: 'p', visitDate: '2027-01-01', status: 'draft' } }))).toEqual(['prepare', 'draft']);
    expect(kinds(home({ upcoming, latestPrep: { id: 'p', visitDate: upcoming.date, status: 'approved' } }))).toEqual([]);
    expect(kinds(home({ upcoming, latestPrep: { id: 'p', visitDate: '2026-10-01', status: 'approved' } }))).toEqual(['prepare']);
    expect(kinds(home({ upcoming: { date: '2027-03-01' } }))).toEqual([]);
  });
});
