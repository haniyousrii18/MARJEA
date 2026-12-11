import React from 'react';
import type { AppRole } from './nav.js';
import { PatientToday } from './health/Home.js';

// Only the home page ships with the first load; every other page is fetched when it is first opened.
const page = <T extends string>(load: () => Promise<Record<T, React.ComponentType<any>>>, name: T) => React.lazy(() => load().then((m) => ({ default: m[name] })));
const PatientProfile = page(() => import('./health/Profile.js'), 'PatientProfile');
const PatientSymptoms = page(() => import('./health/Symptoms.js'), 'PatientSymptoms');
const PatientTimeline = page(() => import('./health/PatientTimeline.js'), 'PatientTimeline');
const PatientVault = page(() => import('./health/Vault.js'), 'PatientVault');
const PatientVisits = page(() => import('./health/Visits.js'), 'PatientVisits');
const PrepEditor = page(() => import('./health/PrepEditor.js'), 'PrepEditor');
const PatientAssistant = page(() => import('./health/Assistant.js'), 'PatientAssistant');
const PatientSharing = page(() => import('./health/Sharing.js'), 'PatientSharing');
const Settings = page(() => import('./pages/settings.js'), 'Settings');
const NotificationsPage = page(() => import('./notifications/NotificationsPage.js'), 'NotificationsPage');

export interface PageContext {
  role: AppRole;
  navigate: (route: string) => void;
}

/** Maps a route to its page. The shell has already refused routes outside the patient base segment. */
export function resolvePage(route: string, ctx: PageContext): React.ReactNode {
  const { navigate } = ctx;
  const parts = route.split('/');

  if (parts.length === 2 && parts[1] === 'settings') return <Settings role={ctx.role} navigate={navigate} />;
  if (parts.length === 2 && parts[1] === 'notifications') return <NotificationsPage role={ctx.role} navigate={navigate} />;

  switch (route) {
    case 'patient/home':
      return <PatientToday navigate={navigate} />;
    case 'patient/profile':
      return <PatientProfile navigate={navigate} />;
    case 'patient/timeline':
      return <PatientTimeline navigate={navigate} />;
    case 'patient/symptoms':
      return <PatientSymptoms />;
    case 'patient/documents':
      return <PatientVault />;
    case 'patient/visits':
      return <PatientVisits navigate={navigate} />;
    case 'patient/assistant':
      return <PatientAssistant navigate={navigate} />;
    case 'patient/sharing':
      return <PatientSharing navigate={navigate} />;
  }

  if (parts.length === 3 && parts[0] === 'patient' && parts[1] === 'profile' && ['meds', 'tests', 'reports', 'other'].includes(parts[2])) {
    return <PatientProfile navigate={navigate} group={parts[2] as 'meds' | 'tests' | 'reports' | 'other'} />;
  }
  if (parts[0] === 'patient' && parts[1] === 'visits' && parts[2] === 'prep' && parts[3]) {
    return <PrepEditor key={parts[3]} id={parts[3]} navigate={navigate} />;
  }
  return null;
}
