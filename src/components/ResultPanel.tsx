import { useState } from "react";
import { AlertCircle, Check, Copy, FileCode, FileSpreadsheet, RotateCcw } from "lucide-react";
import type { ExtractionResult } from "../types";
import { buildTwoRowMatrix, downloadHorizontalExcel, downloadHtmlReport } from "../utils/excel";

interface ResultPanelProps {
  result: ExtractionResult | null;
  isLoading: boolean;
  error: string | null;
  hasFile: boolean;
  onRetry: () => void;
}

export function ResultPanel({
  result,
  isLoading,
  error,
  hasFile,
  onRetry,
}: ResultPanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadedExcel, setDownloadedExcel] = useState(false);
  const [downloadedHtml, setDownloadedHtml] = useState(false);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    }
  };

  const handleCopyAll = () => {
    if (!result || result.items.length === 0) return;
    const lines = result.items.map(
      (item) => `البند: ${item.itemNumber} | الإجمالي: ${item.total}`
    );
    if (result.grandTotal) {
      lines.push(`الإجمالي الكلي: ${result.grandTotal}`);
    }
    void handleCopy(lines.join("\n"), "all");
  };

  const handleDownloadExcel = () => {
    if (!result || result.items.length === 0) return;
    downloadHorizontalExcel(result.items, result.grandTotal, "items-sheet");
    setDownloadedExcel(true);
    window.setTimeout(() => setDownloadedExcel(false), 2200);
  };

  const handleDownloadHtml = () => {
    if (!result || result.items.length === 0) return;
    downloadHtmlReport(result.items, result.grandTotal, "items-report");
    setDownloadedHtml(true);
    window.setTimeout(() => setDownloadedHtml(false), 2200);
  };

  if (isLoading) {
    return (
      <section
        aria-live="polite"
        className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 flex flex-col justify-between min-h-[260px]"
      >
        <div>
          <h2 className="text-lg font-bold text-slate-900">جاري قراءة المستند...</h2>
          <p className="text-sm text-slate-500 mt-1">
            يتم استخراج اسم/رقم البند والإجمالي فقط من الملف.
          </p>
        </div>

        <div className="my-8 space-y-4">
          <div className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-16 rounded-xl bg-slate-100 animate-pulse" />
        </div>

        <p className="text-xs text-slate-400">يستغرق التحليل عادةً ثوانٍ معدودة</p>
      </section>
    );
  }

  if (error) {
    return (
      <section
        role="alert"
        className="bg-white rounded-2xl border border-red-200 p-5 sm:p-6 flex flex-col justify-between min-h-[240px]"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-slate-900">تعذر استخراج البيانات</h2>
            <p className="text-sm text-red-700 mt-1 leading-relaxed">{error}</p>
          </div>
        </div>

        {hasFile && (
          <div className="mt-6">
            <button
              type="button"
              onClick={onRetry}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-slate-800 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>إعادة القراءة</span>
            </button>
          </div>
        )}
      </section>
    );
  }

  if (!result) {
    return (
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 flex flex-col justify-center min-h-[260px]">
        <h2 className="text-lg font-bold text-slate-900 text-balance">
          النتيجة المستخرجة
        </h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed max-w-md">
          بمجرد التقاط صورة الفاتورة أو المقايسة أو رفع صورة أو ملف PDF، سيظهر هنا فقط الحقلان المطلوبان مع إمكانية تنزيل شيت Excel (اسم البند فوق وتحته الإجمالي في صف واحد):
        </p>

        <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 gap-6">
          <div>
            <p className="text-xs font-medium text-slate-500">في الصف العلوي</p>
            <p className="text-base font-bold text-slate-900 mt-1">اسم / رقم البند</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">تحته في صف واحد</p>
            <p className="text-base font-bold text-slate-900 mt-1">الإجمالي</p>
          </div>
        </div>
      </section>
    );
  }

  const items = result.items;
  const isSingleItem = items.length === 1;
  const { namesRow, totalsRow } = buildTwoRowMatrix(items, result.grandTotal);

  return (
    <section
      aria-live="polite"
      className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">البيانات المستخرجة</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {items.length === 0
                ? "لم يتم العثور على بنود واضحة"
                : items.length === 1
                  ? "بند واحد · اسم/رقم البند والإجمالي"
                  : `${items.length} بنود · اسم/رقم البند والإجمالي`}
            </p>
          </div>

          {items.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyAll}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                {copiedKey === "all" ? (
                  <>
                    <Check className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    <span className="text-teal-700">تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>نسخ الكل</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadExcel}
                aria-label="تنزيل شيت Excel"
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-teal-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                <span>تنزيل Excel</span>
              </button>
            </div>
          )}
        </div>

        {items.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              لم يتم رصد رقم بند أو إجمالي واضح في هذا المستند.
            </p>
            {result.note && (
              <p className="text-xs text-slate-500 mt-2 max-w-sm mx-auto leading-relaxed">
                {result.note}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {isSingleItem ? (
              <div className="pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-50 p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">اسم / رقم البند</p>
                    <p
                      dir="auto"
                      className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 break-words"
                    >
                      {items[0].itemNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(items[0].itemNumber, "single-item")}
                    aria-label="نسخ اسم البند"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-50 active:scale-95 transition-all shrink-0"
                  >
                    {copiedKey === "single-item" ? (
                      <Check className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="rounded-xl bg-teal-50/70 p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-teal-800">الإجمالي</p>
                    <p
                      dir="auto"
                      className="text-2xl font-bold font-mono tabular-nums text-teal-950 mt-1 break-words"
                    >
                      {items[0].total}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(items[0].total, "single-total")}
                    aria-label="نسخ الإجمالي"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-teal-200 text-teal-800 flex items-center justify-center hover:bg-teal-50 active:scale-95 transition-all shrink-0"
                  >
                    {copiedKey === "single-total" ? (
                      <Check className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-3 pl-3 font-medium">اسم / رقم البند</th>
                      <th className="py-3 px-3 font-medium">الإجمالي</th>
                      <th className="py-3 pr-2 text-left font-medium w-12">نسخ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item, idx) => {
                      const rowKey = `row-${idx}`;
                      return (
                        <tr key={rowKey} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3 pl-3">
                            <button
                              type="button"
                              onClick={() => void handleCopy(item.itemNumber, `${rowKey}-num`)}
                              title="اضغط لنسخ اسم البند"
                              className="min-h-[44px] text-right font-semibold text-sm sm:text-base text-slate-900 hover:text-teal-700 transition-colors inline-flex items-center gap-1.5"
                            >
                              <span dir="auto" className="break-words">{item.itemNumber}</span>
                              {copiedKey === `${rowKey}-num` && (
                                <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                              )}
                            </button>
                          </td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              onClick={() => void handleCopy(item.total, `${rowKey}-tot`)}
                              title="اضغط لنسخ الإجمالي"
                              className="min-h-[44px] text-right font-mono tabular-nums font-bold text-sm sm:text-base text-teal-900 hover:text-teal-700 transition-colors inline-flex items-center gap-1.5"
                            >
                              <span dir="auto">{item.total}</span>
                              {copiedKey === `${rowKey}-tot` && (
                                <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                              )}
                            </button>
                          </td>
                          <td className="py-2 pr-2 text-left">
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(`${item.itemNumber}\t${item.total}`, rowKey)
                              }
                              aria-label={`نسخ البند ${item.itemNumber}`}
                              className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center justify-center transition-colors"
                            >
                              {copiedKey === rowKey ? (
                                <Check className="w-4 h-4 text-teal-700" aria-hidden="true" />
                              ) : (
                                <Copy className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Excel Horizontal Sheet Preview: Name on Top, Total Underneath */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700">
                  شكل شيت الإكسل عند التنزيل (اسم البند فوق وتحته الإجمالي في صف واحد)
                </p>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-max min-w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {namesRow.map((name, idx) => (
                        <th
                          key={`xl-head-${idx}`}
                          dir="auto"
                          className="py-2 px-3 border-l border-slate-200 last:border-l-0 text-xs font-bold text-slate-900 whitespace-nowrap"
                        >
                          {name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-teal-50/40">
                      {totalsRow.map((total, idx) => (
                        <td
                          key={`xl-tot-${idx}`}
                          dir="auto"
                          className="py-2 px-3 border-l border-slate-200 last:border-l-0 text-xs sm:text-sm font-mono tabular-nums font-bold text-teal-950 whitespace-nowrap"
                        >
                          {total}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  className="w-full h-12 rounded-xl bg-teal-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-teal-800 active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  {downloadedExcel ? (
                    <>
                      <Check className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span>تم تحميل شيت الإكسل (.xlsx)</span>
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span>تحميل شيت الإكسل (.xlsx)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="w-full h-12 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-50 active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  {downloadedHtml ? (
                    <>
                      <Check className="w-5 h-5 text-teal-700 shrink-0" aria-hidden="true" />
                      <span className="text-teal-700">تم حفظ صفحة HTML</span>
                    </>
                  ) : (
                    <>
                      <FileCode className="w-5 h-5 text-teal-700 shrink-0" aria-hidden="true" />
                      <span>حفظ كصفحة HTML</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {result.grandTotal && items.length > 1 && (
          <div className="mt-4 pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">الإجمالي الكلي للمستند</p>
              <p
                dir="auto"
                className="text-xl font-bold font-mono tabular-nums text-teal-900 mt-0.5"
              >
                {result.grandTotal}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(result.grandTotal, "grand-total")}
              aria-label="نسخ الإجمالي الكلي"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-teal-200 bg-teal-50/70 text-teal-900 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-teal-100/70 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedKey === "grand-total" ? (
                <>
                  <Check className="w-4 h-4 text-teal-700" aria-hidden="true" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>نسخ الإجمالي</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {result.note && items.length > 0 && (
        <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
          {result.note}
        </p>
      )}
    </section>
  );
}
