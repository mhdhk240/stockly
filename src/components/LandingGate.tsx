'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Store, Lock, ClipboardCheck, ArrowRight, ShieldCheck } from 'lucide-react';
import { useStockly } from '@/lib/store';

export function LandingGate() {
  const router = useRouter();
  const { state, enterAsOwner, enterAsStaff } = useStockly();

  const [ownerMode, setOwnerMode] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [staffName, setStaffName] = useState('');

  const handleOwnerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    const res = enterAsOwner(pin);
    if (!res.ok) {
      setPinError(res.error ?? 'Incorrect PIN.');
      return;
    }
    setPin('');
    router.push('/');
  };

  const handleStaffEnter = (e: React.FormEvent) => {
    e.preventDefault();
    enterAsStaff(staffName);
    router.push('/count');
  };

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#242824] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-3xl space-y-8">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-[#245C45] text-white flex items-center justify-center mx-auto">
            <Store className="w-6 h-6" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#242824]">
            Stockly
          </h1>
          <p className="text-sm text-[#5C635C]">
            Count simply. Know your stock. · {state.session.shopName}
          </p>
        </div>

        {/* Two Paths: Staff Counting vs Owner (with Number Lock) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* Staff / Counter Path */}
          <section className="bg-white rounded-xl border border-[#E5E5E0] p-6 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-[#245C45] border border-emerald-200 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#242824]">
                  Staff Counting
                </h2>
                <p className="text-xs text-[#5C635C]">
                  Count stock on shelves &amp; add missing items
                </p>
              </div>
            </div>

            <form onSubmit={handleStaffEnter} className="flex-1 flex flex-col gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5C635C] mb-1">
                  Your Name (Optional)
                </label>
                <input
                  type="text"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g. Arun"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5E5E0] bg-[#FAFAF7] text-sm text-[#242824]"
                />
              </div>

              <button
                type="submit"
                className="mt-auto w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#245C45] hover:bg-[#1D4B38] text-white text-sm font-medium transition-colors"
              >
                <span>Start Counting</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </section>

          {/* Owner Path (Protected by Number Lock) */}
          <section className="bg-white rounded-xl border border-[#E5E5E0] p-6 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#FAFAF7] text-[#242824] border border-[#E5E5E0] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-[#245C45]" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#242824]">
                  Shop Owner
                </h2>
                <p className="text-xs text-[#5C635C]">
                  Products, Excel import, accounts, reports &amp; settings
                </p>
              </div>
            </div>

            {!ownerMode ? (
              <div className="flex-1 flex flex-col justify-end gap-3">
                <p className="text-xs text-[#5C635C]">
                  Protected by Owner Number Lock so staff only see counting screens.
                </p>
                <button
                  type="button"
                  onClick={() => setOwnerMode(true)}
                  className="mt-auto w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl border border-[#245C45] text-[#245C45] hover:bg-[#FAFAF7] text-sm font-medium transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Unlock Owner Access</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleOwnerSubmit} className="flex-1 flex flex-col gap-3">
                <div>
                  <label
                    htmlFor="owner-pin-input"
                    className="block text-xs font-medium text-[#5C635C] mb-1"
                  >
                    Enter Owner Number Lock (PIN)
                  </label>
                  <input
                    id="owner-pin-input"
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoFocus
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="4-digit PIN (default: 1234)"
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E5E5E0] bg-[#FAFAF7] text-lg font-semibold tracking-widest tabular-nums text-[#242824]"
                    required
                  />
                  {pinError && (
                    <p className="text-xs text-red-700 mt-1">{pinError}</p>
                  )}
                </div>

                <div className="mt-auto flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOwnerMode(false);
                      setPin('');
                      setPinError('');
                    }}
                    className="px-4 py-2.5 rounded-xl border border-[#E5E5E0] text-xs font-medium text-[#5C635C]"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#245C45] hover:bg-[#1D4B38] text-white text-sm font-medium"
                  >
                    <span>Unlock</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
