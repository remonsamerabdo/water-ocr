import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface CompressedImage {
  base64: string;
  mimeType: string;
  previewDataUrl: string;
  thumbnailDataUrl: string;
}

export interface PreparedPdf {
  base64: string;
  mimeType: "application/pdf";
  bytes: Uint8Array;
  fileName: string;
  thumbnailDataUrl: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("تعذر قراءة الملف."));
      }
    };
    reader.onerror = () => reject(new Error("فشل تحميل الملف."));
    reader.readAsDataURL(file);
  });
}

function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error("تعذر قراءة ملف PDF."));
      }
    };
    reader.onerror = () => reject(new Error("فشل تحميل ملف PDF."));
    reader.readAsArrayBuffer(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("تنسيق الصورة غير مدعوم في المتصفح."));
    img.src = src;
  });
}

function drawResizedCanvas(img: HTMLImageElement, maxDimension: number, quality: number): string {
  const { naturalWidth, naturalHeight } = img;
  let targetWidth = naturalWidth;
  let targetHeight = naturalHeight;

  if (naturalWidth > maxDimension || naturalHeight > maxDimension) {
    if (naturalWidth >= naturalHeight) {
      targetWidth = maxDimension;
      targetHeight = Math.round((naturalHeight / naturalWidth) * maxDimension);
    } else {
      targetHeight = maxDimension;
      targetWidth = Math.round((naturalWidth / naturalHeight) * maxDimension);
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("تعذر معالجة الصورة.");
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  return canvas.toDataURL("image/jpeg", quality);
}

export async function prepareImageForUpload(file: File): Promise<CompressedImage> {
  const rawDataUrl = await readFileAsDataUrl(file);

  try {
    const img = await loadImage(rawDataUrl);
    const previewDataUrl = drawResizedCanvas(img, 1600, 0.86);
    const thumbnailDataUrl = drawResizedCanvas(img, 240, 0.72);
    const base64 = previewDataUrl.replace(/^data:image\/jpeg;base64,/, "");

    return {
      base64,
      mimeType: "image/jpeg",
      previewDataUrl,
      thumbnailDataUrl,
    };
  } catch {
    const match = rawDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.*)$/);
    if (!match) {
      throw new Error("يرجى اختيار ملف صورة صالح.");
    }
    return {
      base64: match[2],
      mimeType: match[1],
      previewDataUrl: rawDataUrl,
      thumbnailDataUrl: "",
    };
  }
}

async function renderPdfFirstPageThumbnail(bytes: Uint8Array): Promise<string> {
  const task = pdfjsLib.getDocument({ data: bytes.slice() });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = 220 / baseViewport.width;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return "";
    }
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    return canvas.toDataURL("image/jpeg", 0.72);
  } catch {
    return "";
  } finally {
    void task.destroy();
  }
}

export async function preparePdfForUpload(file: File): Promise<PreparedPdf> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("حجم ملف PDF كبير جداً. الحد الأقصى 15 ميجابايت.");
  }

  const [dataUrl, buffer] = await Promise.all([
    readFileAsDataUrl(file),
    readFileAsArrayBuffer(file),
  ]);

  const base64 = dataUrl.replace(/^data:application\/pdf;base64,/, "");
  const bytes = new Uint8Array(buffer);
  const thumbnailDataUrl = await renderPdfFirstPageThumbnail(bytes);

  return {
    base64,
    mimeType: "application/pdf",
    bytes,
    fileName: file.name || "document.pdf",
    thumbnailDataUrl,
  };
}

export function formatArabicTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      hour: "2-digit",
      minute: "2-digit",
      day: "numeric",
      month: "short",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}
