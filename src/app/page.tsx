'use client';

import { useStockly } from '@/lib/store';
import { formatINR } from '@/lib/currency';
import Decimal from 'decimal.js';

export default function OverviewPage() {
  const { state, valuation } = useStockly();
  const { summary } = valuation;

  const totalCreditToGet = new Decimal(summary.cashAndBank)
    .plus(summary.receivables)
    .plus(summary.otherAssets)
    .toFixed(2);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-[#E5E5E0] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
          Shop Overview
        </h1>
        <p className="text-sm text-[#5C635C] mt-1">
          {state.session.shopName} · {state.session.name} ({state.session.sessionDate})
        </p>
      </div>

      {/* Four Key Stock Metrics */}
      <section aria-label="Key stock metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">
            Total Stock Value (Purchase Cost)
          </p>
          <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-2">
            {formatINR(summary.stockPurchaseValue)}
          </p>
          <p className="text-xs text-[#5C635C] mt-1.5">
            Quantity × purchase cost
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
            Quantity × selling price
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
      <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#242824]">
              Counting Progress
            </h2>
            <p className="text-xs text-[#5C635C]">
              {summary.countedProducts} of {summary.totalProducts} products counted
            </p>
          </div>
          <span className="text-xl font-semibold text-[#245C45] tabular-nums">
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

      {/* Structured 2-Column Summary: Financial Overview & Session Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Financial Overview */}
        <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#242824]">
              Financial Overview
            </h2>
            <p className="text-xs text-[#5C635C] mt-0.5">
              High-level summary of stock and shop accounts
            </p>
          </div>

          <div className="divide-y divide-[#E5E5E0] text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#5C635C]">Stock Value (Purchase Cost)</span>
              <span className="font-medium tabular-nums text-[#242824]">
                {formatINR(summary.stockPurchaseValue)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#5C635C]">Estimated Selling Value</span>
              <span className="font-medium tabular-nums text-[#245C45]">
                {formatINR(summary.estimatedSellingValue)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#5C635C]">Credit — To Get</span>
              <span className="font-medium tabular-nums text-emerald-700">
                {formatINR(totalCreditToGet)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#5C635C]">Debit — To Pay (Liabilities &amp; Expenses)</span>
              <span className="font-medium tabular-nums text-red-700">
                {formatINR(summary.totalLiabilities)}
              </span>
            </div>
            <div className="pt-3 flex items-center justify-between font-semibold text-base">
              <span className="text-[#242824]">Net Financial Position</span>
              <span className="tabular-nums text-[#242824]">
                {formatINR(summary.netBusinessAssets)}
              </span>
            </div>
          </div>
        </section>

        {/* Shop & Session Summary */}
        <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#242824]">
              Session Summary
            </h2>
            <p className="text-xs text-[#5C635C] mt-0.5">
              Current stock-taking status and shop details
            </p>
          </div>

          <div className="divide-y divide-[#E5E5E0] text-sm">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#5C635C]">Shop Name</span>
              <span className="font-medium text-[#242824] text-right">
                {state.session.shopName}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#5C635C]">Session</span>
              <span className="font-medium text-[#242824] text-right">
                {state.session.name}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#5C635C]">Session Date</span>
              <span className="font-medium tabular-nums text-[#242824]">
                {state.session.sessionDate}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#5C635C]">Status</span>
              <span
                className={`px-2.5 py-0.5 rounded text-xs font-medium border ${
                  state.session.status === 'locked'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-[#FAFAF7] text-[#242824] border-[#E5E5E0]'
                }`}
              >
                {state.session.status === 'locked' ? 'Finalized & Locked' : 'In Progress'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#5C635C]">Team Members</span>
              <span className="font-medium tabular-nums text-[#242824]">
                {state.members.filter((m) => m.active).length} active
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
