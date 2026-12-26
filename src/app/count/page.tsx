'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Flag,
  Lock,
  Check,
  X,
  Plus,
} from 'lucide-react';
import { useStockly } from '@/lib/store';
import { formatINR, formatQuantity, isValidNonNegativeNumber } from '@/lib/currency';
import { CountStatus, formatUnitLabel, PRODUCT_UNITS } from '@/types/stockly';
import Decimal from 'decimal.js';

type FilterTab = 'uncounted' | 'counted';

export default function CountStockPage() {
  const {
    state,
    currentUser,
    permissions,
    valuation,
    submitCount,
    decideCorrection,
    upsertProduct,
  } = useStockly();

  const [filterTab, setFilterTab] = useState<FilterTab>('uncounted');
  const [search, setSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [quantityInput, setQuantityInput] = useState<string>('');
  const [subUnitInput, setSubUnitInput] = useState<string>('');
  const [notesInput, setNotesInput] = useState<string>('');
  const [correctionReason, setCorrectionReason] = useState<string>('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  // Quick Add New Product while counting
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Electrical');
  const [newUnit, setNewUnit] = useState('pieces');
  const [newIsCustomUnit, setNewIsCustomUnit] = useState(false);
  const [newCustomUnit, setNewCustomUnit] = useState('');
  const [newPurchasePrice, setNewPurchasePrice] = useState('');
  const [newSellingPrice, setNewSellingPrice] = useState('');
  const [newInitialQty, setNewInitialQty] = useState('');
  const [newFormError, setNewFormError] = useState('');

  const openQuickAdd = (prefillName = '') => {
    setNewCode('');
    setNewName(prefillName);
    setNewCategory('Electrical');
    setNewUnit('pieces');
    setNewIsCustomUnit(false);
    setNewCustomUnit('');
    setNewPurchasePrice('');
    setNewSellingPrice('');
    setNewInitialQty('');
    setNewFormError('');
    setAddModalOpen(true);
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNewFormError('');

    const isCounterOnly = !permissions.canManageProducts;
    const finalUnit = isCounterOnly
      ? 'pieces'
      : (newIsCustomUnit ? newCustomUnit.trim() : newUnit).trim();

    if (!newName.trim() || !finalUnit) {
      setNewFormError('Product name is required.');
      return;
    }

    if (isCounterOnly && !isValidNonNegativeNumber(newInitialQty)) {
      setNewFormError('Please enter the counted quantity.');
      return;
    }

    const purchase = isCounterOnly ? '0' : newPurchasePrice;
    const selling = isCounterOnly ? '0' : newSellingPrice;

    if (!isValidNonNegativeNumber(purchase) || !isValidNonNegativeNumber(selling)) {
      setNewFormError('Please enter valid non-negative purchase and selling prices.');
      return;
    }
    if (newInitialQty.trim() !== '' && !isValidNonNegativeNumber(newInitialQty)) {
      setNewFormError('Counted quantity must be a valid non-negative number.');
      return;
    }

    const finalCode =
      newCode.trim() || `ITEM-${String(state.products.length + 1).padStart(3, '0')}`;

    const res = upsertProduct({
      code: finalCode,
      name: newName,
      category: isCounterOnly ? 'New (From Count)' : newCategory,
      unit: finalUnit,
      purchasePrice: purchase,
      sellingPrice: selling,
      assignedToUserId: currentUser.id,
      initialQuantity: newInitialQty.trim() || undefined,
    });

    if (!res.ok) {
      setNewFormError(res.error ?? 'Could not add product.');
      return;
    }

    setAddModalOpen(false);
    setSearch('');
    setFeedback({
      type: 'success',
      message: isCounterOnly
        ? `Sent "${newName.trim()}" (${newInitialQty.trim()}) to Admin for details.`
        : newInitialQty.trim()
        ? `Added "${newName.trim()}" and saved count: ${newInitialQty.trim()} ${formatUnitLabel(finalUnit)}.`
        : `Added "${newName.trim()}". You can now enter its count.`,
    });
  };

  const countMap = useMemo(
    () => new Map(state.counts.map((c) => [c.productId, c])),
    [state.counts]
  );

  const assignedProducts = useMemo(
    () =>
      state.products.filter(
        (p) =>
          p.active &&
          (p.assignedToUserId === currentUser.id ||
            currentUser.assignedCategories.includes(p.category))
      ),
    [state.products, currentUser]
  );

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products
      .filter((p) => p.active)
      .filter((p) => {
        const cnt = countMap.get(p.id);
        const status: CountStatus = cnt?.status ?? 'pending';
        if (filterTab === 'uncounted' && status !== 'pending') return false;
        if (filterTab === 'counted' && status === 'pending') return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      });
  }, [filterTab, state.products, countMap, search]);

  // Select first uncounted product by default
  useEffect(() => {
    if (selectedProductId && state.products.some((p) => p.id === selectedProductId)) {
      return;
    }
    const firstPending =
      state.products.find((p) => p.active && (countMap.get(p.id)?.status ?? 'pending') === 'pending') ??
      state.products.find((p) => p.active);
    if (firstPending) {
      setSelectedProductId(firstPending.id);
    }
  }, [selectedProductId, state.products, countMap]);

  const selectedProduct = useMemo(
    () => state.products.find((p) => p.id === selectedProductId) ?? null,
    [state.products, selectedProductId]
  );

  const selectedCount = selectedProduct ? countMap.get(selectedProduct.id) ?? null : null;

  // Sync input when switching product
  useEffect(() => {
    if (!selectedProduct) return;
    const cnt = countMap.get(selectedProduct.id);
    setQuantityInput(cnt?.countedQuantity ?? '');
    setSubUnitInput('');
    setNotesInput(cnt?.notes ?? '');
    setCorrectionReason('');
  }, [selectedProductId]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectProduct = (productId: string) => {
    setSelectedProductId(productId);
    setFeedback(null);
  };

  const findNextProductId = (currentId: string): string | null => {
    const pool = state.products.filter((p) => p.active);
    const currentIdx = pool.findIndex((p) => p.id === currentId);
    // Prefer next pending product after current
    for (let i = 1; i <= pool.length; i++) {
      const candidate = pool[(currentIdx + i) % pool.length];
      if (candidate.id !== currentId && (countMap.get(candidate.id)?.status ?? 'pending') === 'pending') {
        return candidate.id;
      }
    }
    // Otherwise just next item in pool
    if (pool.length > 1) {
      return pool[(currentIdx + 1) % pool.length].id;
    }
    return null;
  };

  const handleSave = (moveToNext: boolean, markNeedsReview = false) => {
    if (!selectedProduct) return;
    setFeedback(null);

    const res = submitCount({
      productId: selectedProduct.id,
      quantity: quantityInput,
      expectedVersion: selectedCount?.version,
      markNeedsReview,
      notes: notesInput,
      reason: correctionReason,
    });

    if (!res.ok) {
      setFeedback({
        type: res.conflict ? 'warning' : 'error',
        message: res.error ?? 'Could not save count.',
      });
      return;
    }

    if (res.requiresApproval) {
      setFeedback({
        type: 'warning',
        message: `Correction for "${selectedProduct.name}" submitted for Supervisor / Owner approval.`,
      });
    } else {
      setFeedback({
        type: 'success',
        message: `Saved ${selectedProduct.name}: ${quantityInput.trim()} ${selectedProduct.unit}.`,
      });
    }

    if (moveToNext) {
      const nextId = findNextProductId(selectedProduct.id);
      if (nextId) {
        setSelectedProductId(nextId);
      }
    }
  };

  const pendingCorrections = state.corrections.filter((c) => c.status === 'pending');
  const isLocked = state.session.status === 'locked';
  const isPostSubmissionCounterEdit =
    selectedCount?.status === 'counted' && !permissions.canEditAnyCountDirectly;

  return (
    <div className="space-y-5">
      {/* Header + Progress */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
            Count Stock
          </h1>
          <p className="text-sm text-[#5C635C] mt-0.5">
            {valuation.summary.countedProducts} of {valuation.summary.totalProducts} counted ·{' '}
            <span className="font-medium text-[#242824]">
              {valuation.summary.remainingProducts} remaining
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-xs text-[#5C635C] block">Progress</span>
            <span className="text-base font-semibold text-[#245C45] tabular-nums">
              {valuation.summary.completionPercent}%
            </span>
          </div>
          <div className="w-28 h-2.5 rounded-full bg-white border border-[#E5E5E0] overflow-hidden">
            <div
              className="h-full bg-[#245C45]"
              style={{ width: `${valuation.summary.completionPercent}%` }}
            />
          </div>
        </div>
      </div>

      {isLocked && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-900">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            This stock-taking session is locked. Counts cannot be modified.
          </span>
        </div>
      )}

      {/* Main Mobile-First Layout: Active Counting Card + Product Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Active Product Counting Card */}
        <section className="lg:col-span-6 bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-5">
          {feedback && (
            <div
              role="status"
              className={`p-3 rounded-lg border text-xs font-medium flex items-start gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : feedback.type === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {selectedProduct ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block text-xs font-medium text-[#5C635C] tabular-nums">
                    {selectedProduct.code} · {selectedProduct.category}
                  </span>
                  <h2 className="text-xl font-semibold text-[#242824] mt-1">
                    {selectedProduct.name}
                  </h2>
                </div>
                <StatusBadge status={selectedCount?.status ?? 'pending'} />
              </div>

              {/* Price & Unit Strip */}
              <div className="grid grid-cols-3 gap-2.5 p-3 rounded-lg bg-[#FAFAF7] border border-[#E5E5E0]">
                <div>
                  <span className="block text-[11px] text-[#5C635C]">Unit</span>
                  <span className="text-sm font-semibold text-[#242824]">
                    {formatUnitLabel(selectedProduct.unit)}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-[#5C635C]">Purchase</span>
                  <span className="text-sm font-semibold text-[#242824] tabular-nums">
                    {formatINR(selectedProduct.purchasePrice)}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-[#5C635C]">Selling</span>
                  <span className="text-sm font-semibold text-[#245C45] tabular-nums">
                    {formatINR(selectedProduct.sellingPrice)}
                  </span>
                </div>
              </div>

              {/* Large Mobile-Friendly Quantity Input (Calculator Feel) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="counted-qty-input"
                    className="text-sm font-medium text-[#242824]"
                  >
                    Counted Quantity
                  </label>
                  <span className="px-2.5 py-0.5 rounded-md bg-[#FAFAF7] border border-[#E5E5E0] text-xs font-semibold text-[#245C45]">
                    {formatUnitLabel(selectedProduct.unit)}
                  </span>
                </div>
                <input
                  id="counted-qty-input"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  disabled={isLocked}
                  value={quantityInput}
                  onChange={(e) => {
                    setQuantityInput(e.target.value);
                    setSubUnitInput('');
                  }}
                  placeholder="0"
                  className="w-full px-4 py-4 text-3xl font-semibold tabular-nums rounded-xl border-2 border-[#E5E5E0] bg-[#FAFAF7] text-[#242824] focus:outline-none focus:border-[#245C45] focus:bg-white"
                />

                {/* Quick-tap calculator steppers for mobile */}
                <div className="grid grid-cols-4 gap-2 mt-2.5">
                  {[-1, 1, 5, 10].map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        const current = isValidNonNegativeNumber(quantityInput)
                          ? new Decimal(quantityInput)
                          : new Decimal(0);
                        const next = Decimal.max(0, current.plus(delta));
                        setQuantityInput(next.toString());
                        setSubUnitInput('');
                      }}
                      className="py-2.5 rounded-lg border border-[#E5E5E0] bg-[#FAFAF7] hover:bg-white active:bg-[#E5E5E0]/40 text-sm font-semibold tabular-nums text-[#242824] disabled:opacity-50"
                    >
                      {delta > 0 ? `+${delta}` : delta}
                    </button>
                  ))}
                </div>

                {selectedProduct.unitsPerPack && selectedProduct.baseUnit && (
                  <div className="mt-2.5 p-3 rounded-lg bg-[#FAFAF7] border border-[#E5E5E0] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#5C635C]">
                        Pack conversion: 1 {formatUnitLabel(selectedProduct.unit)} ={' '}
                        <strong className="text-[#242824]">
                          {selectedProduct.unitsPerPack} {formatUnitLabel(selectedProduct.baseUnit)}
                        </strong>
                      </span>
                      {isValidNonNegativeNumber(quantityInput) && (
                        <span className="font-semibold text-[#245C45] tabular-nums">
                          = {new Decimal(quantityInput).mul(selectedProduct.unitsPerPack).toDecimalPlaces(3).toString()}{' '}
                          {formatUnitLabel(selectedProduct.baseUnit)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        disabled={isLocked}
                        value={subUnitInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSubUnitInput(val);
                          if (isValidNonNegativeNumber(val) && Number(selectedProduct.unitsPerPack) > 0) {
                            const converted = new Decimal(val)
                              .div(selectedProduct.unitsPerPack!)
                              .toDecimalPlaces(3)
                              .toString();
                            setQuantityInput(converted);
                          }
                        }}
                        placeholder={`Or enter in ${formatUnitLabel(selectedProduct.baseUnit)} to auto-convert`}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[#E5E5E0] bg-white text-xs tabular-nums"
                      />
                    </div>
                  </div>
                )}

                {selectedCount?.countedByName && (
                  <p className="text-xs text-[#5C635C] mt-1.5">
                    Last recorded by {selectedCount.countedByName}
                  </p>
                )}
              </div>

              {isPostSubmissionCounterEdit && (
                <div>
                  <label className="block text-xs font-medium text-amber-800 mb-1">
                    Reason for Correction (Requires Supervisor/Owner Approval)
                  </label>
                  <input
                    type="text"
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                    placeholder="e.g. Found 2 more boxes on top shelf"
                    className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-amber-50/50 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#5C635C] mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="e.g. Damaged pack or backroom stock"
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => handleSave(true, false)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#245C45] hover:bg-[#1D4B38] disabled:opacity-50 text-white text-base font-medium transition-colors"
                >
                  <span>
                    {isPostSubmissionCounterEdit ? 'Submit Correction' : 'Save & Next'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => handleSave(false, true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 text-sm font-medium"
                >
                  <Flag className="w-4 h-4" />
                  <span>Flag for Review</span>
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#5C635C]">No products available to count.</p>
          )}
        </section>

        {/* Product List & Correction Approvals */}
        <section className="lg:col-span-6 space-y-4">
          {/* Supervisor/Owner Pending Corrections */}
          {permissions.canApproveCorrections && pendingCorrections.length > 0 && (
            <div className="bg-white rounded-xl border border-amber-200 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <h2 className="text-sm font-semibold text-[#242824]">
                  Pending Correction Approvals ({pendingCorrections.length})
                </h2>
              </div>
              <div className="space-y-2.5">
                {pendingCorrections.map((corr) => (
                  <div
                    key={corr.id}
                    className="p-3 rounded-lg bg-[#FAFAF7] border border-[#E5E5E0] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#242824]">
                        {corr.productName}
                      </p>
                      <p className="text-xs text-[#5C635C]">
                        {corr.previousQuantity ?? '—'} →{' '}
                        <span className="font-semibold text-[#242824]">
                          {corr.requestedQuantity}
                        </span>{' '}
                        · By {corr.requestedByName}
                      </p>
                      <p className="text-xs text-[#5C635C] italic mt-0.5">
                        &ldquo;{corr.reason}&rdquo;
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => decideCorrection(corr.id, 'approved')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#245C45] text-white text-xs font-medium"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => decideCorrection(corr.id, 'rejected')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E5E0] bg-white text-[#242824] text-xs font-medium"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Filter & Search Queue */}
          <div className="bg-white rounded-xl border border-[#E5E5E0] p-4 space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#5C635C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search product name or code..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E5E5E0] bg-[#FAFAF7] text-sm focus:outline-none focus:ring-2 focus:ring-[#245C45]"
                />
              </div>
              {permissions.canAddMissingProductWhileCounting && !isLocked && (
                <button
                  type="button"
                  onClick={() => openQuickAdd(search.trim())}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-xs font-medium shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Product</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'uncounted', label: `Uncounted (${valuation.summary.remainingProducts})` },
                  { id: 'counted', label: `Counted (${valuation.summary.countedProducts})` },
                ] as { id: FilterTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    filterTab === tab.id
                      ? 'bg-[#245C45] text-white'
                      : 'bg-[#FAFAF7] text-[#5C635C] hover:text-[#242824]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <ul className="divide-y divide-[#E5E5E0] max-h-[420px] overflow-y-auto">
              {filteredList.length === 0 ? (
                <li className="py-8 text-center text-sm text-[#5C635C] space-y-3">
                  <p>No products in this view.</p>
                  {permissions.canAddMissingProductWhileCounting && !isLocked && (
                    <button
                      type="button"
                      onClick={() => openQuickAdd(search.trim())}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#245C45] text-[#245C45] hover:bg-[#FAFAF7] text-xs font-medium"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {search.trim()
                          ? `Add "${search.trim()}" as New Product`
                          : 'Add New Product'}
                      </span>
                    </button>
                  )}
                </li>
              ) : (
                filteredList.map((product) => {
                  const cnt = countMap.get(product.id);
                  const status: CountStatus = cnt?.status ?? 'pending';
                  const isSelected = product.id === selectedProductId;

                  return (
                    <li key={product.id}>
                      <button
                        type="button"
                        onClick={() => selectProduct(product.id)}
                        className={`w-full text-left py-3 px-2.5 rounded-lg flex items-center justify-between gap-3 transition-colors ${
                          isSelected ? 'bg-emerald-50/70' : 'hover:bg-[#FAFAF7]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#242824] truncate">
                            {product.name}
                          </p>
                          <p className="text-xs text-[#5C635C]">
                            {product.code} · {product.unit}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          {cnt?.countedQuantity !== null && cnt?.countedQuantity !== undefined && (
                            <span className="text-sm font-semibold tabular-nums text-[#242824]">
                              {formatQuantity(cnt.countedQuantity)}
                            </span>
                          )}
                          <StatusBadge status={status} />
                        </div>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </section>
      </div>

      {/* Quick Add New Product Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E5E0] w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#242824]">
                Add New Product While Counting
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1 rounded-lg text-[#5C635C] hover:bg-[#FAFAF7]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {newFormError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {newFormError}
              </div>
            )}

            <form onSubmit={handleQuickAddSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#5C635C] mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. 1.5 sq mm Copper Wire Roll"
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                  required
                />
              </div>

              {permissions.canManageProducts && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5C635C] mb-1">
                        Product Code (Optional)
                      </label>
                      <input
                        type="text"
                        value={newCode}
                        onChange={(e) => setNewCode(e.target.value)}
                        placeholder="Auto-generated if blank"
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5C635C] mb-1">
                        Category
                      </label>
                      <input
                        type="text"
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value)}
                        placeholder="e.g. Electrical, Plumbing"
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5C635C] mb-1">
                        Unit
                      </label>
                      <select
                        value={newIsCustomUnit ? '__custom__' : newUnit}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setNewIsCustomUnit(true);
                          } else {
                            setNewIsCustomUnit(false);
                            setNewUnit(e.target.value);
                          }
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm bg-white"
                      >
                        {PRODUCT_UNITS.map((u) => (
                          <option key={u.value} value={u.value}>
                            {u.label}
                          </option>
                        ))}
                        <option value="__custom__">+ Custom unit...</option>
                      </select>
                      {newIsCustomUnit && (
                        <input
                          type="text"
                          value={newCustomUnit}
                          onChange={(e) => setNewCustomUnit(e.target.value)}
                          placeholder="Custom unit"
                          className="mt-2 w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                          required
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5C635C] mb-1">
                        Purchase Price (₹) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={newPurchasePrice}
                        onChange={(e) => setNewPurchasePrice(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5C635C] mb-1">
                        Selling Price (₹) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={newSellingPrice}
                        onChange={(e) => setNewSellingPrice(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                        required
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-[#242824] mb-1">
                  Counted Quantity {!permissions.canManageProducts ? '*' : '(Optional)'}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={newInitialQty}
                  onChange={(e) => setNewInitialQty(e.target.value)}
                  placeholder="Enter count"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5E5E0] bg-[#FAFAF7] text-base font-semibold tabular-nums"
                  required={!permissions.canManageProducts}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E5E5E0] text-sm font-medium text-[#242824]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-sm font-medium"
                >
                  {newInitialQty.trim() ? 'Add Product & Save Count' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: CountStatus }) {
  if (status === 'counted') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
        Counted
      </span>
    );
  }
  if (status === 'needs_review') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
        Needs Review
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#FAFAF7] text-[#5C635C] border border-[#E5E5E0]">
      Pending
    </span>
  );
}
