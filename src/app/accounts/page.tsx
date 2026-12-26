'use client';

import React, { useState } from 'react';
import { Plus, Trash2, Info, Lock, ListPlus, Calculator } from 'lucide-react';
import { useStockly } from '@/lib/store';
import { formatINR } from '@/lib/currency';
import { FINANCIAL_CATEGORIES, FinancialCategory } from '@/types/stockly';
import Decimal from 'decimal.js';

export default function ShopAccountsPage() {
  const { state, permissions, valuation, addFinancialEntry, deleteFinancialEntry } = useStockly();
  const { summary } = valuation;

  // Quick Totals Mode for Debits, Credits/Liabilities, Cash/Bank
  const [quickDebitTotal, setQuickDebitTotal] = useState('');
  const [quickCreditTotal, setQuickCreditTotal] = useState('');
  const [quickCashTotal, setQuickCashTotal] = useState('');

  // Expenses: Total first, with button to switch to One-by-One
  const [expenseMode, setExpenseMode] = useState<'total' | 'itemized'>('total');
  const [expenseTotalAmount, setExpenseTotalAmount] = useState('');
  const [expenseItemName, setExpenseItemName] = useState('');
  const [expenseItemAmount, setExpenseItemAmount] = useState('');

  // General entry fallback
  const [category, setCategory] = useState<FinancialCategory>('other_assets');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [entryDate, setEntryDate] = useState(state.session.sessionDate);
  const [notes, setNotes] = useState('');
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

  const saveEntry = (cat: FinancialCategory, desc: string, amtStr: string, noteStr?: string) => {
    setFeedback(null);
    try {
      const d = new Decimal(amtStr.trim());
      if (!d.isFinite() || (cat !== 'adjustments' && d.lt(0))) {
        setFeedback({ type: 'error', message: 'Please enter a valid non-negative amount.' });
        return false;
      }
      const res = addFinancialEntry({
        category: cat,
        description: desc,
        amount: d.toFixed(2),
        entryDate,
        notes: noteStr,
      });
      if (!res.ok) {
        setFeedback({ type: 'error', message: res.error ?? 'Could not save entry.' });
        return false;
      }
      setFeedback({ type: 'success', message: `Saved ${desc}: ${formatINR(d)}` });
      return true;
    } catch {
      setFeedback({ type: 'error', message: 'Please enter a valid numeric amount.' });
      return false;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
          Shop Accounts
        </h1>
        <p className="text-sm text-[#5C635C] mt-1">
          Enter total debits, total credits/liabilities, cash, and expenses after counting.
        </p>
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
          <p className="text-[11px] text-[#5C635C] mt-1">Assets minus liabilities &amp; expenses</p>
        </div>
      </section>

      <div className="p-3.5 rounded-xl bg-white border border-[#E5E5E0] flex items-start gap-2.5 text-xs text-[#5C635C]">
        <Info className="w-4 h-4 text-[#245C45] shrink-0 mt-0.5" />
        <span>
          <strong>Note:</strong> Stock value, estimated selling value, and net financial position are separate figures. Net financial position is not automatically profit.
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

      {permissions.canManageFinancials && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Quick Totals: Debits, Credits/Liabilities, Cash */}
          <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#242824]">
                Totals: Debits, Credits &amp; Cash
              </h2>
              {isLocked && (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-800">
                  <Lock className="w-3.5 h-3.5" /> Locked
                </span>
              )}
            </div>

            {/* Total Debits (Receivables) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#242824]">
                Total Debits / Money Customers Owe Shop (₹)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={isLocked}
                  value={quickDebitTotal}
                  onChange={(e) => setQuickDebitTotal(e.target.value)}
                  placeholder="Enter total debits"
                  className="flex-1 px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                />
                <button
                  type="button"
                  disabled={isLocked || !quickDebitTotal.trim()}
                  onClick={() => {
                    if (saveEntry('receivables', 'Total Customer Debits (Receivables)', quickDebitTotal)) {
                      setQuickDebitTotal('');
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] disabled:opacity-50 text-white text-xs font-medium"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Total Credits / Liabilities */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#242824]">
                Total Credits / Liabilities &amp; Supplier Dues (₹)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={isLocked}
                  value={quickCreditTotal}
                  onChange={(e) => setQuickCreditTotal(e.target.value)}
                  placeholder="Enter total liabilities"
                  className="flex-1 px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                />
                <button
                  type="button"
                  disabled={isLocked || !quickCreditTotal.trim()}
                  onClick={() => {
                    if (saveEntry('supplier_payables', 'Total Credits & Liabilities', quickCreditTotal)) {
                      setQuickCreditTotal('');
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] disabled:opacity-50 text-white text-xs font-medium"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Cash & Bank Balance */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#242824]">
                Cash &amp; Bank Balance (₹)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={isLocked}
                  value={quickCashTotal}
                  onChange={(e) => setQuickCashTotal(e.target.value)}
                  placeholder="Enter total cash & bank"
                  className="flex-1 px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                />
                <button
                  type="button"
                  disabled={isLocked || !quickCashTotal.trim()}
                  onClick={() => {
                    if (saveEntry('cash', 'Cash & Bank Balance', quickCashTotal)) {
                      setQuickCashTotal('');
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] disabled:opacity-50 text-white text-xs font-medium"
                >
                  Save
                </button>
              </div>
            </div>
          </section>

          {/* Expenses: Total First, with Button to Switch to One-by-One */}
          <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#242824]">
                Shop Expenses
              </h2>
              <button
                type="button"
                onClick={() => setExpenseMode(expenseMode === 'total' ? 'itemized' : 'total')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#245C45] text-[#245C45] hover:bg-[#FAFAF7] text-xs font-medium"
              >
                {expenseMode === 'total' ? (
                  <>
                    <ListPlus className="w-3.5 h-3.5" />
                    <span>Enter One by One</span>
                  </>
                ) : (
                  <>
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Enter as Single Total</span>
                  </>
                )}
              </button>
            </div>

            {expenseMode === 'total' ? (
              <div className="space-y-3">
                <p className="text-xs text-[#5C635C]">
                  Enter your total shop expenses directly, or tap &ldquo;Enter One by One&rdquo; to list rent, electricity, wages, etc. separately.
                </p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={isLocked}
                    value={expenseTotalAmount}
                    onChange={(e) => setExpenseTotalAmount(e.target.value)}
                    placeholder="Total expenses (₹)"
                    className="flex-1 px-3 py-2.5 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={isLocked || !expenseTotalAmount.trim()}
                    onClick={() => {
                      if (saveEntry('expenses', 'Total Shop Expenses', expenseTotalAmount)) {
                        setExpenseTotalAmount('');
                      }
                    }}
                    className="px-4 py-2.5 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] disabled:opacity-50 text-white text-xs font-medium"
                  >
                    Save Total
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#5C635C]">
                  Add each expense one by one. Stockly totals them automatically.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    disabled={isLocked}
                    value={expenseItemName}
                    onChange={(e) => setExpenseItemName(e.target.value)}
                    placeholder="e.g. Shop Rent, Electricity"
                    className="px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={isLocked}
                      value={expenseItemAmount}
                      onChange={(e) => setExpenseItemAmount(e.target.value)}
                      placeholder="Amount (₹)"
                      className="flex-1 px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={isLocked || !expenseItemName.trim() || !expenseItemAmount.trim()}
                      onClick={() => {
                        if (saveEntry('expenses', expenseItemName.trim(), expenseItemAmount)) {
                          setExpenseItemName('');
                          setExpenseItemAmount('');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] disabled:opacity-50 text-white text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[#E5E5E0] flex items-center justify-between text-xs">
              <span className="text-[#5C635C]">Recorded Expenses Total</span>
              <span className="font-semibold tabular-nums text-[#242824]">
                {formatINR(summary.expenses)}
              </span>
            </div>
          </section>
        </div>
      )}

      {/* Optional Other Entry + Recorded List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {permissions.canManageFinancials && (
          <section className="lg:col-span-5 bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-3.5">
            <h2 className="text-sm font-semibold text-[#242824]">
              Other Balance / Adjustment
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!description.trim()) return;
                if (saveEntry(category, description.trim(), amount, notes)) {
                  setDescription('');
                  setAmount('');
                  setNotes('');
                }
              }}
              className="space-y-3"
            >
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
              <input
                type="text"
                disabled={isLocked}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description"
                className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                required
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="0.01"
                  disabled={isLocked}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Amount (₹)"
                  className="px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                  required
                />
                <input
                  type="date"
                  disabled={isLocked}
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isLocked}
                className="w-full py-2 rounded-lg border border-[#245C45] text-[#245C45] hover:bg-[#FAFAF7] disabled:opacity-50 text-sm font-medium"
              >
                Save Entry
              </button>
            </form>
          </section>
        )}

        <section
          className={`${
            permissions.canManageFinancials ? 'lg:col-span-7' : 'lg:col-span-12'
          } bg-white rounded-xl border border-[#E5E5E0] overflow-hidden`}
        >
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
                      <p className="text-sm font-medium text-[#242824]">{entry.description}</p>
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
