import * as XLSX from "xlsx";
import type { ExtractedItem } from "../types";

function sanitizeCell(value: string): string {
  return value.replace(/[\r\n\t]+/g, " ").trim();
}

export function buildTwoRowMatrix(
  items: ExtractedItem[],
  grandTotal?: string
): { namesRow: string[]; totalsRow: string[] } {
  const namesRow: string[] = [];
  const totalsRow: string[] = [];

  items.forEach((item) => {
    namesRow.push(sanitizeCell(item.itemNumber));
    totalsRow.push(sanitizeCell(item.total));
  });

  if (grandTotal && grandTotal.trim() && items.length > 1) {
    namesRow.push("الإجمالي الكلي");
    totalsRow.push(sanitizeCell(grandTotal));
  }

  return { namesRow, totalsRow };
}

export function downloadHorizontalExcel(
  items: ExtractedItem[],
  grandTotal?: string,
  filePrefix = "items-sheet"
): void {
  if (items.length === 0) return;

  const { namesRow, totalsRow } = buildTwoRowMatrix(items, grandTotal);
  const worksheet = XLSX.utils.aoa_to_sheet([namesRow, totalsRow]);

  worksheet["!cols"] = namesRow.map((name, idx) => {
    const totalLen = totalsRow[idx]?.length ?? 0;
    const maxLen = Math.max(name.length, totalLen, 10);
    return { wch: Math.min(maxLen + 4, 40) };
  });

  worksheet["!views"] = [{ rightToLeft: true }];

  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, worksheet, "البنود والإجمالي");

  const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filePrefix}-${Date.now()}.xlsx`;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 5000);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function downloadHtmlReport(
  items: ExtractedItem[],
  grandTotal?: string,
  filePrefix = "items-report"
): void {
  if (items.length === 0) return;

  const { namesRow, totalsRow } = buildTwoRowMatrix(items, grandTotal);
  const generatedAt = new Intl.DateTimeFormat("ar-EG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  const headerCells = namesRow
    .map((name) => `<th>${escapeHtml(name)}</th>`)
    .join("");
  const totalCells = totalsRow
    .map((total) => `<td class="num">${escapeHtml(total)}</td>`)
    .join("");

  const listRows = items
    .map(
      (item, idx) => `
      <tr>
        <td class="num">${idx + 1}</td>
        <td>${escapeHtml(item.itemNumber)}</td>
        <td class="num total">${escapeHtml(item.total)}</td>
      </tr>`
    )
    .join("");

  const grandTotalBlock =
    grandTotal && grandTotal.trim() && items.length > 1
      ? `<div class="summary"><span>الإجمالي الكلي:</span> <strong class="num">${escapeHtml(grandTotal)}</strong></div>`
      : "";

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>تقرير البنود والإجمالي</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 16px;
      font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      line-height: 1.6;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 24px;
    }
    .header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding-bottom: 16px;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 20px;
    }
    h1 { margin: 0; font-size: 20px; color: #0f172a; }
    .meta { font-size: 13px; color: #64748b; }
    h2 { font-size: 14px; color: #334155; margin: 20px 0 10px; }
    .scroll { overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 12px; }
    table { width: 100%; border-collapse: collapse; text-align: right; }
    th, td { padding: 10px 14px; border-bottom: 1px solid #e2e8f0; border-left: 1px solid #e2e8f0; }
    th:last-child, td:last-child { border-left: none; }
    tr:last-child td { border-bottom: none; }
    th { background: #f8fafc; font-weight: 700; font-size: 13px; color: #0f172a; }
    .horizontal th, .horizontal td { white-space: nowrap; }
    .horizontal td { background: #f0fdfa; font-weight: 700; color: #134e4a; }
    .num { font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: plaintext; }
    .total { font-weight: 700; color: #0f766e; }
    .summary {
      margin-top: 16px;
      padding: 12px 16px;
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-radius: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 15px;
    }
    .print-btn {
      padding: 8px 16px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #ffffff;
      color: #0f172a;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .container { border: none; padding: 0; }
      .print-btn { display: none; }
    }
  </style>
</head>
<body>
  <main class="container">
    <div class="header">
      <div>
        <h1>تقرير البنود والإجمالي</h1>
        <div class="meta">تاريخ الحفظ: ${escapeHtml(generatedAt)} · عدد البنود: ${items.length}</div>
      </div>
      <button class="print-btn" onclick="window.print()">طباعة / حفظ PDF</button>
    </div>

    <h2>جدول أفقي (اسم البند فوق وتحته الإجمالي)</h2>
    <div class="scroll">
      <table class="horizontal">
        <thead><tr>${headerCells}</tr></thead>
        <tbody><tr>${totalCells}</tr></tbody>
      </table>
    </div>

    <h2>تفاصيل البنود</h2>
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th style="width:56px">#</th>
            <th>اسم / رقم البند</th>
            <th>الإجمالي</th>
          </tr>
        </thead>
        <tbody>${listRows}</tbody>
      </table>
    </div>
    ${grandTotalBlock}
  </main>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filePrefix}-${Date.now()}.html`;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 5000);
}
