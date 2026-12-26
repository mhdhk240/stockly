'use client';

import React, { useState } from 'react';
import { Plus, Trash2, Info, Lock, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useStockly } from '@/lib/store';
import { formatINR } from '@/lib/currency';
import { FinancialCategory } from '@/types/stockly';
import Decimal from 'decimal.js';

export default function ShopAccountsPage() {
  const { state, permissions, valuation, addFinancialEntry, deleteFinancialEntry } = useStockly();
  const { summary } = valuation;

  // Green Box: Credit / To Get (Cash in hand, Bank, Money to get)
  const [creditName, setCreditName] = useState('');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditType, setCreditType] = useState<'cash' | 'receivables'>('cash');

  // Red Box: Debit / To Pay (Liabilities, Supplier dues, Expenses)
  const [debitName, setDebitName] = useState('');
  const [debitAmount, setDebitAmount] = useState('');
  const [debitType, setDebitType] = useState<'supplier_payables' | 'expenses'>('supplier_payables');

  const [entryDate] = useState(state.session.sessionDate);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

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

  const isLocked = state.session.status === 'locked';

  const saveEntry = (cat: FinancialCategory, desc: string, amtStr: string) => {
    setFeedback(null);
    if (!desc.trim()) {
      setFeedback({ type: 'error', message: 'Please enter a name.' });
      return false;
    }
    try {
      const d = new Decimal(amtStr.trim());
      if (!d.isFinite() || d.lt(0)) {
        setFeedback({ type: 'error', message: 'Please enter a valid non-negative amount.' });
        return false;
      }
      const res = addFinancialEntry({
        category: cat,
        description: desc.trim(),
        amount: d.toFixed(2),
        entryDate,
      });
      if (!res.ok) {
        setFeedback({ type: 'error', message: res.error ?? 'Could not save entry.' });
        return false;
      }
      setFeedback({ type: 'success', message: `Saved ${desc.trim()}: ${formatINR(d)}` });
      return true;
    } catch {
      setFeedback({ type: 'error', message: 'Please enter a valid numeric amount.' });
      return false;
    }
  };

  const totalToGet = new Decimal(summary.cashAndBank)
    .plus(summary.receivables)
    .plus(summary.otherAssets)
    .toFixed(2);

  const totalToPay = summary.totalLiabilities;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
            Shop Accounts
          </h1>
          <p className="text-sm text-[#5C635C] mt-1">
            Simply write the name and amount in the Green (To Get) or Red (To Pay) box.
          </p>
        </div>
        {isLocked && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium">
            <Lock className="w-3.5 h-3.5" /> Locked
          </span>
        )}
      </div>

      {/* Three Clearly Separated Financial Figures */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">Stock Value (Purchase Cost)</p>
          <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-1.5">
            {formatINR(summary.stockPurchaseValue)}
          </p>
          <p className="text-[11px] text-[#5C635C] mt-1">Quantity × purchase cost</p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">Estimated Selling Value</p>
          <p className="text-2xl font-semibold text-[#245C45] tabular-nums mt-1.5">
            {formatINR(summary.estimatedSellingValue)}
          </p>
          <p className="text-[11px] text-[#5C635C] mt-1">Quantity × selling price</p>
        </div>

        <div className="bg-white rounded-xl border border-[#245C45]/30 p-5">
          <p className="text-xs font-medium text-[#245C45]">Net Financial Position</p>
          <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-1.5">
            {formatINR(summary.netBusinessAssets)}
          </p>
          <p className="text-[11px] text-[#5C635C] mt-1">Stock + To Get − To Pay</p>
        </div>
      </section>

      <div className="p-3.5 rounded-xl bg-white border border-[#E5E5E0] flex items-start gap-2.5 text-xs text-[#5C635C]">
        <Info className="w-4 h-4 text-[#245C45] shrink-0 mt-0.5" />
        <span>
          Stock value, estimated selling value, and net financial position are separate figures. Net financial position is not automatically profit.
        </span>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Two Simple Boxes: Green (To Get / Credit) & Red (To Pay / Debit) */}
      {permissions.canManageFinancials && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* GREEN BOX: Credit / To Get */}
          <section className="bg-emerald-50/40 rounded-xl border-2 border-emerald-300 p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <ArrowDownLeft className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-emerald-950">
                    Credit — To Get
                  </h2>
                  <p className="text-xs text-emerald-800">
                    Cash in hand, bank balance, money to get
                  </p>
                </div>
              </div>
              <span className="text-sm font-semibold text-emerald-800 tabular-nums shrink-0">
                {formatINR(totalToGet)}
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (saveEntry(creditType, creditName, creditAmount)) {
                  setCreditName('');
                  setCreditAmount('');
                }
              }}
              className="flex-1 flex flex-col gap-3"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCreditType('cash')}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-medium border ${
                    creditType === 'cash'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-emerald-900 border-emerald-200'
                  }`}
                >
                  Cash / Bank
                </button>
                <button
                  type="button"
                  onClick={() => setCreditType('receivables')}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-medium border ${
                    creditType === 'receivables'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-emerald-900 border-emerald-200'
                  }`}
                >
                  Money To Get
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-emerald-950 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={creditName}
                  onChange={(e) => setCreditName(e.target.value)}
                  placeholder={
                    creditType === 'cash'
                      ? 'e.g. Cash in Hand, Bank Balance'
                      : 'e.g. Customer Credit Total'
                  }
                  className="w-full px-3 py-2.5 rounded-lg border border-emerald-200 bg-white text-sm text-[#242824]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-emerald-950 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  disabled={isLocked}
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2.5 rounded-lg border border-emerald-200 bg-white text-lg font-semibold tabular-nums text-[#242824]"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isLocked}
                className="mt-auto w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>Add to Credit (To Get)</span>
              </button>
            </form>
          </section>

          {/* RED BOX: Debit / To Pay */}
          <section className="bg-red-50/40 rounded-xl border-2 border-red-300 p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-red-950">
                    Debit — To Pay
                  </h2>
                  <p className="text-xs text-red-800">
                    Liabilities, supplier dues, loans &amp; expenses
                  </p>
                </div>
              </div>
              <span className="text-sm font-semibold text-red-800 tabular-nums shrink-0">
                {formatINR(totalToPay)}
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (saveEntry(debitType, debitName, debitAmount)) {
                  setDebitName('');
                  setDebitAmount('');
                }
              }}
              className="flex-1 flex flex-col gap-3"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDebitType('supplier_payables')}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-medium border ${
                    debitType === 'supplier_payables'
                      ? 'bg-red-700 text-white border-red-700'
                      : 'bg-white text-red-900 border-red-200'
                  }`}
                >
                  Liability / Due
                </button>
                <button
                  type="button"
                  onClick={() => setDebitType('expenses')}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-medium border ${
                    debitType === 'expenses'
                      ? 'bg-red-700 text-white border-red-700'
                      : 'bg-white text-red-900 border-red-200'
                  }`}
                >
                  Expense (Total or Item)
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-red-950 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={debitName}
                  onChange={(e) => setDebitName(e.target.value)}
                  placeholder={
                    debitType === 'expenses'
                      ? 'e.g. Total Expenses, Shop Rent, Electricity'
                      : 'e.g. Total Liabilities, Supplier Dues, Loan'
                  }
                  className="w-full px-3 py-2.5 rounded-lg border border-red-200 bg-white text-sm text-[#242824]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-red-950 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  disabled={isLocked}
                  value={debitAmount}
                  onChange={(e) => setDebitAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2.5 rounded-lg border border-red-200 bg-white text-lg font-semibold tabular-nums text-[#242824]"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isLocked}
                className="mt-auto w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>Add to Debit (To Pay)</span>
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Recorded List */}
      <section className="bg-white rounded-xl border border-[#E5E5E0] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E5E0]">
          <h2 className="text-base font-semibold text-[#242824]">
            Recorded Entries ({state.financialEntries.length})
          </h2>
        </div>

        <div className="divide-y divide-[#E5E5E0]">
          {state.financialEntries.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#5C635C]">
              No entries recorded yet.
            </p>
          ) : (
            state.financialEntries.map((entry) => {
              const isDebit =
                entry.category === 'supplier_payables' ||
                entry.category === 'loans_liabilities' ||
                entry.category === 'expenses';
              return (
                <div
                  key={entry.id}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-[#FAFAF7]/60"
                >
                  <div className="min-w-0">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border mb-1 ${
                        isDebit
                          ? 'bg-red-50 border-red-200 text-red-800'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      }`}
                    >
                      {isDebit ? 'Debit · To Pay' : 'Credit · To Get'}
                    </span>
                    <p className="text-sm font-medium text-[#242824]">{entry.description}</p>
                    <p className="text-xs text-[#5C635C] mt-0.5">{entry.entryDate}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        isDebit ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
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
  );
}
