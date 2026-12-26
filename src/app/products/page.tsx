'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  FileSpreadsheet,
  Download,
  Pencil,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useStockly } from '@/lib/store';
import { formatINR, formatQuantity, isValidNonNegativeNumber } from '@/lib/currency';
import { exportRowsToExcel } from '@/lib/excel';
import { formatUnitLabel, PRODUCT_UNITS, Product, ProductUnit } from '@/types/stockly';

export default function ProductsPage() {
  const { state, permissions, valuation, upsertProduct } = useStockly();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Form state
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Electrical');
  const [unit, setUnit] = useState<ProductUnit>('pieces');
  const [isCustomUnit, setIsCustomUnit] = useState(false);
  const [customUnit, setCustomUnit] = useState('');
  const [baseUnit, setBaseUnit] = useState<string>('');
  const [unitsPerPack, setUnitsPerPack] = useState<string>('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [assignedToUserId, setAssignedToUserId] = useState('');
  const [formError, setFormError] = useState('');

  const pendingStaffProducts = useMemo(() => {
    const countMap = new Map(state.counts.map((c) => [c.productId, c]));
    return state.products.filter((p) => {
      const cnt = countMap.get(p.id);
      return p.active && cnt?.status === 'needs_review' && cnt.notes?.includes('New product added');
    });
  }, [state.products, state.counts]);

  const categories = useMemo(() => {
    const set = new Set<string>(state.products.map((p) => p.category));
    return ['All', ...Array.from(set).sort()];
  }, [state.products]);

  const rowMap = useMemo(() => {
    const map = new Map(valuation.rows.map((r) => [r.productId, r]));
    return map;
  }, [valuation.rows]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (!p.active) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [state.products, search, categoryFilter]);

  const openAddModal = () => {
    setEditingProduct(null);
    setCode('');
    setName('');
    setCategory('Electrical');
    setUnit('pieces');
    setIsCustomUnit(false);
    setCustomUnit('');
    setBaseUnit('');
    setUnitsPerPack('');
    setPurchasePrice('');
    setSellingPrice('');
    setAssignedToUserId('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setCode(product.code);
    setName(product.name);
    setCategory(product.category);
    const isStandard = PRODUCT_UNITS.some((u) => u.value === product.unit);
    setUnit(isStandard ? product.unit : 'pieces');
    setIsCustomUnit(!isStandard);
    setCustomUnit(isStandard ? '' : product.unit);
    setBaseUnit(product.baseUnit ?? '');
    setUnitsPerPack(product.unitsPerPack ?? '');
    setPurchasePrice(product.purchasePrice);
    setSellingPrice(product.sellingPrice);
    setAssignedToUserId(product.assignedToUserId ?? '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Product name is required.');
      return;
    }
    if (!isValidNonNegativeNumber(purchasePrice) || !isValidNonNegativeNumber(sellingPrice)) {
      setFormError('Please enter valid non-negative purchase and selling prices.');
      return;
    }

    const finalUnit = (isCustomUnit ? customUnit.trim() : unit).trim();
    if (!finalUnit) {
      setFormError('Please select or enter a unit.');
      return;
    }

    const finalCode =
      code.trim() || `ITEM-${String(state.products.length + 1).padStart(3, '0')}`;

    const res = upsertProduct({
      id: editingProduct?.id,
      code: finalCode,
      name,
      category,
      unit: finalUnit,
      baseUnit: baseUnit.trim() || null,
      unitsPerPack: unitsPerPack.trim() || null,
      purchasePrice,
      sellingPrice,
      assignedToUserId: assignedToUserId || null,
    });

    if (!res.ok) {
      setFormError(res.error ?? 'Could not save product.');
      return;
    }
    setModalOpen(false);
  };

  const handleExportProducts = () => {
    const exportRows = filteredProducts.map((p) => {
      const val = rowMap.get(p.id);
      return {
        'Product Code': p.code,
        'Product Name': p.name,
        Category: p.category,
        Unit: p.unit,
        'Purchase Price (INR)': Number(p.purchasePrice),
        'Selling Price (INR)': Number(p.sellingPrice),
        'Last Counted Qty': val?.countedQuantity !== null && val?.countedQuantity !== undefined
          ? Number(val.countedQuantity)
          : '',
        'Stock Value (Purchase Cost)': Number(val?.purchaseValue ?? 0),
      };
    });
    exportRowsToExcel(`stockly-products-${state.session.sessionDate}.xlsx`, 'Products', exportRows);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
            Products
          </h1>
          <p className="text-sm text-[#5C635C] mt-1">
            {filteredProducts.length} products
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportProducts}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E5E5E0] bg-white hover:bg-[#FAFAF7] text-sm font-medium text-[#242824]"
          >
            <Download className="w-4 h-4 text-[#5C635C]" />
            <span>Export Product List</span>
          </button>

          {permissions.canImportExcel && (
            <Link
              href="/products/import"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#245C45] bg-white hover:bg-[#FAFAF7] text-sm font-medium text-[#245C45]"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Import Excel</span>
            </Link>
          )}

          {permissions.canManageProducts && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          )}
        </div>
      </div>

      {/* Admin Notification for New Products Added by Staff */}
      {permissions.canManageProducts && pendingStaffProducts.length > 0 && (
        <section className="bg-amber-50 rounded-xl border border-amber-200 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <h2 className="text-sm font-semibold text-amber-950">
              {pendingStaffProducts.length} New Product{pendingStaffProducts.length > 1 ? 's' : ''} Added by Staff — Needs Details
            </h2>
          </div>
          <div className="divide-y divide-amber-200/70">
            {pendingStaffProducts.map((p) => {
              const val = rowMap.get(p.id);
              return (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#242824]">{p.name}</p>
                    <p className="text-xs text-amber-900">
                      Counted: {formatQuantity(val?.countedQuantity)} · Set unit &amp; prices
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-xs font-medium shrink-0"
                  >
                    Add Details
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Category Filter */}
      <div className="bg-white rounded-xl border border-[#E5E5E0] p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5C635C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name, code, or category..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E5E5E0] bg-[#FAFAF7] text-sm text-[#242824] focus:outline-none focus:ring-2 focus:ring-[#245C45]"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#E5E5E0] bg-[#FAFAF7] text-sm text-[#242824] focus:outline-none focus:ring-2 focus:ring-[#245C45]"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All' ? 'All Categories' : cat}
            </option>
          ))}
        </select>
      </div>

      {/* Product Table */}
      <div className="bg-white rounded-xl border border-[#E5E5E0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E5E0] bg-[#FAFAF7] text-xs font-semibold text-[#5C635C]">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Product Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Unit</th>
                <th className="py-3 px-4 text-right">Purchase Price</th>
                <th className="py-3 px-4 text-right">Selling Price</th>
                <th className="py-3 px-4 text-right">Last Counted</th>
                <th className="py-3 px-4 text-right">Stock Value</th>
                {permissions.canManageProducts && (
                  <th className="py-3 px-4 text-right">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E0] text-sm">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={permissions.canManageProducts ? 9 : 8}
                    className="py-10 text-center text-[#5C635C]"
                  >
                    {state.products.length === 0 ? (
                      <div className="space-y-3">
                        <p>No products yet. Import your Excel/CSV list or add a product.</p>
                        <div className="flex flex-wrap items-center justify-center gap-2.5">
                          {permissions.canImportExcel && (
                            <Link
                              href="/products/import"
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#245C45] text-[#245C45] bg-white hover:bg-[#FAFAF7] text-xs font-medium"
                            >
                              <FileSpreadsheet className="w-4 h-4" />
                              <span>Import from Excel</span>
                            </Link>
                          )}
                          {permissions.canManageProducts && (
                            <button
                              type="button"
                              onClick={openAddModal}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#245C45] text-white text-xs font-medium"
                            >
                              <Plus className="w-4 h-4" />
                              <span>Add Product</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      'No products match your search.'
                    )}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const val = rowMap.get(product.id);
                  const missingPurchase = Number(product.purchasePrice) <= 0;
                  const missingSelling = Number(product.sellingPrice) <= 0;
                  const hasMissingPrice = missingPurchase || missingSelling;
                  return (
                    <tr
                      key={product.id}
                      className={
                        hasMissingPrice
                          ? 'bg-red-50/70 hover:bg-red-50'
                          : 'hover:bg-[#FAFAF7]/70'
                      }
                    >
                      <td className="py-3 px-4 font-medium text-[#5C635C] tabular-nums">
                        {product.code}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#242824]">
                        {product.name}
                      </td>
                      <td className="py-3 px-4 text-[#5C635C]">{product.category}</td>
                      <td className="py-3 px-4 text-[#5C635C]">
                        <span>{formatUnitLabel(product.unit)}</span>
                        {product.unitsPerPack && product.baseUnit && (
                          <span className="block text-[11px] text-[#5C635C]">
                            1 = {product.unitsPerPack} {formatUnitLabel(product.baseUnit)}
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 text-right tabular-nums ${
                          missingPurchase ? 'text-red-700 font-semibold' : 'text-[#242824]'
                        }`}
                      >
                        {missingPurchase ? 'Missing' : formatINR(product.purchasePrice)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right tabular-nums ${
                          missingSelling ? 'text-red-700 font-semibold' : 'text-[#242824]'
                        }`}
                      >
                        {missingSelling ? 'Missing' : formatINR(product.sellingPrice)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#242824]">
                        {formatQuantity(val?.countedQuantity)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#242824]">
                        {formatINR(val?.purchaseValue ?? '0')}
                      </td>
                      {permissions.canManageProducts && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#245C45] hover:underline"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E5E0] w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#242824]">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-[#5C635C] hover:bg-[#FAFAF7]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!editingProduct && permissions.canImportExcel && (
              <div className="p-3 rounded-lg bg-[#FAFAF7] border border-[#E5E5E0] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#5C635C]">Have a spreadsheet list?</span>
                <Link
                  href="/products/import"
                  className="inline-flex items-center gap-1.5 font-medium text-[#245C45] hover:underline"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Import from Excel</span>
                </Link>
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C635C] mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. 1.5 sq mm Copper Wire Roll"
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C635C] mb-1">
                    Product Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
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
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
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
                    value={isCustomUnit ? '__custom__' : unit}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setIsCustomUnit(true);
                      } else {
                        setIsCustomUnit(false);
                        setUnit(e.target.value);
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
                  {isCustomUnit && (
                    <input
                      type="text"
                      value={customUnit}
                      onChange={(e) => setCustomUnit(e.target.value)}
                      placeholder="e.g. Drum, Sheet, Spool"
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
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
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
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                    required
                  />
                </div>
              </div>

              {/* Optional Pack-to-Unit Conversion */}
              <div className="p-3 rounded-lg bg-[#FAFAF7] border border-[#E5E5E0] space-y-2">
                <p className="text-xs font-medium text-[#242824]">
                  Pack-to-Unit Conversion (Optional — e.g. Wire Rolls or Pipe Lengths)
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#5C635C] mb-1">
                      Units per {isCustomUnit ? customUnit || 'pack' : unit}
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={unitsPerPack}
                      onChange={(e) => setUnitsPerPack(e.target.value)}
                      placeholder="e.g. 90"
                      className="w-full px-3 py-1.5 rounded-lg border border-[#E5E5E0] bg-white text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5C635C] mb-1">
                      Base unit (e.g. metres, pieces)
                    </label>
                    <select
                      value={baseUnit}
                      onChange={(e) => setBaseUnit(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-[#E5E5E0] bg-white text-sm"
                    >
                      <option value="">None</option>
                      {PRODUCT_UNITS.map((u) => (
                        <option key={u.value} value={u.value}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C635C] mb-1">
                  Assign to Counter (Optional)
                </label>
                <select
                  value={assignedToUserId}
                  onChange={(e) => setAssignedToUserId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm bg-white"
                >
                  <option value="">Unassigned (Any counter)</option>
                  {state.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E5E5E0] text-sm font-medium text-[#242824]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-sm font-medium"
                >
                  {editingProduct ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
