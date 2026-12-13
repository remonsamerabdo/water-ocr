import { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50/80 text-teal-900 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-teal-100/80 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
      >
        {isInstallable ? (
          <Download className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
        ) : (
          <Smartphone className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
        )}
        <span>تثبيت التطبيق</span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تثبيت التطبيق على الموبايل"
          onClick={() => setShowGuideModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                تثبيت التطبيق على الموبايل
              </h3>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="إغلاق"
                className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-700 leading-relaxed list-decimal list-inside">
                <li>افتح التطبيق في متصفح <strong>Safari</strong>.</li>
                <li>اضغط على أيقونة <strong>المشاركة (Share)</strong> في أسفل الشاشة.</li>
                <li>اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
                <p>
                  يمكنك تثبيت التطبيق على هاتفك الأندرويد مباشرة بدون متجر عبر متصفح Chrome:
                </p>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>افتح رابط التطبيق في متصفح <strong>Chrome</strong> على الموبايل (خارج المعاينة).</li>
                  <li>اضغط على قائمة المتصفح (<strong>⋮</strong>) في الأعلى.</li>
                  <li>اختر <strong>تثبيت التطبيق (Install app)</strong> أو <strong>إضافة إلى الشاشة الرئيسية</strong>.</li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}
