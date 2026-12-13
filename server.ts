import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import { createServer as createViteServer } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

interface ExtractedItem {
  itemNumber: string;
  total: string;
}

interface ExtractionPayload {
  items: ExtractedItem[];
  grandTotal: string;
  note: string;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

async function extractWithRetry(base64Data: string, mimeType: string): Promise<ExtractionPayload> {
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: "اقرأ المستند المرفق (صورة أو PDF) واستخرج منه فقط: رقم البند والإجمالي.",
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            "أنت خبير قراءة واستخراج البيانات من صور وملفات PDF الخاصة بالفواتير والمقايسات والمستندات والإيصالات باللغتين العربية والإنجليزية.\n" +
            "مهمتك الوحيدة هي قراءة المستند (بكل صفحاته إن كان PDF) واستخراج فقط:\n" +
            "1. اسم أو رقم البند (أول عمود على اليمين في الجدول سواء كان اسماً أو رقماً، أو رقم/اسم البند أو الصنف في المستند)\n" +
            "2. الإجمالي (Total / الإجمالي / المبلغ الإجمالي / الصافي)\n\n" +
            "قواعد صارمة:\n" +
            "- إذا كان المستند يحتوي على جدول، استخرج قيمة أول عمود على اليمين كـ itemNumber حتى لو كانت اسماً نصياً.\n" +
            "- لا تستخرج أي تفاصيل أخرى (لا كمية، لا سعر وحدة، لا ضريبة منفصلة، لا تاريخ، لا اسم عميل).\n" +
            "- إذا احتوى المستند على أكثر من بند، استخرج كل بند في عنصر منفصل داخل مصفوفة items.\n" +
            "- إذا لم يوجد رقم بند واضح في المستند، ضع القيمة 'غير موجود' في itemNumber.\n" +
            "- إذا لم يوجد إجمالي واضح في المستند، ضع القيمة 'غير موجود' في total.\n" +
            "- حوّل الأرقام الهندية/العربية الشرقية (٠١٢٣٤٥٦٧٨٩) إلى أرقام قياسية (0123456789) لتسهيل النسخ، مع الإبقاء على الفواصل والعملة إن وُجدت.\n" +
            "- إذا وُجد أكثر من بند ومعهم إجمالي عام نهائي منفصل في أسفل المستند، ضع الإجمالي العام في grandTotal، وإلا اتركه سلسلة فارغة.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                description: "قائمة البنود المستخرجة؛ كل بند يحتوي على رقم البند والإجمالي فقط.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemNumber: {
                      type: Type.STRING,
                      description: "رقم البند أو الكود كما هو في المستند، أو 'غير موجود'.",
                    },
                    total: {
                      type: Type.STRING,
                      description: "الإجمالي الخاص بالبند أو المستند، أو 'غير موجود'.",
                    },
                  },
                  required: ["itemNumber", "total"],
                },
              },
              grandTotal: {
                type: Type.STRING,
                description: "الإجمالي الكلي النهائي للمستند إذا كان هناك أكثر من بند، وإلا سلسلة فارغة.",
              },
              note: {
                type: Type.STRING,
                description: "ملاحظة موجزة بالعربية فقط إذا كان الملف غير واضح أو ينقصه أحد الحقلين.",
              },
            },
            required: ["items", "grandTotal", "note"],
          },
        },
      });

      const rawText = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawText) as Partial<ExtractionPayload>;

      const items: ExtractedItem[] = Array.isArray(parsed.items)
        ? parsed.items
            .filter((item) => item && (item.itemNumber || item.total))
            .map((item) => ({
              itemNumber: String(item.itemNumber ?? "غير موجود").trim() || "غير موجود",
              total: String(item.total ?? "غير موجود").trim() || "غير موجود",
            }))
        : [];

      return {
        items,
        grandTotal: typeof parsed.grandTotal === "string" ? parsed.grandTotal.trim() : "",
        note: typeof parsed.note === "string" ? parsed.note.trim() : "",
      };
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.post("/api/extract", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "مفتاح Gemini API غير مُعد على الخادم. يرجى التأكد من إضافته في إعدادات البيئة.",
        });
        return;
      }

      const rawInput = req.body?.fileBase64 ?? req.body?.imageBase64;
      const mimeType = req.body?.mimeType;
      if (typeof rawInput !== "string" || rawInput.trim().length === 0) {
        res.status(400).json({ error: "لم يتم إرفاق صورة أو ملف PDF صالح." });
        return;
      }

      const normalizedMime = typeof mimeType === "string" ? mimeType.toLowerCase().trim() : "image/jpeg";
      const safeMime = ALLOWED_MIME_TYPES.has(normalizedMime)
        ? normalizedMime === "image/jpg"
          ? "image/jpeg"
          : normalizedMime
        : "image/jpeg";

      const cleanBase64 = rawInput.replace(/^data:[a-zA-Z0-9/+.-]+;base64,/, "");
      if (cleanBase64.length > 22 * 1024 * 1024) {
        res.status(413).json({ error: "حجم الملف كبير جداً. يرجى اختيار ملف أصغر (أقل من 15 ميجابايت)." });
        return;
      }

      const result = await extractWithRetry(cleanBase64, safeMime);
      res.json(result);
    } catch (error: unknown) {
      console.error("Extraction error:", error);
      const message = error instanceof Error ? error.message : String(error);
      const status =
        message.includes("429") || message.includes("RESOURCE_EXHAUSTED")
          ? 429
          : message.includes("403") || message.includes("API_KEY")
            ? 403
            : 500;

      const userMessage =
        status === 429
          ? "تم تجاوز الحد المسموح مؤقتاً. يرجى المحاولة بعد قليل."
          : status === 403
            ? "تعذر التحقق من صلاحية مفتاح الخدمة. يرجى مراجعة الإعدادات."
            : "تعذر قراءة الملف حالياً. تأكد من وضوح المستند وحاول مرة أخرى.";

      res.status(status).json({ error: userMessage });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build files not found.");
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
