import React, { useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Share2, ShieldCheck, UserCheck } from 'lucide-react';
import {
  ClinicSettings,
  SIGNER_RELATIONSHIPS,
  SignerRelationship,
  VisitDraft,
  VisitRecord,
} from '../types';
import { SignaturePad, SignaturePadHandle } from './SignaturePad';
import { PinModal } from './PinModal';

interface KioskSignScreenProps {
  draft: VisitDraft;
  settings: ClinicSettings;
  kioskLocked: boolean;
  onComplete: (record: VisitRecord) => Promise<void>;
  onCancel: () => void;
  onSharePdf: (record: VisitRecord) => Promise<void>;
  onDoneReturn: () => void;
}

function generateVerificationCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'VS-';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < 6; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export const KioskSignScreen: React.FC<KioskSignScreenProps> = ({
  draft,
  settings,
  kioskLocked,
  onComplete,
  onCancel,
  onSharePdf,
  onDoneReturn,
}) => {
  const sigRef = useRef<SignaturePadHandle | null>(null);
  const [signerName, setSignerName] = useState('');
  const [relationship, setRelationship] = useState<SignerRelationship>('Parent / Legal Guardian');
  const [hasInk, setHasInk] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedRecord, setSavedRecord] = useState<VisitRecord | null>(null);
  const [pinPromptAction, setPinPromptAction] = useState<'cancel' | 'done' | null>(null);

  const handleConfirm = async () => {
    const trimmedSigner = signerName.trim();
    if (!trimmedSigner) {
      setError('Please enter the printed name of the person signing.');
      return;
    }
    const exported = sigRef.current?.exportSignature();
    if (!exported) {
      setError('Please sign in the signature box before confirming.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const record: VisitRecord = {
        ...draft,
        id: crypto.randomUUID(),
        verificationCode: generateVerificationCode(),
        signerName: trimmedSigner,
        signerRelationship: relationship,
        attestationText: settings.defaultAttestation,
        signatureDataUrl: exported.dataUrl,
        signedAtIso: nowIso,
        createdAtIso: nowIso,
        inputMethod: exported.inputMethod,
      };
      await onComplete(record);
      setSavedRecord(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save signature.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestExit = (action: 'cancel' | 'done') => {
    if (kioskLocked) {
      setPinPromptAction(action);
    } else if (action === 'cancel') {
      onCancel();
    } else {
      onDoneReturn();
    }
  };

  if (savedRecord) {
    return (
      <div className="kiosk-shell">
        <div className="kiosk-complete-card">
          <div className="success-circle">
            <CheckCircle2 size={54} />
          </div>
          <h1>Thank You — Visit Signed</h1>
          <p className="kiosk-complete-sub">
            Visit verification for <strong>{savedRecord.clientName}</strong> has been securely
            recorded on this iPad.
          </p>

          <div className="complete-meta">
            <span>Ref: {savedRecord.verificationCode}</span>
            <span>•</span>
            <span>Signed by {savedRecord.signerName}</span>
            <span>•</span>
            <span>{savedRecord.visitDate}</span>
          </div>

          <div className="complete-actions">
            {kioskLocked ? (
              <button
                type="button"
                className="btn-primary xl"
                onClick={() => handleRequestExit('done')}
              >
                <Lock size={18} />
                Return iPad to Clinician (Unlock)
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-primary xl"
                  onClick={() => onSharePdf(savedRecord)}
                >
                  <Share2 size={18} />
                  Share / Export Signed PDF
                </button>
                <button type="button" className="btn-secondary xl" onClick={onDoneReturn}>
                  Record Another Visit
                </button>
              </>
            )}
          </div>
        </div>

        {pinPromptAction && (
          <PinModal
            expectedPin={settings.kioskPin}
            onUnlock={() => {
              const action = pinPromptAction;
              setPinPromptAction(null);
              if (action === 'cancel') onCancel();
              else onDoneReturn();
            }}
            onCancel={() => setPinPromptAction(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="kiosk-shell">
      <div className="kiosk-topbar">
        <button
          type="button"
          className="btn-ghost"
          onClick={() => handleRequestExit('cancel')}
        >
          {kioskLocked ? <Lock size={16} /> : <ArrowLeft size={16} />}
          {kioskLocked ? 'Clinician Unlock' : 'Back to Setup'}
        </button>

        <div className="kiosk-clinic-brand">
          <strong>{settings.clinicName}</strong>
          <span>Visit Signature Verification</span>
        </div>

        <div className="kiosk-lock-badge">
          <ShieldCheck size={16} />
          <span>{kioskLocked ? 'Kiosk Locked' : 'Direct Sign'}</span>
        </div>
      </div>

      <div className="kiosk-body">
        <div className="visit-summary-strip">
          <div className="summary-item">
            <span className="summary-label">Client</span>
            <span className="summary-value">{draft.clientName}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Date & Time</span>
            <span className="summary-value">
              {draft.visitDate} • {formatTime12h(draft.visitTime)}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Service & Duration</span>
            <span className="summary-value">
              {draft.serviceType} ({draft.durationMinutes} min • {draft.location})
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Clinician</span>
            <span className="summary-value">{draft.clinicianName}</span>
          </div>
        </div>

        <div className="kiosk-signer-row">
          <div className="field-group">
            <label className="field-label" htmlFor="signer-name">
              <UserCheck size={14} /> Printed Name of Signer <span className="required">*</span>
            </label>
            <input
              id="signer-name"
              type="text"
              className="text-input large"
              placeholder="Parent, guardian, or client full name"
              value={signerName}
              onChange={(e) => {
                setSignerName(e.target.value);
                setError('');
              }}
              autoComplete="off"
            />
          </div>

          <div className="field-group">
            <label className="field-label">Relationship to Client</label>
            <div className="chip-row">
              {SIGNER_RELATIONSHIPS.map((rel) => (
                <button
                  key={rel}
                  type="button"
                  className={`pill-btn ${relationship === rel ? 'selected' : ''}`}
                  onClick={() => {
                    setRelationship(rel);
                    if (rel === 'Client (Self)' && !signerName.trim()) {
                      setSignerName(draft.clientName);
                    }
                  }}
                >
                  {rel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="attestation-box">{settings.defaultAttestation}</div>

        <SignaturePad ref={sigRef} onChange={setHasInk} />

        {error && <div className="alert-error">{error}</div>}

        <div className="kiosk-footer">
          <button
            type="button"
            className="btn-primary xxl"
            disabled={saving || !hasInk}
            onClick={handleConfirm}
          >
            <CheckCircle2 size={22} />
            {saving ? 'Saving Signature...' : 'Confirm & Save Signature'}
          </button>
        </div>
      </div>

      {pinPromptAction && (
        <PinModal
          expectedPin={settings.kioskPin}
          onUnlock={() => {
            const action = pinPromptAction;
            setPinPromptAction(null);
            if (action === 'cancel') onCancel();
            else onDoneReturn();
          }}
          onCancel={() => setPinPromptAction(null)}
        />
      )}
    </div>
  );
};
