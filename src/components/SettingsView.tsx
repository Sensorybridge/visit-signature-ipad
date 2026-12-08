import React, { useRef, useState } from 'react';
import { Download, Plus, Save, Shield, Trash2, Upload, X } from 'lucide-react';
import {
  ClinicSettings,
  DURATION_PRESETS,
  LOCATION_TYPES,
  LocationType,
  SERVICE_TYPES,
  ServiceType,
  VisitRecord,
} from '../types';

interface SettingsViewProps {
  settings: ClinicSettings;
  visits: VisitRecord[];
  onSaveSettings: (next: ClinicSettings) => Promise<void>;
  onImportJson: (jsonText: string) => Promise<number>;
  onClearAllVisits: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  visits,
  onSaveSettings,
  onImportJson,
  onClearAllVisits,
}) => {
  const [form, setForm] = useState<ClinicSettings>(settings);
  const [newClinician, setNewClinician] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPin = form.kioskPin.replace(/\D/g, '').slice(0, 6) || '1234';
    const next: ClinicSettings = {
      ...form,
      clinicName: form.clinicName.trim() || 'Sensory Bridge',
      kioskPin: cleanedPin.length >= 4 ? cleanedPin : '1234',
    };
    await onSaveSettings(next);
    setForm(next);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const addClinician = () => {
    const trimmed = newClinician.trim();
    if (!trimmed) return;
    if (!form.clinicians.includes(trimmed)) {
      setForm((prev) => ({ ...prev, clinicians: [...prev.clinicians, trimmed] }));
    }
    setNewClinician('');
  };

  const removeClinician = (name: string) => {
    setForm((prev) => ({
      ...prev,
      clinicians: prev.clinicians.filter((c) => c !== name),
    }));
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'visit-signature-ipad',
      settings: form,
      visits,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VisitSign_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await onImportJson(text);
    e.target.value = '';
  };

  return (
    <form className="settings-stack" onSubmit={handleSave}>
      <div className="card">
        <div className="card-header">
          <h2>Clinic Branding & PDF Header</h2>
          {savedNotice && <span className="saved-pill">Saved</span>}
        </div>

        <div className="form-row two-col">
          <div className="field-group">
            <label className="field-label" htmlFor="set-clinic-name">
              Clinic Name
            </label>
            <input
              id="set-clinic-name"
              type="text"
              className="text-input"
              value={form.clinicName}
              onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
            />
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="set-clinic-sub">
              Subtitle / Practice Tagline
            </label>
            <input
              id="set-clinic-sub"
              type="text"
              className="text-input"
              value={form.clinicSubtitle}
              onChange={(e) => setForm({ ...form, clinicSubtitle: e.target.value })}
            />
          </div>
        </div>

        <div className="form-row two-col">
          <div className="field-group">
            <label className="field-label" htmlFor="set-clinic-addr">
              Clinic Address (Optional)
            </label>
            <input
              id="set-clinic-addr"
              type="text"
              className="text-input"
              placeholder="123 Main St, Suite 200, Pasadena, CA"
              value={form.clinicAddress}
              onChange={(e) => setForm({ ...form, clinicAddress: e.target.value })}
            />
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="set-clinic-phone">
              Clinic Phone (Optional)
            </label>
            <input
              id="set-clinic-phone"
              type="text"
              className="text-input"
              placeholder="(626) 555-0199"
              value={form.clinicPhone}
              onChange={(e) => setForm({ ...form, clinicPhone: e.target.value })}
            />
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="set-attestation">
            Default Client / Guardian Attestation Statement
          </label>
          <textarea
            id="set-attestation"
            className="text-input textarea"
            rows={3}
            value={form.defaultAttestation}
            onChange={(e) => setForm({ ...form, defaultAttestation: e.target.value })}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2>Clinicians & Session Defaults</h2>
        </div>

        <div className="field-group">
          <label className="field-label">Quick-Select Clinicians</label>
          <div className="clinician-add-row">
            <input
              type="text"
              className="text-input"
              placeholder="Add clinician name (e.g., Jane Doe, OTR/L)"
              value={newClinician}
              onChange={(e) => setNewClinician(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addClinician();
                }
              }}
            />
            <button type="button" className="btn-secondary" onClick={addClinician}>
              <Plus size={16} /> Add
            </button>
          </div>

          <div className="chip-row">
            {form.clinicians.map((c) => (
              <span key={c} className="removable-chip">
                {c}
                <button
                  type="button"
                  onClick={() => removeClinician(c)}
                  aria-label={`Remove ${c}`}
                >
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="form-row three-col">
          <div className="field-group">
            <label className="field-label" htmlFor="def-service">
              Default Service
            </label>
            <select
              id="def-service"
              className="text-input"
              value={form.defaultServiceType}
              onChange={(e) =>
                setForm({ ...form, defaultServiceType: e.target.value as ServiceType })
              }
            >
              {SERVICE_TYPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="def-loc">
              Default Location
            </label>
            <select
              id="def-loc"
              className="text-input"
              value={form.defaultLocation}
              onChange={(e) =>
                setForm({ ...form, defaultLocation: e.target.value as LocationType })
              }
            >
              {LOCATION_TYPES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="def-dur">
              Default Duration
            </label>
            <select
              id="def-dur"
              className="text-input"
              value={form.defaultDurationMinutes}
              onChange={(e) =>
                setForm({ ...form, defaultDurationMinutes: Number(e.target.value) })
              }
            >
              {DURATION_PRESETS.map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="section-title">
            <Shield size={18} />
            <h2>Kiosk Hand-Off Privacy & PIN Lock</h2>
          </div>
        </div>

        <div className="form-row two-col">
          <div className="field-group">
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={form.requirePinToUnlock}
                onChange={(e) => setForm({ ...form, requirePinToUnlock: e.target.checked })}
              />
              <span>Require clinician PIN to exit signature screen (protects other clients&apos; records)</span>
            </label>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="kiosk-pin">
              Clinician Unlock PIN (4–6 digits)
            </label>
            <input
              id="kiosk-pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              className="text-input"
              value={form.kioskPin}
              onChange={(e) => setForm({ ...form, kioskPin: e.target.value.replace(/\D/g, '') })}
            />
          </div>
        </div>

        <div className="settings-save-row">
          <button type="submit" className="btn-primary">
            <Save size={17} />
            Save Settings
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2>On-Device Data & Backup ({visits.length} records stored locally)</h2>
        </div>
        <p className="muted-copy">
          All visit signatures stay offline on this iPad inside browser IndexedDB storage. Export a
          JSON backup before clearing Safari website data or switching iPads.
        </p>

        <div className="backup-actions">
          <button type="button" className="btn-secondary" onClick={handleExportBackup}>
            <Download size={16} />
            Export JSON Backup
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            Import JSON Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />

          {confirmWipe ? (
            <div className="confirm-delete-bar">
              <span>Permanently wipe all {visits.length} records?</span>
              <button
                type="button"
                className="btn-danger sm"
                onClick={async () => {
                  await onClearAllVisits();
                  setConfirmWipe(false);
                }}
              >
                Confirm Wipe
              </button>
              <button type="button" className="btn-chip" onClick={() => setConfirmWipe(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn-chip danger-ghost"
              disabled={visits.length === 0}
              onClick={() => setConfirmWipe(true)}
            >
              <Trash2 size={15} />
              Clear All Local Records
            </button>
          )}
        </div>
      </div>
    </form>
  );
};
