'use client';

import React, { useState } from 'react';
import { Download, FileText, Lock, CheckCircle2 } from 'lucide-react';
import { useStockly } from '@/lib/store';
import { formatINR, formatQuantity } from '@/lib/currency';
import { exportRowsToExcel } from '@/lib/excel';
import { exportReportToPDF, ReportTab } from '@/lib/pdf';
import Decimal from 'decimal.js';

export default function ReportsPage() {
  const { state, permissions, valuation, toggleSessionLock } = useStockly();
  const { summary, rows } = valuation;
  const [activeTab, setActiveTab] = useState<ReportTab>('stock_register');
  const [viewMode, setViewMode] = useState<'draft' | 'final'>(
    state.session.status === 'locked' ? 'final' : 'draft'
  );

  const isSessionLocked = state.session.status === 'locked';
  const isDraft = viewMode === 'draft' || !isSessionLocked;

  const handleExportExcel = () => {
    if (activeTab === 'stock_register') {
      exportRowsToExcel(
        `stockly-stock-register-${state.session.sessionDate}.xlsx`,
        'Stock Register',
        rows.map((r) => ({
          Code: r.code,
          Product: r.name,
          Category: r.category,
          Unit: r.unit,
          'Counted Qty': r.countedQuantity !== null ? Number(r.countedQuantity) : '',
          'Purchase Price': Number(r.purchasePrice),
          'Selling Price': Number(r.sellingPrice),
          'Purchase Value': Number(r.purchaseValue),
          'Estimated Selling Value': Number(r.sellingValue),
        }))
      );
    } else if (activeTab === 'counting_progress') {
      exportRowsToExcel(
        `stockly-counting-progress-${state.session.sessionDate}.xlsx`,
        'Counting Progress',
        rows.map((r) => ({
          Code: r.code,
          Product: r.name,
          Category: r.category,
          Status: r.status,
          'Counted Qty': r.countedQuantity !== null ? Number(r.countedQuantity) : '',
          'Counted By': r.countedByName ?? '',
        }))
      );
    } else if (activeTab === 'financial_summary') {
      exportRowsToExcel(
        `stockly-financial-summary-${state.session.sessionDate}.xlsx`,
        'Financial Summary',
        [
          { Item: 'Inventory Valuation (Purchase Cost)', Amount: Number(summary.stockPurchaseValue) },
          { Item: 'Estimated Selling Value', Amount: Number(summary.estimatedSellingValue) },
          { Item: 'Estimated Gross Margin', Amount: Number(summary.estimatedGrossMargin) },
          { Item: 'Cash & Bank Balances', Amount: Number(summary.cashAndBank) },
          { Item: 'Other Business Assets', Amount: Number(summary.otherAssets) },
          { Item: 'Financial Adjustments', Amount: Number(summary.adjustments) },
          { Item: 'Customer Receivables', Amount: Number(summary.receivables) },
          { Item: 'Supplier Payables', Amount: Number(summary.supplierPayables) },
          { Item: 'Loans & Other Liabilities', Amount: Number(summary.loansAndLiabilities) },
          { Item: 'Net Business Assets', Amount: Number(summary.netBusinessAssets) },
        ]
      );
    } else {
      exportRowsToExcel(
        `stockly-shareholder-report-${state.session.sessionDate}.xlsx`,
        'Shareholder Report',
        state.shareholders.map((s) => {
          const share = new Decimal(summary.netBusinessAssets)
            .mul(new Decimal(s.ownershipPercent).div(100))
            .toDecimalPlaces(2);
          const zakat = Decimal.max(0, share).mul('0.025').toDecimalPlaces(2);
          return {
            Shareholder: s.name,
            Phone: s.phone ?? '',
            'Ownership %': Number(s.ownershipPercent),
            'Share of Net Assets': Number(share.toFixed(2)),
            'Zakat (2.5%)': Number(zakat.toFixed(2)),
            'Approved Distribution': Number(s.approvedDistribution),
            Status: isDraft ? 'Draft' : 'Final Approved',
          };
        })
      );
    }
  };

  const handleExportPDF = () => {
    exportReportToPDF({
      reportType: activeTab,
      session: state.session,
      summary,
      rows,
      shareholders: state.shareholders,
      isDraft,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
            Reports
          </h1>
          <p className="text-sm text-[#5C635C] mt-1">
            {state.session.name} · Date: {state.session.sessionDate} · {state.session.valuationBasis}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E5E5E0] bg-white hover:bg-[#FAFAF7] text-sm font-medium text-[#242824]"
          >
            <Download className="w-4 h-4 text-[#5C635C]" />
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-sm font-medium"
          >
            <FileText className="w-4 h-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Draft vs Final Report Banner */}
      <div className="bg-white rounded-xl border border-[#E5E5E0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setViewMode('draft')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              isDraft
                ? 'bg-amber-50 text-amber-900 border border-amber-200'
                : 'text-[#5C635C] hover:bg-[#FAFAF7]'
            }`}
          >
            Draft Report
          </button>
          <button
            type="button"
            disabled={!isSessionLocked}
            onClick={() => setViewMode('final')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
              !isDraft && isSessionLocked
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                : 'text-[#5C635C] disabled:opacity-50'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Final Approved Report</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs">
          {isSessionLocked ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-800 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              Approved by {state.session.approvedBy} ({state.session.sessionDate})
            </span>
          ) : (
            permissions.canLockSession && (
              <button
                type="button"
                onClick={() => {
                  toggleSessionLock(true);
                  setViewMode('final');
                }}
                className="px-3.5 py-1.5 rounded-lg border border-[#245C45] text-[#245C45] font-medium hover:bg-[#FAFAF7]"
              >
                Lock &amp; Finalize Session
              </button>
            )
          )}
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E5E0] pb-2">
        {(
          [
            { id: 'stock_register', label: 'Stock Register' },
            { id: 'counting_progress', label: 'Counting Progress' },
            { id: 'financial_summary', label: 'Financial Summary' },
            { id: 'shareholder_report', label: 'Shareholder Report' },
          ] as { id: ReportTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === t.id
                ? 'bg-[#245C45] text-white'
                : 'bg-white border border-[#E5E5E0] text-[#242824] hover:bg-[#FAFAF7]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'stock_register' && (
        <div className="bg-white rounded-xl border border-[#E5E5E0] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#FAFAF7] border-b border-[#E5E5E0] text-xs font-semibold text-[#5C635C]">
                <tr>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4 text-right">Counted Qty</th>
                  <th className="py-3 px-4 text-right">Purchase Price</th>
                  <th className="py-3 px-4 text-right">Selling Price</th>
                  <th className="py-3 px-4 text-right">Purchase Value</th>
                  <th className="py-3 px-4 text-right">Est. Selling Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E0]">
                {rows.map((r) => (
                  <tr key={r.productId}>
                    <td className="py-2.5 px-4 tabular-nums text-[#5C635C]">{r.code}</td>
                    <td className="py-2.5 px-4 font-medium">{r.name}</td>
                    <td className="py-2.5 px-4 capitalize text-[#5C635C]">{r.unit}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums">
                      {formatQuantity(r.countedQuantity)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums">
                      {formatINR(r.purchasePrice)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums">
                      {formatINR(r.sellingPrice)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold tabular-nums">
                      {formatINR(r.purchaseValue)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold tabular-nums text-[#245C45]">
                      {formatINR(r.sellingValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#FAFAF7] border-t border-[#E5E5E0] font-semibold">
                <tr>
                  <td colSpan={6} className="py-3 px-4 text-right">
                    Totals
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums">
                    {formatINR(summary.stockPurchaseValue)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#245C45]">
                    {formatINR(summary.estimatedSellingValue)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'counting_progress' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
              <p className="text-xs text-[#5C635C]">Completed Products</p>
              <p className="text-xl font-semibold tabular-nums mt-1">{summary.countedProducts}</p>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
              <p className="text-xs text-[#5C635C]">Remaining Products</p>
              <p className="text-xl font-semibold tabular-nums mt-1">{summary.remainingProducts}</p>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
              <p className="text-xs text-[#5C635C]">Items Requiring Verification</p>
              <p className="text-xl font-semibold text-amber-800 tabular-nums mt-1">
                {summary.needsReviewProducts}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E5E5E0] overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#FAFAF7] border-b border-[#E5E5E0] text-xs font-semibold text-[#5C635C]">
                <tr>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Counted Qty</th>
                  <th className="py-3 px-4">Counted By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E0]">
                {rows.map((r) => (
                  <tr key={r.productId}>
                    <td className="py-2.5 px-4 tabular-nums text-[#5C635C]">{r.code}</td>
                    <td className="py-2.5 px-4 font-medium">{r.name}</td>
                    <td className="py-2.5 px-4 text-[#5C635C]">{r.category}</td>
                    <td className="py-2.5 px-4 capitalize">{r.status.replace('_', ' ')}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums">
                      {formatQuantity(r.countedQuantity)}
                    </td>
                    <td className="py-2.5 px-4 text-[#5C635C]">{r.countedByName ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'financial_summary' && (
        !permissions.canViewFinancials ? (
          <div className="bg-white rounded-xl border border-[#E5E5E0] p-6">
            <p className="text-sm text-[#5C635C]">
              Financial Summary is restricted to Shop Owner and Supervisor.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Left: Assets, Liabilities & Net Financial Position */}
            <section className="bg-white rounded-xl border border-[#E5E5E0] p-6 flex flex-col justify-between">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#242824] mb-3">
                  Financial Position
                </h2>
                {[
                  { label: 'Stock Value (Purchase Cost)', value: summary.stockPurchaseValue, color: 'text-[#242824]' },
                  { label: 'Cash & Bank', value: summary.cashAndBank, color: 'text-emerald-700' },
                  { label: 'Money To Get (Receivables)', value: summary.receivables, color: 'text-emerald-700' },
                  { label: 'Dues / Liabilities (Less)', value: `-${new Decimal(summary.supplierPayables).plus(summary.loansAndLiabilities).toFixed(2)}`, color: 'text-red-700' },
                  { label: 'Shop Expenses (Less)', value: `-${summary.expenses}`, color: 'text-amber-800' },
                ].map((line) => (
                  <div
                    key={line.label}
                    className="flex items-center justify-between gap-4 py-2.5 border-b border-[#E5E5E0] text-sm"
                  >
                    <span className="text-[#5C635C]">{line.label}</span>
                    <span className={`font-medium tabular-nums text-right ${line.color}`}>
                      {formatINR(line.value)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-4 pt-4 mt-2 text-base font-semibold text-[#242824]">
                <span>Net Financial Position</span>
                <span className="tabular-nums text-[#245C45]">
                  {formatINR(summary.netBusinessAssets)}
                </span>
              </div>
            </section>

            {/* Right: Valuation & Zakat Summary */}
            <section className="bg-white rounded-xl border border-[#E5E5E0] p-6 flex flex-col justify-between">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#242824] mb-3">
                  Valuation &amp; Zakat
                </h2>
                <div className="flex items-center justify-between gap-4 py-2.5 border-b border-[#E5E5E0] text-sm">
                  <span className="text-[#5C635C]">Stock Value (Purchase Cost)</span>
                  <span className="font-medium tabular-nums text-[#242824]">
                    {formatINR(summary.stockPurchaseValue)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5 border-b border-[#E5E5E0] text-sm">
                  <span className="text-[#5C635C]">Estimated Selling Value</span>
                  <span className="font-medium tabular-nums text-[#245C45]">
                    {formatINR(summary.estimatedSellingValue)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5 border-b border-[#E5E5E0] text-sm">
                  <span className="text-[#5C635C]">Estimated Gross Margin</span>
                  <span className="font-medium tabular-nums text-[#242824]">
                    {formatINR(summary.estimatedGrossMargin)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 pt-4 mt-2 text-base font-semibold text-[#242824]">
                <span>Total Zakat (2.5%)</span>
                <span className="tabular-nums text-[#245C45]">
                  {formatINR(
                    Decimal.max(0, new Decimal(summary.netBusinessAssets))
                      .mul('0.025')
                      .toDecimalPlaces(2)
                  )}
                </span>
              </div>
            </section>
          </div>
        )
      )}

      {activeTab === 'shareholder_report' && (
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-6 space-y-4">
          {!permissions.canViewFinancials ? (
            <p className="text-sm text-[#5C635C]">
              Shareholder Report is restricted to Shop Owner and Supervisor.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap justify-between gap-2 text-xs text-[#5C635C] pb-3 border-b border-[#E5E5E0]">
                <span>Reporting Date: {state.session.sessionDate}</span>
                <span>
                  Approval Status:{' '}
                  <strong className="text-[#242824]">
                    {isDraft
                      ? 'Draft (Pending Session Lock)'
                      : `Final Approved by ${state.session.approvedBy}`}
                  </strong>
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-[#FAFAF7] border-b border-[#E5E5E0] text-xs font-semibold text-[#5C635C]">
                    <tr>
                      <th className="py-3 px-4">Shareholder</th>
                      <th className="py-3 px-4 text-right">Ownership %</th>
                      <th className="py-3 px-4 text-right">Share of Net Assets</th>
                      <th className="py-3 px-4 text-right">Zakat (2.5%)</th>
                      <th className="py-3 px-4 text-right">Approved Distribution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0]">
                    {state.shareholders.map((s) => {
                      const netShare = new Decimal(summary.netBusinessAssets)
                        .mul(new Decimal(s.ownershipPercent).div(100))
                        .toDecimalPlaces(2);
                      const zakat = Decimal.max(0, netShare).mul('0.025').toDecimalPlaces(2);
                      return (
                        <tr key={s.id}>
                          <td className="py-3 px-4 font-medium">{s.name}</td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {s.ownershipPercent}%
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums">
                            {formatINR(netShare)}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#245C45]">
                            {formatINR(zakat)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-[#242824]">
                            {formatINR(s.approvedDistribution)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
