import * as XLSX from 'xlsx';
import { isValidNonNegativeNumber } from './currency';
import { Product, ProductUnit } from '@/types/stockly';
import Decimal from 'decimal.js';

export type StocklyImportField =
  | 'code'
  | 'name'
  | 'category'
  | 'unit'
  | 'purchasePrice'
  | 'sellingPrice';

export type ColumnMapping = Record<StocklyImportField, string>;

export interface ParsedSpreadsheet {
  headers: string[];
  rows: Record<string, string>[];
}

export interface ValidatedImportRow {
  rowNumber: number;
  code: string;
  name: string;
  category: string;
  unit: ProductUnit | null;
  rawUnit: string;
  purchasePrice: string;
  sellingPrice: string;
  errors: string[];
  warnings: string[];
  isDuplicateInFile: boolean;
  existingProductId: string | null;
  willUpdateExisting: boolean;
  isValid: boolean;
}

export interface ImportValidationResult {
  rows: ValidatedImportRow[];
  validCount: number;
  newCount: number;
  updateCount: number;
  errorCount: number;
}

const UNIT_ALIASES: Record<string, ProductUnit> = {
  pieces: 'pieces',
  piece: 'pieces',
  pcs: 'pieces',
  pc: 'pieces',
  nos: 'pieces',
  no: 'pieces',
  unit: 'pieces',
  units: 'pieces',
  packets: 'packets',
  packet: 'packets',
  pkt: 'packets',
  pkts: 'packets',
  pack: 'packets',
  packs: 'packets',
  boxes: 'boxes',
  box: 'boxes',
  rolls: 'rolls',
  roll: 'rolls',
  metres: 'metres',
  metre: 'metres',
  meters: 'metres',
  meter: 'metres',
  m: 'metres',
  mtr: 'metres',
  mtrs: 'metres',
  coils: 'coils',
  coil: 'coils',
  lengths: 'lengths',
  length: 'lengths',
  len: 'lengths',
  sets: 'sets',
  set: 'sets',
  pairs: 'pairs',
  pair: 'pairs',
  prs: 'pairs',
  kilograms: 'kilograms',
  kilogram: 'kilograms',
  kg: 'kilograms',
  kgs: 'kilograms',
  litres: 'litres',
  litre: 'litres',
  liter: 'litres',
  liters: 'litres',
  l: 'litres',
  ltr: 'litres',
  ltrs: 'litres',
  bottles: 'bottles',
  bottle: 'bottles',
  btl: 'bottles',
  btls: 'bottles',
  bundles: 'bundles',
  bundle: 'bundles',
  bdl: 'bundles',
  bags: 'bags',
  bag: 'bags',
  cartons: 'cartons',
  carton: 'cartons',
  ctn: 'cartons',
  ctns: 'cartons',
  'sq ft': 'sq_ft',
  sqft: 'sq_ft',
  'sq.ft': 'sq_ft',
  sq_ft: 'sq_ft',
  'square foot': 'sq_ft',
  'square feet': 'sq_ft',
};

