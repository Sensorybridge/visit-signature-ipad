export type ServiceType =
  | 'Occupational Therapy'
  | 'Physical Therapy'
  | 'Speech Therapy'
  | 'Evaluation'
  | 'Re-Evaluation'
  | 'Consultation'
  | 'Other';

export type LocationType = 'Clinic' | 'Home' | 'School' | 'Telehealth';

export type SignerRelationship =
  | 'Parent / Legal Guardian'
  | 'Client (Self)'
  | 'Caregiver'
  | 'Authorized Representative';

export interface VisitDraft {
  clientName: string;
  clientDob?: string;
  clientId?: string;
  visitDate: string; // YYYY-MM-DD
  visitTime: string; // HH:MM (24h)
  durationMinutes: number;
  serviceType: ServiceType;
  location: LocationType;
  clinicianName: string;
  notes?: string;
}

export interface VisitRecord extends VisitDraft {
  id: string;
  verificationCode: string;
  signerName: string;
  signerRelationship: SignerRelationship;
  attestationText: string;
  signatureDataUrl: string; // High-DPI PNG data URL
  signedAtIso: string;
  createdAtIso: string;
  inputMethod: 'pencil' | 'touch' | 'mouse' | 'mixed';
  exportedAtIso?: string;
}

export interface ClinicSettings {
  clinicName: string;
  clinicSubtitle: string;
  clinicAddress: string;
  clinicPhone: string;
  defaultAttestation: string;
  clinicians: string[];
  kioskPin: string;
  requirePinToUnlock: boolean;
  defaultDurationMinutes: number;
  defaultServiceType: ServiceType;
  defaultLocation: LocationType;
}

export const SERVICE_TYPES: ServiceType[] = [
  'Occupational Therapy',
  'Physical Therapy',
  'Speech Therapy',
  'Evaluation',
  'Re-Evaluation',
  'Consultation',
  'Other',
];

export const LOCATION_TYPES: LocationType[] = [
  'Clinic',
  'Home',
  'School',
  'Telehealth',
];

export const SIGNER_RELATIONSHIPS: SignerRelationship[] = [
  'Parent / Legal Guardian',
  'Client (Self)',
  'Caregiver',
  'Authorized Representative',
];

export const DURATION_PRESETS = [30, 45, 50, 60, 90];

export const DEFAULT_SETTINGS: ClinicSettings = {
  clinicName: 'Sensory Bridge',
  clinicSubtitle: 'Pediatric Therapy & Rehabilitation Services',
  clinicAddress: '',
  clinicPhone: '',
  defaultAttestation:
    'I confirm that the therapy/clinical visit described above was provided on the date, time, and duration listed, and I verify my attendance/participation as the client or authorized parent/legal guardian.',
  clinicians: ['Bryan Kwon, OTD, OTR/L'],
  kioskPin: '1234',
  requirePinToUnlock: true,
  defaultDurationMinutes: 60,
  defaultServiceType: 'Occupational Therapy',
  defaultLocation: 'Clinic',
};
