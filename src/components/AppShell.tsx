'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ClipboardCheck,
  Package,
  Wallet,
  FileBarChart,
  Settings,
  Users,
  MoreHorizontal,
  X,
  Lock,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useStockly } from '@/lib/store';
import { getRoleLabel } from '@/lib/permissions';
import { LandingGate } from './LandingGate';

const DESKTOP_NAV = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/count', label: 'Count Stock', icon: ClipboardCheck },
  { href: '/products', label: 'Products', icon: Package },
  { href: '/accounts', label: 'Shop Accounts', icon: Wallet },
  { href: '/shareholders', label: 'Shareholders', icon: Users },
  { href: '/reports', label: 'Reports', icon: FileBarChart },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_PRIMARY_NAV = [
  { href: '/', label: 'Home', icon: LayoutDashboard },
  { href: '/count', label: 'Count Stock', icon: ClipboardCheck },
  { href: '/products', label: 'Products', icon: Package },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, currentUser, permissions, hydrated, roleChosen, lockAndSwitchPath } = useStockly();
  const [moreOpen, setMoreOpen] = useState(false);

  // Prevent mouse-wheel scrolling from accidentally changing amount/price/quantity inputs
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      const active = document.activeElement;
      if (active instanceof HTMLInputElement && active.type === 'number') {
        e.preventDefault();
      }
    };
    document.addEventListener('wheel', handleWheel, { passive: false });
    return () => document.removeEventListener('wheel', handleWheel);
  }, []);

  if (!hydrated || !roleChosen) {
    return (
      <>
        <div className="fixed inset-0 z-50 bg-[#FAFAF7] overflow-y-auto">
          {!hydrated ? (
            <div className="min-h-screen flex items-center justify-center text-sm text-[#5C635C]">
              Loading Stockly...
            </div>
          ) : (
            <LandingGate />
          )}
        </div>
        <div aria-hidden="true" className="hidden">
          {children}
        </div>
      </>
    );
  }

  const isLocked = state.session.status === 'locked';
  const pendingNewCount = state.counts.filter(
    (c) => c.status === 'needs_review' && c.notes?.includes('New product added')
  ).length;

  const visibleDesktopNav = DESKTOP_NAV.filter((item) => {
    if (item.href === '/accounts' || item.href === '/shareholders' || item.href === '/reports') {
      return permissions.canViewFinancials;
    }
    if (item.href === '/settings') {
      return permissions.canManageUsers || permissions.canApproveCorrections;
    }
    return true;
  });

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FAFAF7] text-[#242824]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-[#E5E5E0]">
        <div className="px-5 py-5 border-b border-[#E5E5E0]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#245C45] flex items-center justify-center text-white">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <span className="text-lg font-semibold tracking-tight text-[#242824]">
                Stockly
              </span>
              <p className="text-[11px] text-[#5C635C]">Count simply. Know your stock.</p>
            </div>
          </div>
        </div>

        {/* Shop & Session Banner */}
        <div className="px-4 py-3 border-b border-[#E5E5E0] bg-[#FAFAF7]">
          <p className="text-xs font-semibold text-[#242824] truncate">
            {state.session.shopName}
          </p>
          <p className="text-xs text-[#5C635C] truncate mt-0.5">
            {state.session.name}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {state.isDemoMode && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                Demo Mode (Sample Data)
              </span>
            )}
            {isLocked && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Lock className="w-3 h-3" />
                Locked
              </span>
            )}
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {visibleDesktopNav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#245C45] text-white'
                    : 'text-[#242824] hover:bg-[#FAFAF7]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.href === '/products' && permissions.canManageProducts && pendingNewCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 tabular-nums">
                    {pendingNewCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Active User & Lock / Switch Path */}
        <div className="p-4 border-t border-[#E5E5E0] bg-[#FAFAF7] space-y-2.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#245C45] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#242824] truncate">
                {currentUser.name}
              </p>
              <p className="text-[11px] text-[#5C635C]">{getRoleLabel(currentUser.role)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={lockAndSwitchPath}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E5E0] bg-white hover:bg-[#FAFAF7] text-xs font-medium text-[#242824]"
          >
            <Lock className="w-3.5 h-3.5 text-[#5C635C]" />
            <span>Switch Path / Lock</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen">
        {/* Mobile Top Header */}
        <header className="md:hidden sticky top-0 z-20 bg-white border-b border-[#E5E5E0] px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold text-[#245C45]">Stockly</span>
                {state.isDemoMode && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                    Demo
                  </span>
                )}
                {isLocked && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <Lock className="w-2.5 h-2.5" />
                    Locked
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5C635C] truncate">
                {state.session.shopName} · {state.session.name}
              </p>
            </div>

            <button
              type="button"
              onClick={lockAndSwitchPath}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5E0] bg-[#FAFAF7] px-2.5 py-1.5 text-xs font-medium text-[#242824]"
            >
              <Lock className="w-3 h-3 text-[#5C635C]" />
              <span>Switch</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 py-5 md:px-8 md:py-7 pb-24 md:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className={`md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E5E5E0] grid ${
          permissions.canViewFinancials ? 'grid-cols-4' : 'grid-cols-3'
        }`}
      >
        {MOBILE_PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2.5 text-[11px] font-medium ${
                active ? 'text-[#245C45]' : 'text-[#5C635C]'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        {permissions.canViewFinancials && (
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center py-2.5 text-[11px] font-medium ${
              ['/accounts', '/shareholders', '/reports', '/settings'].some((p) => pathname.startsWith(p))
                ? 'text-[#245C45]'
                : 'text-[#5C635C]'
            }`}
          >
            <MoreHorizontal className="w-5 h-5 mb-0.5" />
            <span>More</span>
          </button>
        )}
      </nav>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/30 flex items-end">
          <div className="w-full bg-white rounded-t-xl border-t border-[#E5E5E0] p-4 space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E5E0]">
              <span className="text-sm font-semibold text-[#242824]">More Sections</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg text-[#5C635C] hover:bg-[#FAFAF7]"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {[
              { href: '/accounts', label: 'Shop Accounts', icon: Wallet },
              { href: '/shareholders', label: 'Shareholders', icon: Users },
              { href: '/reports', label: 'Reports', icon: FileBarChart },
              { href: '/settings', label: 'Settings', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-[#242824] hover:bg-[#FAFAF7]"
                >
                  <Icon className="w-5 h-5 text-[#245C45]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
