export interface ExtractedItem {
  itemNumber: string;
  total: string;
}

export interface ExtractionResult {
  items: ExtractedItem[];
  grandTotal: string;
  note: string;
}

export interface ScanRecord {
  id: string;
  createdAt: number;
  thumbnailDataUrl: string;
  fileType?: "image" | "pdf";
  fileName?: string;
  result: ExtractionResult;
}