export function normalizeUnit(raw: string): ProductUnit | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const key = trimmed.toLowerCase();
  if (UNIT_ALIASES[key]) return UNIT_ALIASES[key];
  // Allow custom shop units (letters, spaces, /, -, .) up to 24 chars
  if (/^[a-zA-Z][a-zA-Z0-9\s./-]{0,23}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function parseSpreadsheetBuffer(buffer: ArrayBuffer): ParsedSpreadsheet {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { headers: [], rows: [] };
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  if (rawRows.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = Object.keys(rawRows[0]);
  const rows = rawRows.map((row) => {
    const clean: Record<string, string> = {};
    for (const h of headers) {
      clean[h] = row[h] !== undefined && row[h] !== null ? String(row[h]).trim() : '';
    }
    return clean;
  });

  return { headers, rows };
}

export function autoDetectColumnMapping(headers: string[]): ColumnMapping {
  const findMatch = (candidates: string[]) => {
    for (const h of headers) {
      const lower = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (candidates.some((c) => lower.includes(c))) {
        return h;
      }
    }
    return '';
  };

  return {
    code: findMatch(['productcode', 'code', 'sku', 'itemcode', 'barcode']),
    name: findMatch(['productname', 'itemname', 'name', 'title', 'description']),
    category: findMatch(['category', 'group', 'department', 'type']),
    unit: findMatch(['unit', 'uom', 'measure']),
    purchasePrice: findMatch(['purchaseprice', 'costprice', 'cost', 'buyprice', 'purchase']),
    sellingPrice: findMatch(['sellingprice', 'saleprice', 'mrp', 'retailprice', 'selling', 'price']),
  };
}

export function validateImportRows(
  rows: Record<string, string>[],
  mapping: ColumnMapping,
  existingProducts: Product[]
): ImportValidationResult {
  const existingByCode = new Map<string, Product>();
  for (const p of existingProducts) {
    existingByCode.set(p.code.trim().toUpperCase(), p);
  }

  const seenCodes = new Map<string, number>();
  const validated: ValidatedImportRow[] = [];

  rows.forEach((row, idx) => {
    const rowNumber = idx + 2; // 1-based + header row
    const code = mapping.code ? (row[mapping.code] ?? '').trim() : '';
    const name = mapping.name ? (row[mapping.name] ?? '').trim() : '';
    const category = mapping.category
      ? (row[mapping.category] ?? '').trim() || 'General'
      : 'General';
    const rawUnit = mapping.unit ? (row[mapping.unit] ?? '').trim() : 'pieces';
    const rawPurchase = mapping.purchasePrice
      ? (row[mapping.purchasePrice] ?? '').replace(/[₹,\s]/g, '').trim()
      : '';
    const rawSelling = mapping.sellingPrice
      ? (row[mapping.sellingPrice] ?? '').replace(/[₹,\s]/g, '').trim()
      : '';

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!code) {
      errors.push('Missing product code');
    }

    if (!name) {
      errors.push('Missing product name');
    }

    const normalizedCode = code.toUpperCase();
    let isDuplicateInFile = false;
    if (normalizedCode) {
      if (seenCodes.has(normalizedCode)) {
        isDuplicateInFile = true;
        errors.push(`Duplicate product code in file (first seen at row ${seenCodes.get(normalizedCode)})`);
      } else {
        seenCodes.set(normalizedCode, rowNumber);
      }
    }

    const unit = normalizeUnit(rawUnit || 'pieces');
    if (!unit) {
      errors.push(`Unsupported unit "${rawUnit}". Use pieces, packets, boxes, kilograms, or litres.`);
    }

    if (!isValidNonNegativeNumber(rawPurchase)) {
      errors.push('Invalid or missing purchase price');
    }

    if (!isValidNonNegativeNumber(rawSelling)) {
      errors.push('Invalid or missing selling price');
    }

    const existing = normalizedCode ? existingByCode.get(normalizedCode) : undefined;
    if (existing) {
      warnings.push('Existing product will be updated (recorded stock counts will be preserved)');
    }

    const purchasePrice = isValidNonNegativeNumber(rawPurchase)
      ? new Decimal(rawPurchase).toFixed(2)
      : '0.00';
    const sellingPrice = isValidNonNegativeNumber(rawSelling)
      ? new Decimal(rawSelling).toFixed(2)
      : '0.00';

    validated.push({
      rowNumber,
      code,
      name,
      category,
      unit,
      rawUnit,
      purchasePrice,
      sellingPrice,
      errors,
      warnings,
      isDuplicateInFile,
      existingProductId: existing?.id ?? null,
      willUpdateExisting: Boolean(existing),
      isValid: errors.length === 0,
    });
  });

  const validRows = validated.filter((r) => r.isValid);
  const newCount = validRows.filter((r) => !r.willUpdateExisting).length;
  const updateCount = validRows.filter((r) => r.willUpdateExisting).length;

  return {
    rows: validated,
    validCount: validRows.length,
    newCount,
    updateCount,
    errorCount: validated.length - validRows.length,
  };
}

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number>[]
): void {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename);
}

export function buildExcelBuffer(
  sheetName: string,
  rows: Record<string, string | number>[]
): ArrayBuffer {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  return XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}
