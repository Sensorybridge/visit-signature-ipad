import React, { useMemo, useState } from 'react';
import { Calendar, Clock, Lock, PenLine, User, MapPin, Stethoscope } from 'lucide-react';
import {
  ClinicSettings,
  DURATION_PRESETS,
  LOCATION_TYPES,
  LocationType,
  SERVICE_TYPES,
  ServiceType,
  VisitDraft,
  VisitRecord,
} from '../types';

interface VisitSetupFormProps {
  settings: ClinicSettings;
  recentVisits: VisitRecord[];
  onStartSigning: (draft: VisitDraft, kioskLocked: boolean) => void;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentTimeString(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export const VisitSetupForm: React.FC<VisitSetupFormProps> = ({
  settings,
  recentVisits,
  onStartSigning,
}) => {
  const [clientName, setClientName] = useState('');
  const [clientDob, setClientDob] = useState('');
  const [clientId, setClientId] = useState('');
  const [visitDate, setVisitDate] = useState(getTodayDateString);
  const [visitTime, setVisitTime] = useState(getCurrentTimeString);
  const [durationMinutes, setDurationMinutes] = useState<number>(settings.defaultDurationMinutes);
  const [serviceType, setServiceType] = useState<ServiceType>(settings.defaultServiceType);
  const [location, setLocation] = useState<LocationType>(settings.defaultLocation);
  const [clinicianName, setClinicianName] = useState(settings.clinicians[0] ?? '');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState('');

  // Extract unique recent clients for 1-tap autofill
  const recentClients = useMemo(() => {
    const seen = new Map<string, { name: string; dob?: string; id?: string }>();
    for (const v of recentVisits) {
      const key = v.clientName.trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.set(key, { name: v.clientName, dob: v.clientDob, id: v.clientId });
      }
      if (seen.size >= 8) break;
    }
    return Array.from(seen.values());
  }, [recentVisits]);

  const handleLaunch = (kioskLocked: boolean) => {
    if (!clientName.trim()) {
      setValidationError('Please enter the client name before proceeding.');
      return;
    }
    if (!clinicianName.trim()) {
      setValidationError('Please select or enter the clinician name.');
      return;
    }
    setValidationError('');

    onStartSigning(
      {
        clientName: clientName.trim(),
        clientDob: clientDob.trim() || undefined,
        clientId: clientId.trim() || undefined,
        visitDate,
        visitTime,
        durationMinutes: Math.max(5, Number(durationMinutes) || 60),
        serviceType,
        location,
        clinicianName: clinicianName.trim(),
        notes: notes.trim() || undefined,
      },
      kioskLocked
    );
  };

  return (
    <div className="setup-grid">
      <div className="card">
        <div className="card-header">
          <div className="section-title">
            <User size={18} />
            <h2>Client & Visit Information</h2>
          </div>
          <span className="badge-subtle">Step 1 of 2</span>
        </div>

        {recentClients.length > 0 && (
          <div className="field-group">
            <label className="field-label">Recent Clients (Tap to Fill)</label>
            <div className="chip-row">
              {recentClients.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  className={`pill-btn ${clientName === c.name ? 'selected' : ''}`}
                  onClick={() => {
                    setClientName(c.name);
                    setClientDob(c.dob ?? '');
                    setClientId(c.id ?? '');
                    setValidationError('');
                  }}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="form-row two-col">
          <div className="field-group">
            <label className="field-label" htmlFor="client-name">
              Client Full Name <span className="required">*</span>
            </label>
            <input
              id="client-name"
              type="text"
              className="text-input large"
              placeholder="e.g., Maya Lin"
              value={clientName}
              onChange={(e) => {
                setClientName(e.target.value);
                setValidationError('');
              }}
              autoComplete="off"
            />
          </div>

          <div className="form-row two-col nested">
            <div className="field-group">
              <label className="field-label" htmlFor="client-dob">
                DOB (Optional)
              </label>
              <input
                id="client-dob"
                type="date"
                className="text-input"
                value={clientDob}
                onChange={(e) => setClientDob(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="client-id">
                Client / UCI # (Optional)
              </label>
              <input
                id="client-id"
                type="text"
                className="text-input"
                placeholder="Optional ID"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="form-row three-col">
          <div className="field-group">
            <label className="field-label" htmlFor="visit-date">
              <Calendar size={14} /> Visit Date
            </label>
            <input
              id="visit-date"
              type="date"
              className="text-input"
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="visit-time">
              <Clock size={14} /> Start Time
            </label>
            <input
              id="visit-time"
              type="time"
              className="text-input"
              value={visitTime}
              onChange={(e) => setVisitTime(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="visit-duration">
              Duration (min)
            </label>
            <input
              id="visit-duration"
              type="number"
              min={5}
              max={480}
              step={5}
              className="text-input"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="field-group">
          <div className="chip-row">
            {DURATION_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                className={`pill-btn ${durationMinutes === mins ? 'selected' : ''}`}
                onClick={() => setDurationMinutes(mins)}
              >
                {mins} min
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <label className="field-label">
            <Stethoscope size={14} /> Service / Discipline
          </label>
          <div className="chip-row">
            {SERVICE_TYPES.map((st) => (
              <button
                key={st}
                type="button"
                className={`pill-btn ${serviceType === st ? 'selected' : ''}`}
                onClick={() => setServiceType(st)}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="form-row two-col">
          <div className="field-group">
            <label className="field-label">
              <MapPin size={14} /> Setting / Location
            </label>
            <div className="chip-row">
              {LOCATION_TYPES.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  className={`pill-btn ${location === loc ? 'selected' : ''}`}
                  onClick={() => setLocation(loc)}
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="clinician-name">
              Clinician / Provider <span className="required">*</span>
            </label>
            <input
              id="clinician-name"
              type="text"
              className="text-input"
              placeholder="Clinician name"
              value={clinicianName}
              onChange={(e) => setClinicianName(e.target.value)}
            />
            {settings.clinicians.length > 0 && (
              <div className="chip-row compact">
                {settings.clinicians.map((clin) => (
                  <button
                    key={clin}
                    type="button"
                    className={`pill-btn sm ${clinicianName === clin ? 'selected' : ''}`}
                    onClick={() => setClinicianName(clin)}
                  >
                    {clin}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="visit-notes">
            Session Note / Reference (Optional — appears on PDF)
          </label>
          <input
            id="visit-notes"
            type="text"
            className="text-input"
            placeholder="e.g., Make-up session, Auth #12345, Parent present"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {validationError && <div className="alert-error">{validationError}</div>}

        <div className="setup-actions">
          <button
            type="button"
            className="btn-primary xl"
            onClick={() => handleLaunch(settings.requirePinToUnlock)}
          >
            <Lock size={19} />
            {settings.requirePinToUnlock
              ? 'Hand iPad to Client (Kiosk Lock)'
              : 'Proceed to Signature Screen'}
          </button>

          {settings.requirePinToUnlock && (
            <button
              type="button"
              className="btn-secondary xl"
              onClick={() => handleLaunch(false)}
            >
              <PenLine size={18} />
              Quick Sign (No PIN Lock)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
