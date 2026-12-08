import React, { useCallback, useEffect, useState } from 'react';
import { FileCheck2, PenLine, Settings, WifiOff } from 'lucide-react';
import {
  clearAllVisits,
  deleteVisit,
  getAllVisits,
  importBackupJson,
  loadSettings,
  markVisitExported,
  saveSettings,
  saveVisit,
} from './db';
import { exportVisitsCsv, shareOrDownloadPdf } from './pdf';
import { ClinicSettings, DEFAULT_SETTINGS, VisitDraft, VisitRecord } from './types';
import { VisitSetupForm } from './components/VisitSetupForm';
import { KioskSignScreen } from './components/KioskSignScreen';
import { VisitHistory } from './components/VisitHistory';
import { SettingsView } from './components/SettingsView';

type Tab = 'new' | 'history' | 'settings';

export const App: React.FC = () => {
  const [tab, setTab] = useState<Tab>('new');
  const [settings, setSettings] = useState<ClinicSettings>(DEFAULT_SETTINGS);
  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [activeDraft, setActiveDraft] = useState<{ draft: VisitDraft; locked: boolean } | null>(
    null
  );
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  }, []);

  const refreshData = useCallback(async () => {
    const [loadedSettings, loadedVisits] = await Promise.all([loadSettings(), getAllVisits()]);
    setSettings(loadedSettings);
    setVisits(loadedVisits);
  }, []);

  useEffect(() => {
    void refreshData();
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshData]);

  const handleCompleteSignature = async (record: VisitRecord) => {
    await saveVisit(record);
    setVisits((prev) => [record, ...prev]);
    showToast(`Saved signature for ${record.clientName}`);
  };

  const handleSharePdf = async (record: VisitRecord) => {
    try {
      const outcome = await shareOrDownloadPdf(record, settings);
      const exportedAtIso = await markVisitExported(record.id);
      setVisits((prev) =>
        prev.map((v) => (v.id === record.id ? { ...v, exportedAtIso } : v))
      );
      showToast(
        outcome === 'shared'
          ? 'PDF shared via iPadOS Share Sheet'
          : 'Signed PDF downloaded'
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      showToast('Could not export PDF. Please try again.');
    }
  };

  const handleDeleteVisit = async (id: string) => {
    await deleteVisit(id);
    setVisits((prev) => prev.filter((v) => v.id !== id));
    showToast('Record deleted from iPad');
  };

  const handleSaveSettings = async (next: ClinicSettings) => {
    await saveSettings(next);
    setSettings(next);
    showToast('Clinic settings saved');
  };

  const handleImportJson = async (jsonText: string) => {
    try {
      const { importedCount } = await importBackupJson(jsonText);
      await refreshData();
      showToast(`Imported ${importedCount} visit record(s)`);
      return importedCount;
    } catch {
      showToast('Invalid backup file');
      return 0;
    }
  };

  const handleClearAll = async () => {
    await clearAllVisits();
    setVisits([]);
    showToast('All local visit records cleared');
  };

  if (activeDraft) {
    return (
      <>
        <KioskSignScreen
          draft={activeDraft.draft}
          settings={settings}
          kioskLocked={activeDraft.locked}
          onComplete={handleCompleteSignature}
          onCancel={() => setActiveDraft(null)}
          onSharePdf={handleSharePdf}
          onDoneReturn={() => {
            setActiveDraft(null);
            setTab('history');
          }}
        />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark">VS</div>
          <div>
            <h1>{settings.clinicName}</h1>
            <span className="brand-sub">iPad Visit Signature Pad</span>
          </div>
        </div>

        <nav className="app-nav" aria-label="Primary navigation">
          <button
            type="button"
            className={`nav-tab ${tab === 'new' ? 'active' : ''}`}
            onClick={() => setTab('new')}
          >
            <PenLine size={18} />
            <span>New Signature</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
          >
            <FileCheck2 size={18} />
            <span>Visit Records</span>
            {visits.length > 0 && <span className="nav-count">{visits.length}</span>}
          </button>

          <button
            type="button"
            className={`nav-tab ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab('settings')}
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>
        </nav>

        {isOffline && (
          <div className="offline-pill" title="Working offline — all signatures save locally">
            <WifiOff size={15} />
            <span>Offline Ready</span>
          </div>
        )}
      </header>

      <main className="app-main">
        {tab === 'new' && (
          <VisitSetupForm
            settings={settings}
            recentVisits={visits}
            onStartSigning={(draft, locked) => setActiveDraft({ draft, locked })}
          />
        )}

        {tab === 'history' && (
          <VisitHistory
            visits={visits}
            onSharePdf={handleSharePdf}
            onExportCsv={exportVisitsCsv}
            onDelete={handleDeleteVisit}
          />
        )}

        {tab === 'settings' && (
          <SettingsView
            settings={settings}
            visits={visits}
            onSaveSettings={handleSaveSettings}
            onImportJson={handleImportJson}
            onClearAllVisits={handleClearAll}
          />
        )}
      </main>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
