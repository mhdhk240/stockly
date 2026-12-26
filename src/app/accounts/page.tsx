'use client';

import React, { useState } from 'react';
import { Plus, Trash2, Info, Lock } from 'lucide-react';
import { useStockly } from '@/lib/store';
import { formatINR } from '@/lib/currency';
import { FINANCIAL_CATEGORIES, FinancialCategory } from '@/types/stockly';
import Decimal from 'decimal.js';

export default function ShopAccountsPage() {
  const { state, permissions, valuation, addFinancialEntry, deleteFinancialEntry } = useStockly();
  const { summary } = valuation;

  const [category, setCategory] = useState<FinancialCategory>('cash');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [entryDate, setEntryDate] = useState(state.session.sessionDate);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  if (!permissions.canViewFinancials) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E5E0] p-6 space-y-2">
        <h1 className="text-xl font-semibold text-[#242824]">Shop Accounts</h1>
        <p className="text-sm text-[#5C635C]">
          Financial records are restricted to the Shop Owner and Supervisor.
        </p>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!description.trim()) {
      setError('Please enter a short description.');
      return;
    }
    try {
      const d = new Decimal(amount.trim());
      if (!d.isFinite()) throw new Error('invalid');
      if (category !== 'adjustments' && d.lt(0)) {
        setError('Amount must be zero or positive (use Financial Adjustments for negative amounts).');
        return;
      }
      const res = addFinancialEntry({
        category,
        description,
        amount: d.toFixed(2),
        entryDate,
        notes,
      });
      if (!res.ok) {
        setError(res.error ?? 'Could not save entry.');
        return;
      }
      setDescription('');
      setAmount('');
      setNotes('');
    } catch {
      setError('Please enter a valid numeric amount.');
    }
  };

  const isLocked = state.session.status === 'locked';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
          Shop Accounts
        </h1>
        <p className="text-sm text-[#5C635C] mt-1">
          Record cash, bank balances, customer credit, supplier dues, and loans in plain terms.
        </p>
      </div>

      {/* Valuation Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
          <p className="text-xs font-medium text-[#5C635C]">Stock Purchase Value</p>
          <p className="text-xl font-semibold text-[#242824] tabular-nums mt-1.5">
            {formatINR(summary.stockPurchaseValue)}
          </p>
          <p className="text-[11px] text-[#5C635C] mt-1">Accounting cost basis</p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
          <p className="text-xs font-medium text-[#5C635C]">Estimated Selling Value</p>
          <p className="text-xl font-semibold text-[#245C45] tabular-nums mt-1.5">
            {formatINR(summary.estimatedSellingValue)}
          </p>
          <p className="text-[11px] text-[#5C635C] mt-1">
            Est. gross margin: {formatINR(summary.estimatedGrossMargin)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E5E0] p-4">
          <p className="text-xs font-medium text-[#5C635C]">Total Liabilities</p>
          <p className="text-xl font-semibold text-amber-800 tabular-nums mt-1.5">
            {formatINR(summary.totalLiabilities)}
          </p>
          <p className="text-[11px] text-[#5C635C] mt-1">Supplier dues + loans</p>
        </div>

        <div className="bg-white rounded-xl border border-[#245C45]/30 p-4">
          <p className="text-xs font-medium text-[#245C45]">Net Business Assets</p>
          <p className="text-xl font-semibold text-[#242824] tabular-nums mt-1.5">
            {formatINR(summary.netBusinessAssets)}
          </p>
          <p className="text-[11px] text-[#5C635C] mt-1">
            Eligible assets + receivables − liabilities
          </p>
        </div>
      </section>

      <div className="p-3.5 rounded-xl bg-white border border-[#E5E5E0] flex items-start gap-2.5 text-xs text-[#5C635C]">
        <Info className="w-4 h-4 text-[#245C45] shrink-0 mt-0.5" />
        <span>
          <strong>Note:</strong> Estimated gross margin and net business assets are not automatically distributable profit. Keep accounting stock valuation separate from estimated selling value.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Financial Entry Form */}
        {permissions.canManageFinancials && (
          <section className="lg:col-span-5 bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#242824]">
                Add Financial Entry
              </h2>
              {isLocked && (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-800">
                  <Lock className="w-3.5 h-3.5" /> Locked
                </span>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#5C635C] mb-1">
                  Category
                </label>
                <select
                  disabled={isLocked}
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FinancialCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] bg-white text-sm"
                >
                  {FINANCIAL_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#5C635C] mt-1">
                  {FINANCIAL_CATEGORIES.find((c) => c.value === category)?.description}
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C635C] mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Cash in register"
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C635C] mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    disabled={isLocked}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C635C] mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    disabled={isLocked}
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C635C] mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any reference or invoice number"
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={isLocked}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] disabled:opacity-50 text-white text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>Save Entry</span>
              </button>
            </form>
          </section>
        )}

        {/* Entries List by Category */}
        <section
          className={`${
            permissions.canManageFinancials ? 'lg:col-span-7' : 'lg:col-span-12'
          } bg-white rounded-xl border border-[#E5E5E0] overflow-hidden`}
        >
          <div className="px-5 py-4 border-b border-[#E5E5E0]">
            <h2 className="text-base font-semibold text-[#242824]">
              Recorded Financial Entries ({state.financialEntries.length})
            </h2>
          </div>

          <div className="divide-y divide-[#E5E5E0]">
            {state.financialEntries.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#5C635C]">
                No financial entries recorded yet.
              </p>
            ) : (
              state.financialEntries.map((entry) => {
                const catMeta = FINANCIAL_CATEGORIES.find((c) => c.value === entry.category);
                return (
                  <div
                    key={entry.id}
                    className="p-4 flex items-start justify-between gap-4 hover:bg-[#FAFAF7]/60"
                  >
                    <div className="min-w-0">
                      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-[#FAFAF7] border border-[#E5E5E0] text-[#5C635C] mb-1">
                        {catMeta?.label ?? entry.category}
                      </span>
                      <p className="text-sm font-medium text-[#242824]">
                        {entry.description}
                      </p>
                      <p className="text-xs text-[#5C635C] mt-0.5">
                        {entry.entryDate}
                        {entry.notes ? ` · ${entry.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-semibold tabular-nums text-[#242824]">
                        {formatINR(entry.amount)}
                      </span>
                      {permissions.canManageFinancials && !isLocked && (
                        <button
                          type="button"
                          onClick={() => deleteFinancialEntry(entry.id)}
                          aria-label={`Delete ${entry.description}`}
                          className="p-1.5 rounded-lg text-[#5C635C] hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
