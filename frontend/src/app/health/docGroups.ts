/** The three document groups the file and the library use instead of the nine stored types. */
export const DOC_GROUPS = ['tests', 'reports', 'other'] as const;
export type DocGroup = (typeof DOC_GROUPS)[number];

export const docGroup = (t: string | null | undefined): DocGroup =>
  t === 'lab_report' || t === 'imaging_report' ? 'tests' : t === 'prescription' || t === 'discharge_summary' || t === 'clinical_note' || t === 'referral' ? 'reports' : 'other';
