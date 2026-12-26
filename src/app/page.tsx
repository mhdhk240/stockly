'use client';

import { useStockly } from '@/lib/store';
import { formatINR } from '@/lib/currency';

export default function OverviewPage() {
  const { state, valuation } = useStockly();
  const { summary } = valuation;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
          Shop Overview
        </h1>
        <p className="text-sm text-[#5C635C] mt-1">
          {state.session.name} · Session date {state.session.sessionDate}
        </p>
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
    </div>
  );
}
