import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { ChevronLeft, ChevronRight, FileText, Maximize2, X } from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfPreviewProps {
  pdfBytes: Uint8Array;
  fileName: string;
}

export function PdfPreview({ pdfBytes, fileName }: PdfPreviewProps) {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null;
    const copy = pdfBytes.slice();
    const task = pdfjsLib.getDocument({ data: copy });

    const load = async () => {
      try {
        setLoadError(null);
        setPageNumber(1);
        loadedDoc = await task.promise;
        if (cancelled) {
          void loadedDoc.cleanup();
          return;
        }
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
      } catch {
        if (!cancelled) {
          setLoadError("تعذر عرض معاينة ملف PDF في المتصفح، ولكن سيتم استخراج بياناته.");
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
      void task.destroy();
    };
  }, [pdfBytes]);

  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPageToCanvas = async (
      targetCanvas: HTMLCanvasElement | null,
      targetWidth: number
    ) => {
      if (!targetCanvas) return;
      const page = await pdfDoc.getPage(pageNumber);
      if (cancelled) return;

      const baseViewport = page.getViewport({ scale: 1 });
      const scale = targetWidth / baseViewport.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: scale * dpr });

      targetCanvas.width = Math.floor(viewport.width);
      targetCanvas.height = Math.floor(viewport.height);
      targetCanvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      targetCanvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

      const ctx = targetCanvas.getContext("2d");
      if (!ctx) return;

      renderTask = page.render({ canvasContext: ctx, viewport, canvas: targetCanvas });
      await renderTask.promise;
    };

    const run = async () => {
      try {
        if (canvasRef.current) {
          const containerWidth = canvasRef.current.parentElement?.clientWidth || 320;
          await renderPageToCanvas(canvasRef.current, Math.max(containerWidth - 16, 260));
        }
        if (isFullscreen && fullscreenCanvasRef.current) {
          const fullWidth = Math.min(window.innerWidth - 48, 860);
          await renderPageToCanvas(fullscreenCanvasRef.current, fullWidth);
        }
      } catch {
        // Ignore cancelled render errors during rapid page flips
      }
    };

    void run();

    return () => {
      cancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [pdfDoc, pageNumber, isFullscreen]);

  if (loadError) {
    return (
      <div className="rounded-xl bg-slate-100 border border-slate-200 p-5 text-center space-y-2">
        <FileText className="w-8 h-8 text-teal-700 mx-auto" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-900 truncate" dir="auto">
          {fileName}
        </p>
        <p className="text-xs text-slate-500">{loadError}</p>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-2.5">
        <div className="relative rounded-xl overflow-auto bg-slate-100 border border-slate-200/80 max-h-[300px] sm:max-h-[360px] p-2 flex justify-center items-start">
          <canvas ref={canvasRef} className="rounded-lg shadow-xs bg-white max-w-full h-auto" />
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            aria-label="تكبير معاينة PDF"
            className="sticky top-2 left-2 min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/75 text-white flex items-center justify-center hover:bg-slate-900 transition-colors shrink-0"
          >
            <Maximize2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 px-1 text-xs text-slate-600">
          <span className="font-medium truncate max-w-[160px]" dir="auto">
            {fileName}
          </span>

          {numPages > 1 && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                aria-label="الصفحة السابقة"
                className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 bg-white text-slate-700 flex items-center justify-center disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="px-2 tabular-nums font-medium whitespace-nowrap">
                {pageNumber} / {numPages}
              </span>
              <button
                type="button"
                disabled={pageNumber >= numPages}
                onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                aria-label="الصفحة التالية"
                className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 bg-white text-slate-700 flex items-center justify-center disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {isFullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="استعراض PDF بالحجم الكامل"
          onClick={() => setIsFullscreen(false)}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm p-4 flex flex-col items-center justify-center gap-3"
        >
          <div className="w-full max-w-4xl flex items-center justify-between text-white">
            <div className="flex items-center gap-2">
              {numPages > 1 && (
                <>
                  <button
                    type="button"
                    disabled={pageNumber <= 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPageNumber((p) => Math.max(1, p - 1));
                    }}
                    aria-label="الصفحة السابقة"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 flex items-center justify-center disabled:opacity-40 hover:bg-white/25"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <span className="text-sm tabular-nums px-2">
                    صفحة {pageNumber} من {numPages}
                  </span>
                  <button
                    type="button"
                    disabled={pageNumber >= numPages}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPageNumber((p) => Math.min(numPages, p + 1));
                    }}
                    aria-label="الصفحة التالية"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 flex items-center justify-center disabled:opacity-40 hover:bg-white/25"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              aria-label="إغلاق"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="overflow-auto max-h-[82dvh] max-w-full rounded-xl bg-white p-2"
          >
            <canvas ref={fullscreenCanvasRef} className="block max-w-full h-auto" />
          </div>
        </div>
      )}
    </>
  );
}
