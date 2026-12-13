import { ChevronLeft, FileCode, FileSpreadsheet, FileText, Trash2 } from "lucide-react";
import type { ScanRecord } from "../types";
import { formatArabicTime } from "../utils/image";
import { downloadHorizontalExcel, downloadHtmlReport } from "../utils/excel";

interface HistoryPanelProps {
  records: ScanRecord[];
  onSelectRecord: (record: ScanRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryPanel({
  records,
  onSelectRecord,
  onDeleteRecord,
  onClearAll,
}: HistoryPanelProps) {
  if (records.length === 0) {
    return (
      <section className="bg-white rounded-2xl border border-slate-200/90 p-6 text-center min-h-[260px] flex flex-col items-center justify-center">
        <h2 className="text-base font-bold text-slate-900">لا توجد عمليات مسح سابقة</h2>
        <p className="text-sm text-slate-500 mt-1.5 max-w-xs leading-relaxed">
          كل صورة أو ملف PDF تقوم بقراءته يُحفظ هنا تلقائياً لسهولة الرجوع لرقم البند والإجمالي لاحقاً.
        </p>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">سجل القراءات السابقة</h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {records.length} {records.length === 1 ? "عملية مسح محفوظة" : "عمليات مسح محفوظة"}
          </p>
        </div>

        <button
          type="button"
          onClick={onClearAll}
          className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
        >
          مسح السجل
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        {records.map((record) => {
          const firstItem = record.result.items[0];
          const count = record.result.items.length;
          const summaryTitle =
            count === 0
              ? "لم يتم رصد بنود"
              : count === 1
                ? `بند: ${firstItem.itemNumber}`
                : `${count} بنود مستخرجة`;
          const summaryTotal =
            record.result.grandTotal ||
            (firstItem ? firstItem.total : "—");

          return (
            <div
              key={record.id}
              className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70 transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectRecord(record)}
                className="flex-1 min-w-0 min-h-[52px] flex items-center gap-3 text-right"
              >
                {record.thumbnailDataUrl ? (
                  <img
                    src={record.thumbnailDataUrl}
                    alt={record.fileName || "صورة المستند"}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                ) : record.fileType === "pdf" ? (
                  <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200/70 text-teal-700 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" aria-hidden="true" />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 shrink-0" />
                )}

                <div className="min-w-0 flex-1">
                  <p dir="auto" className="text-sm font-bold text-slate-900 truncate">
                    {summaryTitle}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span dir="auto" className="font-mono tabular-nums text-teal-800 font-semibold truncate">
                      {summaryTotal}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{formatArabicTime(record.createdAt)}</span>
                  </div>
                </div>

                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>

              {count > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      downloadHorizontalExcel(record.result.items, record.result.grandTotal, "items-sheet")
                    }
                    aria-label="تحميل شيت الإكسل"
                    title="تحميل شيت الإكسل"
                    className="min-h-[44px] min-w-[44px] rounded-xl text-teal-700 hover:bg-teal-50 flex items-center justify-center transition-colors shrink-0"
                  >
                    <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadHtmlReport(record.result.items, record.result.grandTotal, "items-report")
                    }
                    aria-label="حفظ كصفحة HTML"
                    title="حفظ كصفحة HTML"
                    className="min-h-[44px] min-w-[44px] rounded-xl text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors shrink-0"
                  >
                    <FileCode className="w-4 h-4" aria-hidden="true" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => onDeleteRecord(record.id)}
                aria-label="حذف السجل"
                className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
