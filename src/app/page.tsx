'use client';

import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { useStockly } from '@/lib/store';
import { formatINR } from '@/lib/currency';
import Decimal from 'decimal.js';

export default function OverviewPage() {
  const { state, permissions, valuation } = useStockly();
  const { summary } = valuation;

  const pendingStaffProducts = state.counts.filter(
    (c) => c.status === 'needs_review' && c.notes?.includes('New product added')
  ).length;

  const totalDues = new Decimal(summary.supplierPayables)
    .plus(summary.loansAndLiabilities)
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

      {permissions.canManageProducts && pendingStaffProducts > 0 && (
        <div className="bg-amber-50 rounded-xl border border-amber-200 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="text-sm font-medium text-amber-950">
              {pendingStaffProducts} new product{pendingStaffProducts > 1 ? 's' : ''} added by staff — needs details
            </span>
          </div>
          <Link
            href="/products"
            className="px-3.5 py-1.5 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-xs font-medium shrink-0"
          >
            Fill Details
          </Link>
        </div>
      )}

      {/* Key Metrics (hide financial values from Counters) */}
      <section
        aria-label="Key stock metrics"
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          permissions.canViewFinancials ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
        } gap-4`}
      >
        {permissions.canViewFinancials && (
          <>
            <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
              <p className="text-xs font-medium text-[#5C635C]">
                Stock Value (Purchase)
              </p>
              <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-2">
                {formatINR(summary.stockPurchaseValue)}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
              <p className="text-xs font-medium text-[#5C635C]">
                Estimated Selling Value
              </p>
              <p className="text-2xl font-semibold text-[#245C45] tabular-nums mt-2">
                {formatINR(summary.estimatedSellingValue)}
              </p>
            </div>
          </>
        )}

        {!permissions.canViewFinancials && (
          <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
            <p className="text-xs font-medium text-[#5C635C]">
              Total Products
            </p>
            <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-2">
              {summary.totalProducts}
            </p>
          </div>
        )}

        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">
            Products Counted
          </p>
          <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-2">
            {summary.countedProducts}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">
            Products Remaining
          </p>
          <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-2">
            {summary.remainingProducts}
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

      {/* Financial Overview (Owner/Supervisor only) & Session Summary */}
      <div
        className={`grid grid-cols-1 ${
          permissions.canViewFinancials ? 'lg:grid-cols-2' : ''
        } gap-6`}
      >
        {permissions.canViewFinancials && (
          <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#242824]">
              Financial Overview
            </h2>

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
                <span className="text-[#5C635C]">Cash &amp; Bank</span>
                <span className="font-medium tabular-nums text-emerald-700">
                  {formatINR(summary.cashAndBank)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[#5C635C]">Money To Get</span>
                <span className="font-medium tabular-nums text-emerald-700">
                  {formatINR(summary.receivables)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[#5C635C]">Dues / Liabilities</span>
                <span className="font-medium tabular-nums text-red-700">
                  {formatINR(totalDues)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[#5C635C]">Shop Expenses</span>
                <span className="font-medium tabular-nums text-amber-800">
                  {formatINR(summary.expenses)}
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
        )}

        {/* Shop & Session Summary */}
        <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#242824]">
            Session Summary
          </h2>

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
          </div>
        </section>
      </div>
    </div>
  );
}
