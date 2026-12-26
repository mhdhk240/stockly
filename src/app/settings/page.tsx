'use client';

import React, { useState } from 'react';
import { Lock, Unlock, RotateCcw, Shield, History, Users } from 'lucide-react';
import { useStockly } from '@/lib/store';
import { UserRole } from '@/types/stockly';
import { formatINR } from '@/lib/currency';

export default function SettingsPage() {
  const {
    state,
    permissions,
    toggleSessionLock,
    updateShopSettings,
    updateMemberRole,
    resetDemoData,
  } = useStockly();

  const [shopName, setShopName] = useState(state.session.shopName);
  const [sessionName, setSessionName] = useState(state.session.name);
  const [sessionDate, setSessionDate] = useState(state.session.sessionDate);
  const [valuationBasis, setValuationBasis] = useState(state.session.valuationBasis);
  const [savedNotice, setSavedNotice] = useState(false);

  const isLocked = state.session.status === 'locked';

  const handleSaveShop = (e: React.FormEvent) => {
    e.preventDefault();
    updateShopSettings({ shopName, sessionName, sessionDate, valuationBasis });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#242824]">
            Settings
          </h1>
          <p className="text-sm text-[#5C635C] mt-1">
            Shop details, session locking, team permissions, and audit trail.
          </p>
        </div>

        {state.isDemoMode && (
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E5E5E0] bg-white hover:bg-[#FAFAF7] text-xs font-medium text-[#242824]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo Data</span>
          </button>
        )}
      </div>

      {/* Shop & Session Settings */}
      <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#242824]">
            Shop &amp; Stock-Taking Session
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
                  <span>Unlock Session</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock &amp; Finalize Session</span>
                </>
              )}
            </button>
          )}
        </div>

        <form onSubmit={handleSaveShop} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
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
              Session Name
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
          <div>
            <label className="block text-xs font-medium text-[#5C635C] mb-1">
              Valuation Basis
            </label>
            <input
              type="text"
              disabled={!permissions.canManageUsers}
              value={valuationBasis}
              onChange={(e) => setValuationBasis(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E5E0] text-sm disabled:bg-[#FAFAF7]"
            />
          </div>

          {permissions.canManageUsers && (
            <div className="sm:col-span-2 flex items-center gap-3">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#245C45] text-white text-sm font-medium"
              >
                Save Settings
              </button>
              {savedNotice && (
                <span className="text-xs font-medium text-emerald-700">
                  Settings saved.
                </span>
              )}
            </div>
          )}
        </form>
      </section>

      {/* Team Members & Roles */}
      <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#245C45]" />
          <h2 className="text-base font-semibold text-[#242824]">
            Team Members &amp; Permissions
          </h2>
        </div>

        <div className="divide-y divide-[#E5E5E0]">
          {state.members.map((m) => (
            <div key={m.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-[#242824]">{m.name}</p>
                <p className="text-xs text-[#5C635C]">
                  {m.email} · Assigned: {m.assignedCategories.join(', ') || 'None'}
                </p>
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
                <option value="counter">Counter</option>
              </select>
            </div>
          ))}
        </div>
      </section>

      {/* Shareholders Summary */}
      <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#245C45]" />
          <h2 className="text-base font-semibold text-[#242824]">
            Shareholders
          </h2>
        </div>
        <div className="divide-y divide-[#E5E5E0] text-sm">
          {state.shareholders.map((s) => (
            <div key={s.id} className="py-2.5 flex items-center justify-between">
              <div>
                <p className="font-medium">{s.name}</p>
                <p className="text-xs text-[#5C635C]">{s.notes}</p>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-semibold">{s.ownershipPercent}%</p>
                <p className="text-xs text-[#5C635C]">
                  Approved dist: {formatINR(s.approvedDistribution)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Audit Trail */}
      <section className="bg-white rounded-xl border border-[#E5E5E0] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#245C45]" />
          <h2 className="text-base font-semibold text-[#242824]">
            Audit Trail
          </h2>
        </div>

        <ul className="divide-y divide-[#E5E5E0] max-h-72 overflow-y-auto text-xs">
          {state.auditLogs.map((log) => (
            <li key={log.id} className="py-2.5 flex items-start justify-between gap-4">
              <div>
                <p className="font-medium text-[#242824]">{log.summary}</p>
                <p className="text-[#5C635C]">
                  {log.actorName} ({log.actorRole}) · {log.action}
                </p>
              </div>
              <span className="text-[#5C635C] tabular-nums shrink-0">
                {new Date(log.timestamp).toLocaleString('en-IN')}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
