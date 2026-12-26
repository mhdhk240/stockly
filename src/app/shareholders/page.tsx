'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, X, Phone, Mail, MapPin, CreditCard } from 'lucide-react';
import { useStockly } from '@/lib/store';
import { formatINR, isValidNonNegativeNumber } from '@/lib/currency';
import { Shareholder } from '@/types/stockly';
import Decimal from 'decimal.js';

export default function ShareholdersPage() {
  const { state, permissions, valuation, updateShareholders } = useStockly();
  const { summary } = valuation;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Shareholder | null>(null);

  const [name, setName] = useState('');
  const [ownershipPercent, setOwnershipPercent] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [approvedDistribution, setApprovedDistribution] = useState('0');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const netAssets = useMemo(
    () => new Decimal(summary.netBusinessAssets),
    [summary.netBusinessAssets]
  );

  const totalZakat = useMemo(
    () => Decimal.max(0, netAssets).mul('0.025').toDecimalPlaces(2),
    [netAssets]
  );

  const totalPercent = useMemo(
    () =>
      state.shareholders.reduce(
        (acc, s) => acc.plus(new Decimal(s.ownershipPercent || 0)),
        new Decimal(0)
      ),
    [state.shareholders]
  );

  if (!permissions.canViewFinancials) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E5E0] p-6 space-y-2">
        <h1 className="text-xl font-semibold text-[#242824]">Shareholders</h1>
        <p className="text-sm text-[#5C635C]">
          Restricted to Shop Owner and Supervisor.
        </p>
      </div>
    );
  }

  const openAdd = () => {
    setEditing(null);
    setName('');
    setOwnershipPercent('');
    setPhone('');
    setEmail('');
    setAddress('');
    setIdNumber('');
    setApprovedDistribution('0');
    setNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (s: Shareholder) => {
    setEditing(s);
    setName(s.name);
    setOwnershipPercent(s.ownershipPercent);
    setPhone(s.phone ?? '');
    setEmail(s.email ?? '');
    setAddress(s.address ?? '');
    setIdNumber(s.idNumber ?? '');
    setApprovedDistribution(s.approvedDistribution);
    setNotes(s.notes ?? '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('Shareholder name is required.');
      return;
    }
    if (!isValidNonNegativeNumber(ownershipPercent) || Number(ownershipPercent) > 100) {
      setFormError('Ownership percentage must be between 0 and 100.');
      return;
    }
    if (!isValidNonNegativeNumber(approvedDistribution || '0')) {
      setFormError('Approved distribution must be a valid non-negative amount.');
      return;
    }

    const nextItem: Shareholder = {
      id: editing ? editing.id : `sh-${Date.now()}`,
      name: name.trim(),
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      address: address.trim() || undefined,
      idNumber: idNumber.trim() || undefined,
      ownershipPercent: new Decimal(ownershipPercent).toFixed(2),
      approvedDistribution: new Decimal(approvedDistribution || '0').toFixed(2),
      notes: notes.trim() || undefined,
    };

    const nextList = editing
      ? state.shareholders.map((s) => (s.id === editing.id ? nextItem : s))
      : [...state.shareholders, nextItem];

    updateShareholders(nextList);
    setModalOpen(false);
  };

  const handleDelete = (id: string) => {
    updateShareholders(state.shareholders.filter((s) => s.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
          Shareholders
        </h1>

        {permissions.canManageShareholders && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>Add Shareholder</span>
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">Net Financial Position</p>
          <p className="text-2xl font-semibold text-[#242824] tabular-nums mt-1.5">
            {formatINR(netAssets)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#245C45]/30 p-5">
          <p className="text-xs font-medium text-[#245C45]">Total Zakat (2.5%)</p>
          <p className="text-2xl font-semibold text-[#245C45] tabular-nums mt-1.5">
            {formatINR(totalZakat)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E5E0] p-5">
          <p className="text-xs font-medium text-[#5C635C]">Ownership Allocated</p>
          <p
            className={`text-2xl font-semibold tabular-nums mt-1.5 ${
              totalPercent.eq(100) ? 'text-[#242824]' : 'text-amber-700'
            }`}
          >
            {totalPercent.toFixed(2)}%
          </p>
        </div>
      </section>

      {/* Shareholders List */}
      {state.shareholders.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E5E5E0] p-10 text-center space-y-3">
          <p className="text-sm text-[#5C635C]">No shareholders added yet.</p>
          {permissions.canManageShareholders && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#245C45] text-white text-xs font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>Add Shareholder</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.shareholders.map((s) => {
            const shareRatio = new Decimal(s.ownershipPercent).div(100);
            const netShare = netAssets.mul(shareRatio).toDecimalPlaces(2);
            const zakatShare = Decimal.max(0, netShare).mul('0.025').toDecimalPlaces(2);

            return (
              <section
                key={s.id}
                className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#242824]">
                      {s.name}
                    </h2>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-[#245C45] border border-emerald-200 tabular-nums">
                      {s.ownershipPercent}% Share
                    </span>
                  </div>

                  {permissions.canManageShareholders && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        aria-label={`Edit ${s.name}`}
                        className="p-1.5 rounded-lg text-[#5C635C] hover:text-[#242824] hover:bg-[#FAFAF7]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(s.id)}
                        aria-label={`Delete ${s.name}`}
                        className="p-1.5 rounded-lg text-[#5C635C] hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Personal Details */}
                {(s.phone || s.email || s.address || s.idNumber) && (
                  <div className="space-y-1.5 text-xs text-[#5C635C] pt-1 border-t border-[#E5E5E0]">
                    {s.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span>{s.phone}</span>
                      </div>
                    )}
                    {s.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>{s.email}</span>
                      </div>
                    )}
                    {s.address && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>{s.address}</span>
                      </div>
                    )}
                    {s.idNumber && (
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-3.5 h-3.5 shrink-0" />
                        <span>{s.idNumber}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Share & Zakat 2.5% */}
                <div className="grid grid-cols-3 gap-2.5 p-3 rounded-lg bg-[#FAFAF7] border border-[#E5E5E0]">
                  <div>
                    <span className="block text-[11px] text-[#5C635C]">Net Share</span>
                    <span className="text-sm font-semibold tabular-nums text-[#242824]">
                      {formatINR(netShare)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#5C635C]">Zakat (2.5%)</span>
                    <span className="text-sm font-semibold tabular-nums text-[#245C45]">
                      {formatINR(zakatShare)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#5C635C]">Distribution</span>
                    <span className="text-sm font-semibold tabular-nums text-[#242824]">
                      {formatINR(s.approvedDistribution)}
                    </span>
                  </div>
                </div>

                {s.notes && (
                  <p className="text-xs text-[#5C635C]">{s.notes}</p>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Add / Edit Shareholder Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E5E0] w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#242824]">
                {editing ? 'Edit Shareholder' : 'Add Shareholder'}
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

            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#5C635C] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C635C] mb-1">
                    Ownership % *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={ownershipPercent}
                    onChange={(e) => setOwnershipPercent(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C635C] mb-1">
                    Approved Distribution (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={approvedDistribution}
                    onChange={(e) => setApprovedDistribution(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C635C] mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C635C] mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C635C] mb-1">
                    ID / PAN / Reference
                  </label>
                  <input
                    type="text"
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C635C] mb-1">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C635C] mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm"
                />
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
                  {editing ? 'Save Changes' : 'Add Shareholder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
