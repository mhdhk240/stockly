'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
} from 'lucide-react';
import { useStockly } from '@/lib/store';
import {
  autoDetectColumnMapping,
  ColumnMapping,
  exportRowsToExcel,
  parseSpreadsheetBuffer,
  StocklyImportField,
  validateImportRows,
} from '@/lib/excel';
import { formatINR } from '@/lib/currency';

const FIELD_LABELS: { key: StocklyImportField; label: string; required: boolean }[] = [
  { key: 'code', label: 'Product Code', required: true },
  { key: 'name', label: 'Product Name', required: true },
  { key: 'category', label: 'Category', required: false },
  { key: 'unit', label: 'Unit (pieces, packets, boxes, kilograms, litres)', required: false },
  { key: 'purchasePrice', label: 'Purchase Price', required: true },
  { key: 'sellingPrice', label: 'Selling Price', required: true },
];

export default function ImportProductsPage() {
  const { state, permissions, importValidatedProducts } = useStockly();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({
    code: '',
    name: '',
    category: '',
    unit: '',
    purchasePrice: '',
    sellingPrice: '',
  });
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    updatedCount: number;
    errorCount: number;
  } | null>(null);
  const [fileError, setFileError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const validation = useMemo(() => {
    if (step < 3 && rawRows.length === 0) return null;
    return validateImportRows(rawRows, mapping, state.products);
  }, [step, rawRows, mapping, state.products]);

  if (!permissions.canImportExcel) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E5E0] p-6 space-y-3">
        <h1 className="text-xl font-semibold text-[#242824]">Import Excel</h1>
        <p className="text-sm text-[#5C635C]">
          Only the Owner / Admin can import products from Excel or CSV files.
        </p>
        <Link href="/products" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#245C45]">
          <ArrowLeft className="w-4 h-4" />
          Back to Products
        </Link>
      </div>
    );
  }

  const processFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      setFileError('Unsupported file type. Please drop or select an .xlsx, .xls, or .csv file.');
      return;
    }

    setFileError('');
    setImportResult(null);

    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseSpreadsheetBuffer(buffer);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setFileError('The uploaded file appears empty or has no readable rows.');
        return;
      }
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRawRows(parsed.rows);
      setMapping(autoDetectColumnMapping(parsed.headers));
      setStep(2);
    } catch {
      setFileError('Could not read this file. Please upload a valid .xlsx, .xls, or .csv file.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const handleDownloadSample = () => {
    exportRowsToExcel('stockly-sample-import.xlsx', 'Products', [
      {
        'Product Code': 'GR-109',
        'Product Name': 'Basmati Rice (5 kg)',
        Category: 'Groceries',
        Unit: 'packets',
        'Purchase Price': 410,
        'Selling Price': 485,
      },
      {
        'Product Code': 'BV-205',
        'Product Name': 'Instant Coffee Jar (100 g)',
        Category: 'Beverages',
        Unit: 'pieces',
        'Purchase Price': 165,
        'Selling Price': 195,
      },
    ]);
  };

  const handleConfirmImport = () => {
    if (!validation) return;
    const { importedCount, updatedCount } = importValidatedProducts(validation.rows);
    setImportResult({
      importedCount,
      updatedCount,
      errorCount: validation.errorCount,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#245C45] hover:underline mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Products</span>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
            Import Products from Excel
          </h1>
          <p className="text-sm text-[#5C635C] mt-1">
            Three-step import. Previously recorded stock counts are never overwritten.
          </p>
        </div>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { num: 1, title: '1. Upload File' },
          { num: 2, title: '2. Match Columns' },
          { num: 3, title: '3. Preview & Import' },
        ].map((s) => (
          <div
            key={s.num}
            className={`rounded-lg border px-4 py-3 text-sm font-medium ${
              step === s.num
                ? 'border-[#245C45] bg-[#245C45] text-white'
                : step > s.num
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-[#E5E5E0] bg-white text-[#5C635C]'
            }`}
          >
            {s.title}
          </div>
        ))}
      </div>

      {/* Step 1: Upload */}
      {step === 1 && (
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-6 space-y-4">
          <div
            onDragOver={handleDragOver}
            onDragEnter={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-8 text-center space-y-3 transition-colors ${
              isDragging
                ? 'border-[#245C45] bg-emerald-50/70'
                : 'border-[#E5E5E0] bg-[#FAFAF7]'
            }`}
          >
            <Upload className="w-8 h-8 text-[#245C45] mx-auto" />
            <div>
              <p className="text-sm font-semibold text-[#242824]">
                {isDragging
                  ? 'Drop your spreadsheet here'
                  : 'Drag and drop an Excel (.xlsx, .xls) or CSV file here'}
              </p>
              <p className="text-xs text-[#5C635C] mt-1">
                Or click below to browse. First sheet will be used.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-sm font-medium cursor-pointer">
              <span>Select Spreadsheet</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {fileError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {fileError}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[#E5E5E0]">
            <span className="text-xs text-[#5C635C]">
              Need a starting template?
            </span>
            <button
              type="button"
              onClick={handleDownloadSample}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#245C45] hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Sample Excel</span>
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Column Mapping */}
      {step === 2 && (
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#242824]">
              Match Spreadsheet Columns ({fileName})
            </h2>
            <p className="text-xs text-[#5C635C] mt-1">
              Found {rawRows.length} rows. Confirm which column corresponds to each Stockly field.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIELD_LABELS.map((f) => (
              <div key={f.key}>
                <label className="block text-xs font-medium text-[#242824] mb-1">
                  {f.label} {f.required && <span className="text-red-600">*</span>}
                </label>
                <select
                  value={mapping[f.key]}
                  onChange={(e) =>
                    setMapping((prev) => ({ ...prev, [f.key]: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] bg-white text-sm"
                >
                  <option value="">-- Not mapped --</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-2 rounded-lg border border-[#E5E5E0] text-sm font-medium text-[#242824]"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-5 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-sm font-medium"
            >
              Preview &amp; Validate
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Preview & Validate */}
      {step === 3 && validation && (
        <div className="space-y-4">
          {importResult && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-emerald-900">
                    Import Complete
                  </p>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    {importResult.importedCount} new products added · {importResult.updatedCount} existing products updated · {importResult.errorCount} rows skipped due to errors.
                  </p>
                </div>
              </div>
              <Link
                href="/products"
                className="px-4 py-2 rounded-lg bg-[#245C45] text-white text-xs font-medium shrink-0"
              >
                View Products
              </Link>
            </div>
          )}

          {/* Summary Counts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
              <p className="text-xs text-[#5C635C]">Ready to Add</p>
              <p className="text-xl font-semibold text-emerald-700 tabular-nums mt-1">
                {validation.newCount}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
              <p className="text-xs text-[#5C635C]">Will Update Existing</p>
              <p className="text-xl font-semibold text-amber-700 tabular-nums mt-1">
                {validation.updateCount}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
              <p className="text-xs text-[#5C635C]">Rows with Errors</p>
              <p className="text-xl font-semibold text-red-700 tabular-nums mt-1">
                {validation.errorCount}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
              <p className="text-xs text-[#5C635C]">Total Rows</p>
              <p className="text-xl font-semibold text-[#242824] tabular-nums mt-1">
                {validation.rows.length}
              </p>
            </div>
          </div>

          {/* Preview Table */}
          <div className="bg-white rounded-xl border border-[#E5E5E0] overflow-hidden">
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#FAFAF7] border-b border-[#E5E5E0] text-[#5C635C] sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3">Row</th>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Unit</th>
                    <th className="py-2.5 px-3 text-right">Purchase</th>
                    <th className="py-2.5 px-3 text-right">Selling</th>
                    <th className="py-2.5 px-3">Validation Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]">
                  {validation.rows.map((r) => (
                    <tr key={r.rowNumber} className={!r.isValid ? 'bg-red-50/40' : ''}>
                      <td className="py-2.5 px-3 tabular-nums text-[#5C635C]">{r.rowNumber}</td>
                      <td className="py-2.5 px-3 font-medium">{r.code || '—'}</td>
                      <td className="py-2.5 px-3">{r.name || '—'}</td>
                      <td className="py-2.5 px-3">{r.unit ?? r.rawUnit}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {formatINR(r.purchasePrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {formatINR(r.sellingPrice)}
                      </td>
                      <td className="py-2.5 px-3">
                        {!r.isValid ? (
                          <span className="inline-flex items-start gap-1 text-red-700">
                            <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{r.errors.join('; ')}</span>
                          </span>
                        ) : r.willUpdateExisting ? (
                          <span className="inline-flex items-start gap-1 text-amber-800">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{r.warnings[0]}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Ready</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg border border-[#E5E5E0] bg-white text-sm font-medium text-[#242824]"
            >
              Back to Mapping
            </button>
            <button
              type="button"
              disabled={validation.validCount === 0 || Boolean(importResult)}
              onClick={handleConfirmImport}
              className="px-5 py-2.5 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] disabled:opacity-50 text-white text-sm font-medium"
            >
              Import {validation.validCount} Valid Products
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
