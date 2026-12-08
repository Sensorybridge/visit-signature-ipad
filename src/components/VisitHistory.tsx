import React, { useMemo, useState } from 'react';
import {
  CheckCircle,
  Download,
  FileSpreadsheet,
  FileText,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { VisitRecord } from '../types';

interface VisitHistoryProps {
  visits: VisitRecord[];
  onSharePdf: (record: VisitRecord) => Promise<void>;
  onExportCsv: (records: VisitRecord[]) => void;
  onDelete: (id: string) => Promise<void>;
}

type DateFilter = 'all' | 'today' | 'week';

export const VisitHistory: React.FC<VisitHistoryProps> = ({
  visits,
  onSharePdf,
  onExportCsv,
  onDelete,
}) => {
  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(visits[0]?.id ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekAgoStr = weekAgo.toISOString().slice(0, 10);

    const q = query.trim().toLowerCase();

    return visits.filter((v) => {
      if (dateFilter === 'today' && v.visitDate !== todayStr) return false;
      if (dateFilter === 'week' && v.visitDate < weekAgoStr) return false;
      if (!q) return true;
      return (
        v.clientName.toLowerCase().includes(q) ||
        v.signerName.toLowerCase().includes(q) ||
        v.clinicianName.toLowerCase().includes(q) ||
        v.serviceType.toLowerCase().includes(q) ||
        v.verificationCode.toLowerCase().includes(q)
      );
    });
  }, [visits, query, dateFilter]);

  const selected = useMemo(
    () => filtered.find((v) => v.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  return (
    <div className="history-layout">
      <div className="history-list-pane card">
        <div className="history-toolbar">
          <div className="search-box">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search client, signer, clinician, or ref..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="history-filter-row">
            <div className="chip-row compact">
              {(['all', 'today', 'week'] as DateFilter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`pill-btn sm ${dateFilter === f ? 'selected' : ''}`}
                  onClick={() => setDateFilter(f)}
                >
                  {f === 'all' ? 'All Dates' : f === 'today' ? 'Today' : 'Last 7 Days'}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn-chip"
              disabled={filtered.length === 0}
              onClick={() => onExportCsv(filtered)}
              title="Export visible records to CSV for billing/audit log"
            >
              <FileSpreadsheet size={15} />
              Export CSV ({filtered.length})
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <FileText size={36} />
            <h3>No signed visit records</h3>
            <p>
              {visits.length === 0
                ? 'Signed visits recorded on this iPad will appear here for offline review and PDF export.'
                : 'No records match your current search or date filter.'}
            </p>
          </div>
        ) : (
          <div className="visit-list">
            {filtered.map((v) => {
              const isSelected = selected?.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`visit-list-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedId(v.id);
                    setConfirmDeleteId(null);
                  }}
                >
                  <div className="visit-item-top">
                    <strong>{v.clientName}</strong>
                    <span className="visit-item-date">{v.visitDate}</span>
                  </div>
                  <div className="visit-item-mid">
                    <span>
                      {v.serviceType} • {v.durationMinutes} min
                    </span>
                    <span className="ref-code">{v.verificationCode}</span>
                  </div>
                  <div className="visit-item-bot">
                    <span>Signed by {v.signerName}</span>
                    {v.exportedAtIso && (
                      <span className="exported-tag">
                        <CheckCircle size={12} /> Exported
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="history-detail-pane card">
        {!selected ? (
          <div className="empty-state">
            <Download size={34} />
            <h3>Select a visit record</h3>
            <p>Tap any signed visit on the left to inspect the signature and export a PDF receipt.</p>
          </div>
        ) : (
          <div className="detail-content">
            <div className="detail-header">
              <div>
                <span className="badge-subtle">{selected.verificationCode}</span>
                <h2>{selected.clientName}</h2>
                <p className="detail-sub">
                  {selected.visitDate} at {selected.visitTime} • {selected.durationMinutes} min •{' '}
                  {selected.serviceType} ({selected.location})
                </p>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={() => onSharePdf(selected)}
              >
                <Share2 size={17} />
                Share / Export PDF
              </button>
            </div>

            <div className="detail-grid">
              <div>
                <span className="detail-label">Clinician</span>
                <span className="detail-val">{selected.clinicianName}</span>
              </div>
              <div>
                <span className="detail-label">Signed By</span>
                <span className="detail-val">
                  {selected.signerName} ({selected.signerRelationship})
                </span>
              </div>
              <div>
                <span className="detail-label">Timestamp</span>
                <span className="detail-val">
                  {new Date(selected.signedAtIso).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="detail-label">Client DOB / ID</span>
                <span className="detail-val">
                  {[selected.clientDob, selected.clientId].filter(Boolean).join(' • ') || '—'}
                </span>
              </div>
            </div>

            {selected.notes && (
              <div className="detail-notes">
                <span className="detail-label">Session Note</span>
                <p>{selected.notes}</p>
              </div>
            )}

            <div className="detail-sig-box">
              <span className="detail-label">Captured Signature</span>
              <div className="sig-preview-frame">
                <img src={selected.signatureDataUrl} alt={`Signature of ${selected.signerName}`} />
              </div>
            </div>

            <div className="detail-attestation">
              <span className="detail-label">Attestation Agreed</span>
              <p>{selected.attestationText}</p>
            </div>

            <div className="detail-danger-row">
              {confirmDeleteId === selected.id ? (
                <div className="confirm-delete-bar">
                  <span>Delete this signed record from this iPad?</span>
                  <button
                    type="button"
                    className="btn-danger sm"
                    onClick={async () => {
                      await onDelete(selected.id);
                      setConfirmDeleteId(null);
                    }}
                  >
                    Yes, Delete
                  </button>
                  <button
                    type="button"
                    className="btn-chip"
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-chip danger-ghost"
                  onClick={() => setConfirmDeleteId(selected.id)}
                >
                  <Trash2 size={15} />
                  Delete Record
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
