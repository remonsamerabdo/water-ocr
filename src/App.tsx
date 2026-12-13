import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, FileUp, History, Maximize2, RotateCcw, ScanText, X } from "lucide-react";
import { ResultPanel } from "./components/ResultPanel";
import { HistoryPanel } from "./components/HistoryPanel";
import { PdfPreview } from "./components/PdfPreview";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { OfflineIndicator } from "./components/OfflineIndicator";
import type { ExtractionResult, ScanRecord } from "./types";
import { prepareImageForUpload, preparePdfForUpload } from "./utils/image";

const STORAGE_KEY = "invoice_item_total_scans_v1";
const MAX_HISTORY_ITEMS = 25;

type ActiveTab = "scanner" | "history";

function loadHistory(): ScanRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(records: ScanRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Ignore storage quota overflow gracefully
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("scanner");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{ bytes: Uint8Array; fileName: string } | null>(null);
  const [lastUploadPayload, setLastUploadPayload] = useState<{
    base64: string;
    mimeType: string;
    thumbnailDataUrl: string;
    fileType: "image" | "pdf";
    fileName?: string;
  } | null>(null);
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [history, setHistory] = useState<ScanRecord[]>(() => loadHistory());

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const runExtraction = useCallback(
    async (
      base64: string,
      mimeType: string,
      thumbnailDataUrl: string,
      fileType: "image" | "pdf",
      fileName?: string
    ) => {
      setIsLoading(true);
      setError(null);
      setResult(null);

      try {
        const response = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileBase64: base64, mimeType }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || "تعذر تحليل الملف.");
        }

        const extracted: ExtractionResult = {
          items: Array.isArray(data.items) ? data.items : [],
          grandTotal: typeof data.grandTotal === "string" ? data.grandTotal : "",
          note: typeof data.note === "string" ? data.note : "",
        };

        setResult(extracted);

        const newRecord: ScanRecord = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: Date.now(),
          thumbnailDataUrl,
          fileType,
          fileName,
          result: extracted,
        };

        setHistory((prev) => {
          const updated = [newRecord, ...prev].slice(0, MAX_HISTORY_ITEMS);
          saveHistory(updated);
          return updated;
        });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "حدث خطأ غير متوقع أثناء قراءة الملف.";
        setError(message);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const handleFile = useCallback(
    async (file: File) => {
      const isPdf =
        file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      const isImage =
        file.type.startsWith("image/") ||
        /\.(heic|heif|jpg|jpeg|png|webp)$/i.test(file.name);

      if (!isPdf && !isImage) {
        setError("يرجى اختيار صورة (JPG, PNG, WebP) أو ملف PDF.");
        return;
      }

      setActiveTab("scanner");
      setError(null);
      setResult(null);

      try {
        if (isPdf) {
          setPreviewUrl(null);
          const prepared = await preparePdfForUpload(file);
          setPdfPreview({ bytes: prepared.bytes, fileName: prepared.fileName });
          setLastUploadPayload({
            base64: prepared.base64,
            mimeType: prepared.mimeType,
            thumbnailDataUrl: prepared.thumbnailDataUrl,
            fileType: "pdf",
            fileName: prepared.fileName,
          });
          await runExtraction(
            prepared.base64,
            prepared.mimeType,
            prepared.thumbnailDataUrl,
            "pdf",
            prepared.fileName
          );
        } else {
          setPdfPreview(null);
          const prepared = await prepareImageForUpload(file);
          setPreviewUrl(prepared.previewDataUrl);
          setLastUploadPayload({
            base64: prepared.base64,
            mimeType: prepared.mimeType,
            thumbnailDataUrl: prepared.thumbnailDataUrl,
            fileType: "image",
            fileName: file.name,
          });
          await runExtraction(
            prepared.base64,
            prepared.mimeType,
            prepared.thumbnailDataUrl,
            "image",
            file.name
          );
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "تعذر قراءة الملف.";
        setError(message);
      }
    },
    [runExtraction]
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    e.target.value = "";
  };

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/") || item.type === "application/pdf") {
          const file = item.getAsFile();
          if (file) {
            void handleFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [handleFile]);

  const handleRetry = () => {
    if (!lastUploadPayload) return;
    void runExtraction(
      lastUploadPayload.base64,
      lastUploadPayload.mimeType,
      lastUploadPayload.thumbnailDataUrl,
      lastUploadPayload.fileType,
      lastUploadPayload.fileName
    );
  };

  const handleReset = () => {
    setPreviewUrl(null);
    setPdfPreview(null);
    setLastUploadPayload(null);
    setResult(null);
    setError(null);
    setIsLoading(false);
  };

  const handleSelectRecord = (record: ScanRecord) => {
    setPdfPreview(null);
    setPreviewUrl(record.thumbnailDataUrl || null);
    setLastUploadPayload(null);
    setResult(record.result);
    setError(null);
    setIsLoading(false);
    setActiveTab("scanner");
  };

  const handleDeleteRecord = (id: string) => {
    setHistory((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveHistory(updated);
      return updated;
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  const hasPreview = Boolean(previewUrl || pdfPreview);

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col">
      {/* Hidden native inputs for camera & files (images + PDF) */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileInputChange}
        className="sr-only"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf,.pdf"
        onChange={handleFileInputChange}
        className="sr-only"
      />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-12 lg:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("scanner");
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            قارئ البنود
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveTab("scanner")}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "scanner"
                  ? "border-teal-700 text-slate-900 font-semibold"
                  : "border-transparent hover:text-slate-900"
              }`}
            >
              الماسح
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                activeTab === "history"
                  ? "border-teal-700 text-slate-900 font-semibold"
                  : "border-transparent hover:text-slate-900"
              }`}
            >
              السجل ({history.length})
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[38px] lg:min-h-[40px] px-3.5 py-1.5 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-medium hover:bg-teal-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              رفع صورة أو PDF
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-24 lg:pb-10">
        {activeTab === "history" ? (
          <div className="max-w-3xl mx-auto">
            <HistoryPanel
              records={history}
              onSelectRecord={handleSelectRecord}
              onDeleteRecord={handleDeleteRecord}
              onClearAll={handleClearHistory}
            />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 text-balance">
                  استخراج رقم البند والإجمالي من الصور وملفات PDF
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  صوّر المستند أو ارفع صورة أو ملف PDF لاستعراضه واستخراج رقم البند والمبلغ الإجمالي فقط.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <PWAInstallButton />
                {(hasPreview || result || error) && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="min-h-[40px] px-4 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:bg-slate-50 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>مسح مستند جديد</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Upload & Preview Column */}
              <div className="lg:col-span-5 flex flex-col">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleFile(file);
                  }}
                  className={`flex-1 bg-white rounded-2xl border transition-colors p-4 sm:p-6 flex flex-col justify-between ${
                    isDragging
                      ? "border-teal-600 bg-teal-50/40"
                      : "border-slate-200/90"
                  }`}
                >
                  {hasPreview ? (
                    <div className="flex-1 flex flex-col justify-between">
                      {pdfPreview ? (
                        <PdfPreview
                          pdfBytes={pdfPreview.bytes}
                          fileName={pdfPreview.fileName}
                        />
                      ) : previewUrl ? (
                        <div className="relative rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 max-h-[260px] sm:max-h-[340px] flex items-center justify-center">
                          <img
                            src={previewUrl}
                            alt="معاينة الصورة المرفوعة"
                            referrerPolicy="no-referrer"
                            className="w-full h-full max-h-[260px] sm:max-h-[340px] object-contain"
                          />
                          <button
                            type="button"
                            onClick={() => setIsLightboxOpen(true)}
                            aria-label="تكبير الصورة"
                            className="absolute bottom-2.5 left-2.5 min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/75 text-white flex items-center justify-center hover:bg-slate-900 transition-colors"
                          >
                            <Maximize2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : null}

                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => cameraInputRef.current?.click()}
                          disabled={isLoading}
                          className="min-h-[48px] px-3 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-teal-800 disabled:opacity-60 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                        >
                          <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>تصوير بالكاميرا</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isLoading}
                          className="min-h-[48px] px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-slate-50 disabled:opacity-60 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                        >
                          <FileUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>تغيير الملف</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col justify-between">
                      <div className="py-6 sm:py-8 text-center flex flex-col items-center justify-center">
                        <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                          <Camera className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <h2 className="text-base font-bold text-slate-900">
                          التقط صورة أو ارفع صورة / PDF
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-xs leading-relaxed">
                          يدعم صور الفواتير والإيصالات وجداول الكميات وملفات PDF مع استعراض الصفحات مباشرة.
                        </p>
                      </div>

                      <div className="space-y-3 pt-4 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => cameraInputRef.current?.click()}
                          className="w-full h-12 rounded-xl bg-teal-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-teal-800 active:scale-[0.98] transition-all whitespace-nowrap"
                        >
                          <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
                          <span>التقاط صورة بالكاميرا</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full h-12 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-slate-50 active:scale-[0.98] transition-all whitespace-nowrap"
                        >
                          <FileUp className="w-5 h-5 shrink-0" aria-hidden="true" />
                          <span>اختيار صورة أو ملف PDF</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Result Column */}
              <div className="lg:col-span-7 flex flex-col">
                <ResultPanel
                  result={result}
                  isLoading={isLoading}
                  error={error}
                  hasFile={Boolean(lastUploadPayload)}
                  onRetry={handleRetry}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="التنقل الرئيسي"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-2 h-14">
          <button
            type="button"
            onClick={() => setActiveTab("scanner")}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
              activeTab === "scanner" ? "text-teal-700" : "text-slate-500"
            }`}
          >
            <ScanText className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold">الماسح</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
              activeTab === "history" ? "text-teal-700" : "text-slate-500"
            }`}
          >
            <History className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold tabular-nums">
              السجل ({history.length})
            </span>
          </button>
        </div>
      </nav>

      {/* Fullscreen Image Lightbox */}
      {isLightboxOpen && previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="عرض الصورة بالحجم الكامل"
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm p-4 flex items-center justify-center"
        >
          <button
            type="button"
            onClick={() => setIsLightboxOpen(false)}
            aria-label="إغلاق"
            className="absolute top-4 left-4 min-h-[44px] min-w-[44px] rounded-xl bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <img
            src={previewUrl}
            alt="الصورة بالحجم الكامل"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85dvh] rounded-xl object-contain"
          />
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
