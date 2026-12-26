'use client';

import React, { useState } from 'react';
import { Lock, Unlock, RotateCcw, Shield } from 'lucide-react';
import { useStockly } from '@/lib/store';
import { UserRole } from '@/types/stockly';

export default function SettingsPage() {
  const {
    state,
    permissions,
    toggleSessionLock,
    updateShopSettings,
    updateOwnerPin,
    updateMemberRole,
    resetDemoData,
  } = useStockly();

  const [shopName, setShopName] = useState(state.session.shopName);
  const [sessionName, setSessionName] = useState(state.session.name);
  const [sessionDate, setSessionDate] = useState(state.session.sessionDate);
  const [savedNotice, setSavedNotice] = useState(false);
  const [newPin, setNewPin] = useState(state.ownerPin);
  const [pinMsg, setPinMsg] = useState('');

  const isLocked = state.session.status === 'locked';

  const handleSaveShop = (e: React.FormEvent) => {
    e.preventDefault();
    updateShopSettings({
      shopName,
      sessionName,
      sessionDate,
      valuationBasis: state.session.valuationBasis,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  if (!permissions.canManageUsers && !permissions.canApproveCorrections) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E5E0] p-6 space-y-2">
        <h1 className="text-xl font-semibold text-[#242824]">Settings</h1>
        <p className="text-sm text-[#5C635C]">
          Shop settings are managed by the Shop Owner.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
            Settings
          </h1>
          <p className="text-sm text-[#5C635C] mt-1">
            Shop details, counting session controls, and staff access.
          </p>
        </div>

        {permissions.canManageUsers && (
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E5E5E0] bg-white hover:bg-[#FAFAF7] text-xs font-medium text-[#242824]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Shop Data</span>
          </button>
        )}
      </div>

      {/* Shop & Counting Session */}
      <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#242824]">
            Shop Name &amp; Counting Session
          </h2>
          {permissions.canLockSession && (
            <button
              type="button"
              onClick={() => toggleSessionLock(!isLocked)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium ${
                isLocked
                  ? 'border border-[#E5E5E0] bg-[#FAFAF7] text-[#242824]'
                  : 'bg-[#245C45] text-white'
              }`}
            >
              {isLocked ? (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Re-open Session</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Close &amp; Lock Session</span>
                </>
              )}
            </button>
          )}
        </div>

        <form onSubmit={handleSaveShop} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#5C635C] mb-1">
              Shop Name
            </label>
            <input
              type="text"
              disabled={!permissions.canManageUsers}
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm disabled:bg-[#FAFAF7]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C635C] mb-1">
              Counting Session / Financial Year
            </label>
            <input
              type="text"
              disabled={!permissions.canManageUsers}
              value={sessionName}
              onChange={(e) => setSessionName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm disabled:bg-[#FAFAF7]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C635C] mb-1">
              Session Date
            </label>
            <input
              type="date"
              disabled={!permissions.canManageUsers}
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm disabled:bg-[#FAFAF7]"
            />
          </div>

          {permissions.canManageUsers && (
            <div className="sm:col-span-2 flex items-center gap-3">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#245C45] hover:bg-[#1D4B38] text-white text-sm font-medium"
              >
                Save Changes
              </button>
              {savedNotice && (
                <span className="text-xs font-medium text-emerald-700">
                  Saved.
                </span>
              )}
            </div>
          )}
        </form>
      </section>

      {/* Staff Access & Permissions */}
      <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#245C45]" />
          <h2 className="text-base font-semibold text-[#242824]">
            Staff Access &amp; Owner Number Lock
          </h2>
        </div>

        {permissions.canManageUsers && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = updateOwnerPin(newPin);
              setPinMsg(res.ok ? 'Owner PIN updated.' : res.error ?? 'Invalid PIN.');
            }}
            className="p-3.5 rounded-lg bg-[#FAFAF7] border border-[#E5E5E0] flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="flex-1">
              <label className="block text-xs font-medium text-[#242824] mb-1">
                Owner Number Lock (4–6 Digit PIN)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                className="w-full px-3 py-1.5 rounded-lg border border-[#E5E5E0] bg-white text-sm font-semibold tracking-widest tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#245C45] text-white text-xs font-medium"
            >
              Update PIN
            </button>
            {pinMsg && <span className="text-xs text-[#245C45]">{pinMsg}</span>}
          </form>
        )}

        <div className="divide-y divide-[#E5E5E0]">
          {state.members.map((m) => (
            <div key={m.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-[#242824]">{m.name}</p>
                <p className="text-xs text-[#5C635C]">{m.email}</p>
              </div>
              <select
                aria-label={`Role for ${m.name}`}
                disabled={!permissions.canManageUsers}
                value={m.role}
                onChange={(e) => updateMemberRole(m.id, e.target.value as UserRole)}
                className="px-3 py-1.5 rounded-lg border border-[#E5E5E0] bg-white text-xs font-medium disabled:bg-[#FAFAF7]"
              >
                <option value="owner">Owner / Admin</option>
                <option value="supervisor">Supervisor</option>
                <option value="counter">Counter (Staff)</option>
              </select>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
