import React, { useState } from 'react';
import { QuarterId } from '../types';
import { 
  Cloud, 
  Check, 
  Copy, 
  ExternalLink, 
  Download, 
  Upload, 
  RefreshCw, 
  X, 
  ShieldCheck, 
  FileSpreadsheet, 
  Database,
  Globe
} from 'lucide-react';

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeQuarter: QuarterId;
  syncStatus: {
    lastSynced: string | null;
    isSyncing: boolean;
    baselinesCount: number;
    movementsCount: number;
    beginningNumbersCount: number;
    syncSuccess: boolean | null;
  };
  onTriggerSync: () => void;
  onExportLocalBackup: () => void;
  onImportBackup: (jsonStr: string) => boolean;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
  activeQuarter,
  syncStatus,
  onTriggerSync,
  onExportLocalBackup,
  onImportBackup
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<boolean>(false);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const jsonUrl = `${origin}/api/movements?quarter=${activeQuarter}`;
  const csvUrl = `${origin}/api/movements?quarter=${activeQuarter}&format=csv`;
  const appShareUrl = `${origin}/?quarter=${activeQuarter}`;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportError(null);
    setImportSuccess(false);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const success = onImportBackup(text);
        if (success) {
          setImportSuccess(true);
          setTimeout(() => setImportSuccess(false), 3000);
        } else {
          setImportError('Invalid backup file structure.');
        }
      } catch (err: any) {
        setImportError('Failed to parse file: ' + err.message);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div id="cloud-sync-modal-backdrop" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        id="cloud-sync-modal-content"
        className="bg-white rounded-2xl shadow-2xl border border-gray-100 max-w-xl w-full overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-indigo-900 via-indigo-800 to-indigo-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl border border-white/15">
              <Cloud className="text-indigo-300" size={22} />
            </div>
            <div>
              <h3 className="text-lg font-bold tracking-tight">Universal Cloud Sync &amp; Access</h3>
              <p className="text-xs text-indigo-200">Access your monitored movements &amp; beginning numbers from any computer</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-indigo-200 hover:text-white hover:bg-white/10 transition-colors"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 overflow-y-auto max-h-[80vh]">
          {/* Cloud Status Banner */}
          <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-xl p-4 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-1.5 bg-emerald-100 rounded-lg text-emerald-700 shrink-0 mt-0.5">
                <ShieldCheck size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wide">Cloud Persistence Active</h4>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                </div>
                <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                  Movement tracking data and beginning numbers are automatically persisted to the server storage. When you open this app on any other computer or browser, your data is restored instantly.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-medium text-emerald-900">
                  <span className="bg-white/80 px-2 py-0.5 rounded border border-emerald-200/60">
                    Baselines: <strong>{syncStatus.baselinesCount} dates</strong>
                  </span>
                  <span className="bg-white/80 px-2 py-0.5 rounded border border-emerald-200/60">
                    Movements: <strong>{syncStatus.movementsCount} records</strong>
                  </span>
                  <span className="bg-white/80 px-2 py-0.5 rounded border border-emerald-200/60">
                    Beginning Numbers: <strong>{syncStatus.beginningNumbersCount} records</strong>
                  </span>
                </div>
              </div>
            </div>
            <button
              onClick={onTriggerSync}
              disabled={syncStatus.isSyncing}
              className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 rounded-lg transition-colors shrink-0 flex items-center gap-1.5 disabled:opacity-50"
              title="Force sync with server"
            >
              <RefreshCw size={13} className={syncStatus.isSyncing ? 'animate-spin' : ''} />
              <span>{syncStatus.isSyncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>
          </div>

          {/* Direct Access Links Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                <Globe size={14} className="text-indigo-600" />
                Access Links for Any Computer
              </label>
              <span className="text-[10px] text-gray-400 font-medium">Public / Shareable</span>
            </div>

            {/* Link 1: App Share URL */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-gray-800 flex items-center gap-1.5">
                  <Globe size={13} className="text-indigo-500" /> Web Dashboard (Auto-Sync)
                </span>
                <span className="text-[10px] text-gray-400 font-mono">Quarter: {activeQuarter}</span>
              </div>
              <div className="flex items-center gap-2">
                <input 
                  type="text" 
                  readOnly 
                  value={appShareUrl}
                  className="flex-1 px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-mono text-gray-700 truncate"
                />
                <button
                  onClick={() => copyToClipboard(appShareUrl, 'app')}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors shrink-0"
                >
                  {copiedKey === 'app' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'app' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Link 2: Direct Raw JSON API Link */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-gray-800 flex items-center gap-1.5">
                  <Database size={13} className="text-blue-500" /> Direct JSON API Link
                </span>
                <a 
                  href={jsonUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-[11px] text-indigo-600 hover:underline flex items-center gap-1 font-medium"
                >
                  Open in Tab <ExternalLink size={11} />
                </a>
              </div>
              <div className="flex items-center gap-2">
                <input 
                  type="text" 
                  readOnly 
                  value={jsonUrl}
                  className="flex-1 px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-mono text-gray-700 truncate"
                />
                <button
                  onClick={() => copyToClipboard(jsonUrl, 'json')}
                  className="px-3 py-1.5 bg-gray-800 hover:bg-gray-900 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors shrink-0"
                >
                  {copiedKey === 'json' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'json' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Link 3: Direct CSV Export Link */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-gray-800 flex items-center gap-1.5">
                  <FileSpreadsheet size={13} className="text-emerald-600" /> Direct CSV Download Link
                </span>
                <a 
                  href={csvUrl} 
                  download={`trq_movements_${activeQuarter.toLowerCase()}.csv`}
                  className="text-[11px] text-emerald-700 hover:underline flex items-center gap-1 font-medium"
                >
                  Download CSV <Download size={11} />
                </a>
              </div>
              <div className="flex items-center gap-2">
                <input 
                  type="text" 
                  readOnly 
                  value={csvUrl}
                  className="flex-1 px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-mono text-gray-700 truncate"
                />
                <button
                  onClick={() => copyToClipboard(csvUrl, 'csv')}
                  className="px-3 py-1.5 bg-gray-800 hover:bg-gray-900 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors shrink-0"
                >
                  {copiedKey === 'csv' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'csv' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Backup & Portability Section */}
          <div className="pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Device Migration &amp; Offline Backup</h4>
                <p className="text-[11px] text-gray-500">Save a physical backup file or import into another browser directly.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={onExportLocalBackup}
                className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors"
              >
                <Download size={14} />
                <span>Export Backup (JSON)</span>
              </button>

              <label className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors cursor-pointer">
                <Upload size={14} />
                <span>Import Backup (JSON)</span>
                <input 
                  type="file" 
                  accept=".json" 
                  onChange={handleFileUpload} 
                  className="hidden" 
                />
              </label>

              {importSuccess && (
                <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                  <Check size={14} /> Imported successfully!
                </span>
              )}
              {importError && (
                <span className="text-xs text-red-600 font-medium">
                  {importError}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
          <span className="text-[11px] text-gray-500">
            Last synced: {syncStatus.lastSynced ? new Date(syncStatus.lastSynced).toLocaleString() : 'Just now'}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-800 text-xs font-semibold rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
