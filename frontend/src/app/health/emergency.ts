/** The essentials an emergency card shows — the exact shape of GET/POST emergency-card responses. */
export interface EmergencyEssentials {
  nameAr: string;
  nameEn: string;
  bloodType: string | null;
  allergies: Array<{ nameAr: string; nameEn: string; reaction: string | null; severity: string | null }>;
  conditions: string[];
  medications: Array<{ name: string; dose: string | null; frequency: string | null }>;
  emergencyContact: { name: string | null; phone: string | null };
  lastUpdatedAt: string | null;
}

export interface EmergencyCardStatus {
  active: boolean;
  issuedAt: string | null;
  viewCount: number;
  lastViewedAt: string | null;
}

export interface IssuedEmergencyCard {
  token: string;
  issuedAt: string;
  essentials: EmergencyEssentials;
}

/**
 * The QR holds only this link. The token after "#/emergency/" never reaches a server log because
 * browsers do not send the fragment; the page posts it in the body, like a visit share.
 */
export const emergencyUrl = (token: string) => `${window.location.origin}/#/emergency/${token}`;
