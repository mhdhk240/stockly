'use client';

import Link from 'next/link';
import {
  ClipboardCheck,
  AlertTriangle,
  FileBarChart,
  ArrowRight,
  Clock,
  FileSpreadsheet,
} from 'lucide-react';
import { useStockly } from '@/lib/store';
import { formatINR, formatQuantity } from '@/lib/currency';

export default function OverviewPage() {
  const { state, permissions, valuation } = useStockly();
  const { summary, rows } = valuation;

  const verificationItems = rows.filter((r) => r.status === 'needs_review');
  const pendingCorrections = state.corrections.filter((c) => c.status === 'pending');
  const recentCounts = [...state.counts]
    .filter((c) => c.countedAt !== null && c.status !== 'pending')
    .sort((a, b) => (b.countedAt ?? '').localeCompare(a.countedAt ?? ''))
    .slice(0, 5);

  const sessionReadyForFinal =
    state.session.status === 'locked' ||
    (summary.totalProducts > 0 && summary.remainingProducts === 0 && summary.needsReviewProducts === 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
            Shop Overview
          </h1>
          <p className="text-sm text-[#5C635C] mt-1">
            {state.session.name} · Session date {state.session.sessionDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {permissions.canImportExcel && (
            <Link
              href="/products/import"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#245C45] text-[#245C45] bg-white hover:bg-[#FAFAF7] text-sm font-medium transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Import from Excel</span>
            </Link>
          )}
          {sessionReadyForFinal && (
            <Link
              href="/reports"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#245C45] text-[#245C45] bg-white hover:bg-[#FAFAF7] text-sm font-medium transition-colors"
            >
              <FileBarChart className="w-4 h-4" />
              <span>View Final Report</span>
            </Link>
          )}
          <Link
            href="/count"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#245C45] hover:bg-[#1D4B38] text-white text-base font-medium transition-colors shadow-xs"
          >
            <ClipboardCheck className="w-5 h-5" />
            <span>
              {summary.countedProducts === 0 ? 'Start Counting' : 'Continue Counting'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Four Key Metrics */}
      <section aria-label="Key stock metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">
            Total Stock Value (Purchase Cost)
          </p>
          <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-2">
            {formatINR(summary.stockPurchaseValue)}
          </p>
          <p className="text-xs text-[#5C635C] mt-1.5">
            Based on counted quantities
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">
            Estimated Selling Value
          </p>
          <p className="text-2xl font-semibold text-[#245C45] tabular-nums mt-2">
            {formatINR(summary.estimatedSellingValue)}
          </p>
          <p className="text-xs text-[#5C635C] mt-1.5">
            Before expenses &amp; adjustments
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">
            Products Counted
          </p>
          <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-2">
            {summary.countedProducts}
          </p>
          <p className="text-xs text-emerald-700 mt-1.5">
            Out of {summary.totalProducts} active products
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">
            Products Remaining
          </p>
          <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-2">
            {summary.remainingProducts}
          </p>
          <p className="text-xs text-[#5C635C] mt-1.5">
            {summary.needsReviewProducts > 0
              ? `${summary.needsReviewProducts} requiring verification`
              : 'No items flagged for review'}
          </p>
        </div>
      </section>

      {/* Progress Indicator */}
      <section className="bg-white rounded-xl border border-[#E5E5E0] p-5">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div>
            <h2 className="text-sm font-semibold text-[#242824]">
              Counting Progress
            </h2>
            <p className="text-xs text-[#5C635C]">
              {summary.countedProducts} of {summary.totalProducts} products counted
            </p>
          </div>
          <span className="text-lg font-semibold text-[#245C45] tabular-nums">
            {summary.completionPercent}%
          </span>
        </div>
        <div className="w-full h-3 rounded-full bg-[#FAFAF7] border border-[#E5E5E0] overflow-hidden">
          <div
            className="h-full bg-[#245C45] transition-all duration-300"
            style={{ width: `${summary.completionPercent}%` }}
          />
        </div>
      </section>

      {/* Activity & Verification (show Verification only when items need attention) */}
      <div className={`grid grid-cols-1 ${verificationItems.length > 0 || pendingCorrections.length > 0 ? 'lg:grid-cols-2' : ''} gap-6`}>
        {(verificationItems.length > 0 || pendingCorrections.length > 0) && (
        <section className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700" />
              <h2 className="text-base font-semibold text-[#242824]">
                Products Requiring Verification
              </h2>
            </div>
            <Link
              href="/count?filter=needs_review"
              className="text-xs font-medium text-[#245C45] hover:underline"
            >
              Review in Count Stock
            </Link>
          </div>

          <ul className="divide-y divide-[#E5E5E0]">
            {verificationItems.map((item) => (
              <li key={item.productId} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#242824] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#5C635C]">
                    {item.code} · Counted: {formatQuantity(item.countedQuantity)} {item.unit}
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                  Needs Review
                </span>
              </li>
            ))}
            {pendingCorrections.map((corr) => (
              <li key={corr.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#242824] truncate">
                    Correction: {corr.productName}
                  </p>
                  <p className="text-xs text-[#5C635C]">
                    {corr.previousQuantity ?? '—'} → {corr.requestedQuantity} by {corr.requestedByName}
                  </p>
                </div>
                <Link
                  href="/count?filter=needs_review"
                  className="shrink-0 text-xs font-medium text-[#245C45] hover:underline"
                >
                  Approve / Reject
                </Link>
              </li>
            ))}
          </ul>
        </section>
        )}

        {/* Recent Counting Activity */}
        <section className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#245C45]" />
              <h2 className="text-base font-semibold text-[#242824]">
                Recent Counting Activity
              </h2>
            </div>
            <Link
              href="/reports"
              className="text-xs font-medium text-[#245C45] hover:underline"
            >
              View Reports
            </Link>
          </div>

          {recentCounts.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#5C635C]">
              No counts recorded yet. Tap &ldquo;Continue Counting&rdquo; to begin.
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E5E0]">
              {recentCounts.map((cnt) => {
                const product = state.products.find((p) => p.id === cnt.productId);
                if (!product) return null;
                return (
                  <li key={cnt.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#242824] truncate">
                        {product.name}
                      </p>
                      <p className="text-xs text-[#5C635C]">
                        Counted by {cnt.countedByName ?? 'Staff'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold text-[#242824] tabular-nums">
                        {formatQuantity(cnt.countedQuantity)} {product.unit}
                      </p>
                      <p className="text-[11px] text-[#5C635C]">
                        {cnt.status === 'needs_review' ? 'Needs review' : 'Saved'}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
