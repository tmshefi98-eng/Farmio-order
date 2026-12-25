import { ChevronRight, Download, Smartphone, Upload } from 'lucide-react';
import { ChangeEvent, useEffect, useState } from 'react';
import { FarmioStore } from '../../types/farmio';
import { formatHistoryDate } from '../../utils/date';
import { buildConsolidatedMatrix } from '../../utils/farmioMatrix';
import {
  downloadFarmioBackup,
  getFarmioStorageBytes,
  validateAndNormalizeBackup,
} from '../../utils/farmioStorage';

interface BackupAndApkViewProps {
  shops: readonly string[];
  store: FarmioStore;
  onOpenDate: (date: string) => void;
  onImportBackup: (imported: FarmioStore) => void;
  onMarkBackupDone: () => void;
}

export function BackupAndApkView({
  shops,
  store,
  onOpenDate,
  onImportBackup,
  onMarkBackupDone,
}: BackupAndApkViewProps) {
  const [importNotice, setImportNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [ocrConfigured, setOcrConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setOcrConfigured(Boolean(d?.ocrConfigured)))
      .catch(() => setOcrConfigured(null));
  }, []);

  const storageKb = Math.round(getFarmioStorageBytes() / 1024);

  const historyDays = Object.values(store.days)
    .filter(
      (d) =>
        d &&
        typeof d === 'object' &&
        ((Array.isArray(d.lines) && d.lines.length > 0) ||
          (Array.isArray(d.photos) && d.photos.length > 0))
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  const handleDownload = () => {
    downloadFarmioBackup(store);
    onMarkBackupDone();
  };

  const handleImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        const restored = validateAndNormalizeBackup(parsed);
        onImportBackup(restored);
        const dayCount = Object.keys(restored.days).length;
        setImportNotice({
          ok: true,
          text: `Backup restored (${dayCount} day${dayCount === 1 ? '' : 's'}, ${restored.vegetables.length} items).`,
        });
      } catch (err) {
        setImportNotice({
          ok: false,
          text: err instanceof Error ? err.message : 'Failed to import backup.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#4B5E50]">Local storage, history & Android setup</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#142319]">
          Backup & APK guide
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Local Backup */}
        <section className="rounded-2xl border border-[#D7E3D9] bg-white p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#142319]">
              Local device backup
            </h2>
            <p className="mt-1 text-sm text-[#4B5E50]">
              All orders, photos, and vegetables save automatically in local storage ({storageKb} KB used). Export a JSON backup anytime to copy to Drive or WhatsApp manually.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#1B6B3A] px-4 text-sm font-semibold text-white hover:bg-[#14532D]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export backup</span>
            </button>
            <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#BCCDBD] bg-[#F4F8F4] px-4 text-sm font-semibold text-[#142319] hover:bg-[#EAF2EC]">
              <Upload className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
              <span>Restore backup</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImport}
                className="sr-only"
              />
            </label>
          </div>
          {importNotice && (
            <p className={`text-xs font-medium ${importNotice.ok ? 'text-[#1B6B3A]' : 'text-[#B4322B]'}`}>
              {importNotice.text}
            </p>
          )}
        </section>

        {/* External API configuration transparency */}
        <section className="rounded-2xl border border-[#D7E3D9] bg-white p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#142319]">
            External service configuration
          </h2>
          <div className="space-y-2.5 text-sm">
            <div className="flex items-start justify-between gap-3 border-b border-[#EAF2EC] pb-2.5">
              <div>
                <p className="font-medium text-[#142319]">Malayalam & English OCR</p>
                <p className="text-xs text-[#4B5E50]">
                  Server-side <code>/api/ocr</code> using Gemini API key from environment (<code>GEMINI_API_KEY</code>).
                </p>
              </div>
              <span className="text-xs font-semibold whitespace-nowrap text-[#1B6B3A]">
                {ocrConfigured === null
                  ? 'Local preview'
                  : ocrConfigured
                    ? 'Configured'
                    : 'Key needed'}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-[#142319]">Google Drive cloud backup</p>
                <p className="text-xs text-[#4B5E50]">
                  Not enabled in this build. Use <strong>Export backup</strong> above to save JSON or <strong>.xlsx</strong> files to Google Drive manually from your Android phone.
                </p>
              </div>
              <span className="text-xs font-semibold whitespace-nowrap text-[#4B5E50]">
                Off
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Saved Days History */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-[#142319]">
          Saved daily logs ({historyDays.length})
        </h2>
        <div className="rounded-2xl border border-[#D7E3D9] bg-white divide-y divide-[#EAF2EC] overflow-hidden">
          {historyDays.map((day) => {
            const m = buildConsolidatedMatrix(day, shops);
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onOpenDate(day.date)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#F4F8F4] transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-[#142319] truncate">
                    {formatHistoryDate(day.date)}
                  </p>
                  <p className="text-xs text-[#4B5E50] tabular-nums">
                    {m.activeShops}/{shops.length} shops · {m.totalLines} lines · {day.photos.length} photos
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-[#6E8273] shrink-0" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>

      {/* Android APK Build Instructions */}
      <section className="rounded-2xl border border-[#D7E3D9] bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-[#1B6B3A]" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#142319]">
            Android APK build steps (Capacitor)
          </h2>
        </div>
        <ol className="list-decimal pl-5 space-y-1.5 text-sm text-[#4B5E50]">
          <li>Install Capacitor inside the project folder and build the web assets to <code>dist/</code>:</li>
        </ol>
        <pre className="overflow-x-auto rounded-xl border border-[#D7E3D9] bg-[#F4F8F4] p-3.5 font-mono text-xs text-[#142319]">
{`npm install @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap init "FARMIO ORDER" com.farmio.order --web-dir dist
npx cap add android
npx cap sync android`}
        </pre>
        <p className="text-xs text-[#4B5E50]">
          Keep your <code>AndroidManifest.xml</code> permissions (<code>INTERNET</code>, <code>CAMERA</code>, <code>READ_MEDIA_IMAGES</code>, <code>READ_EXTERNAL_STORAGE</code> maxSdkVersion 32) and your <code>MainActivity.java</code> <code>onShowFileChooser</code> handler so Camera, Gallery, and WhatsApp image selection work inside the WebView. For live OCR inside the standalone APK, point the OCR request URL to your deployed HTTPS server running <code>server.ts</code> with <code>GEMINI_API_KEY</code> configured.
        </p>
        <pre className="overflow-x-auto rounded-xl border border-[#D7E3D9] bg-[#F4F8F4] p-3.5 font-mono text-xs text-[#142319]">
{`cd android && ./gradlew assembleDebug
# Output APK: android/app/build/outputs/apk/debug/app-debug.apk`}
        </pre>
      </section>
    </div>
  );
}
