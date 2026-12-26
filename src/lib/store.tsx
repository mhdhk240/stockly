'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createInitialCleanState, StocklyState } from './demo-data';
import {
  applyCorrectionDecision,
  applyProductUpsert,
  applySessionLock,
  applyStockCount,
  SubmitCountResult,
} from './stockly-engine';
import { getPermissions, RolePermissions } from './permissions';
import { calculateValuation, ProductValuationRow, ValuationSummary } from './valuation';
import {
  FinancialCategory,
  ProductUnit,
  ShopMember,
  UserRole,
} from '@/types/stockly';
import { ValidatedImportRow } from './excel';

const STORAGE_KEY = 'stockly_state_v1';
const PATH_SESSION_KEY = 'stockly_path_chosen_v1';

interface StocklyContextValue {
  state: StocklyState;
  currentUser: ShopMember;
  permissions: RolePermissions;
  valuation: { summary: ValuationSummary; rows: ProductValuationRow[] };
  hydrated: boolean;
  roleChosen: boolean;
  enterAsOwner: (pin: string) => { ok: boolean; error?: string };
  enterAsStaff: (staffName?: string) => void;
  lockAndSwitchPath: () => void;
  updateOwnerPin: (newPin: string) => { ok: boolean; error?: string };
  switchUser: (userId: string) => void;
  submitCount: (params: {
    productId: string;
    quantity: string;
    expectedVersion?: number;
    markNeedsReview?: boolean;
    notes?: string;
    reason?: string;
  }) => SubmitCountResult;
  decideCorrection: (correctionId: string, decision: 'approved' | 'rejected') => { ok: boolean; error?: string };
  toggleSessionLock: (lock: boolean) => { ok: boolean; error?: string };
  upsertProduct: (input: {
    id?: string;
    code: string;
    name: string;
    category: string;
    unit: ProductUnit;
    baseUnit?: ProductUnit | null;
    unitsPerPack?: string | null;
    purchasePrice: string;
    sellingPrice: string;
    assignedToUserId?: string | null;
    initialQuantity?: string;
  }) => { ok: boolean; error?: string };
  importValidatedProducts: (rows: ValidatedImportRow[]) => { importedCount: number; updatedCount: number };
  addFinancialEntry: (entry: {
    category: FinancialCategory;
    description: string;
    amount: string;
    entryDate: string;
    notes?: string;
  }) => { ok: boolean; error?: string };
  deleteFinancialEntry: (id: string) => void;
  updateShareholders: (shareholders: StocklyState['shareholders']) => void;
  updateShopSettings: (params: { shopName: string; sessionName: string; sessionDate: string; valuationBasis: string }) => void;
  updateMemberRole: (memberId: string, role: UserRole) => void;
  resetDemoData: () => void;
}

const StocklyContext = createContext<StocklyContextValue | null>(null);

export function StocklyProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StocklyState>(() => createInitialCleanState());
  const [hydrated, setHydrated] = useState(false);
  const [roleChosen, setRoleChosen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StocklyState;
        if (parsed && parsed.session && Array.isArray(parsed.products)) {
          setState({
            ...parsed,
            ownerPin:
              !parsed.ownerPin || parsed.ownerPin === '1234'
                ? '8086'
                : parsed.ownerPin,
          });
        }
      }
      const chosen = sessionStorage.getItem(PATH_SESSION_KEY);
      if (chosen === '1') {
        setRoleChosen(true);
      }
    } catch {
      // Ignore corrupt localStorage and fall back to fresh state
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, hydrated]);

  const currentUser = useMemo(
    () => state.members.find((m) => m.id === state.currentUserId) ?? state.members[0],
    [state.members, state.currentUserId]
  );

  const permissions = useMemo(() => getPermissions(currentUser.role), [currentUser.role]);

  const valuation = useMemo(
    () =>
      calculateValuation(
        state.products,
        state.counts,
        state.snapshots,
        state.financialEntries
      ),
    [state.products, state.counts, state.snapshots, state.financialEntries]
  );

  const switchUser = (userId: string) => {
    setState((prev) => ({ ...prev, currentUserId: userId }));
  };

  const enterAsOwner = (pin: string): { ok: boolean; error?: string } => {
    const expected = state.ownerPin || '8086';
    if (pin.trim() !== expected) {
      return { ok: false, error: 'Incorrect Owner PIN. Please try again.' };
    }
    const ownerMember = state.members.find((m) => m.role === 'owner') ?? state.members[0];
    setState((prev) => ({ ...prev, currentUserId: ownerMember.id }));
    setRoleChosen(true);
    try {
      sessionStorage.setItem(PATH_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    return { ok: true };
  };

  const enterAsStaff = (staffName?: string) => {
    const cleanName = staffName?.trim();
    setState((prev) => {
      let counter = prev.members.find((m) => m.role === 'counter');
      let members = prev.members;
      if (!counter) {
        counter = {
          id: 'user-counter-1',
          name: cleanName || 'Counting Staff',
          email: 'staff@myshop.local',
          role: 'counter',
          assignedCategories: [],
          active: true,
        };
        members = [...prev.members, counter];
      } else if (cleanName) {
        members = prev.members.map((m) =>
          m.id === counter!.id ? { ...m, name: cleanName } : m
        );
      }
      return { ...prev, members, currentUserId: counter.id };
    });
    setRoleChosen(true);
    try {
      sessionStorage.setItem(PATH_SESSION_KEY, '1');
    } catch {
      // ignore
    }
  };

  const lockAndSwitchPath = () => {
    setRoleChosen(false);
    try {
      sessionStorage.removeItem(PATH_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const updateOwnerPin = (newPin: string): { ok: boolean; error?: string } => {
    if (!permissions.canManageUsers) {
      return { ok: false, error: 'Only the Owner can change the Owner PIN.' };
    }
    const clean = newPin.trim();
    if (!/^\d{4,6}$/.test(clean)) {
      return { ok: false, error: 'Owner PIN must be 4 to 6 digits.' };
    }
    setState((prev) => ({ ...prev, ownerPin: clean }));
    return { ok: true };
  };

  const submitCount: StocklyContextValue['submitCount'] = (params) => {
    const res = applyStockCount(state, params);
    if (res.ok) {
      setState(res.state);
    }
    return res;
  };

  const decideCorrection: StocklyContextValue['decideCorrection'] = (correctionId, decision) => {
    const res = applyCorrectionDecision(state, correctionId, decision);
    if (res.ok) {
      setState(res.state);
    }
    return { ok: res.ok, error: res.error };
  };

  const toggleSessionLock: StocklyContextValue['toggleSessionLock'] = (lock) => {
    const res = applySessionLock(state, lock);
    if (res.ok) {
      setState(res.state);
    }
    return { ok: res.ok, error: res.error };
  };

  const upsertProduct: StocklyContextValue['upsertProduct'] = (input) => {
    const res = applyProductUpsert(state, input);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    let nextState = res.state;
    if (input.initialQuantity !== undefined && input.initialQuantity.trim() !== '') {
      const createdOrUpdated = nextState.products.find(
        (p) => p.code.toUpperCase() === input.code.trim().toUpperCase()
      );
      if (createdOrUpdated) {
        const countRes = applyStockCount(nextState, {
          productId: createdOrUpdated.id,
          quantity: input.initialQuantity,
          markNeedsReview: !permissions.canManageProducts,
        });
        if (countRes.ok) {
          nextState = countRes.state;
        }
      }
    }
    setState(nextState);
    return { ok: true };
  };

  const importValidatedProducts: StocklyContextValue['importValidatedProducts'] = (rows) => {
    let nextState = state;
    let importedCount = 0;
    let updatedCount = 0;

    for (const row of rows) {
      if (!row.isValid || !row.unit) continue;
      if (row.willUpdateExisting) updatedCount += 1;
      else importedCount += 1;

      const res = applyProductUpsert(nextState, {
        id: row.existingProductId ?? undefined,
        code: row.code,
        name: row.name,
        category: row.category,
        unit: row.unit,
        purchasePrice: row.purchasePrice,
        sellingPrice: row.sellingPrice,
      });
      if (res.ok) {
        nextState = res.state;
      }
    }

    setState(nextState);
    return { importedCount, updatedCount };
  };

  const addFinancialEntry: StocklyContextValue['addFinancialEntry'] = (entry) => {
    if (!permissions.canManageFinancials) {
      return { ok: false, error: 'Only the Owner / Admin can add financial entries.' };
    }
    if (state.session.status === 'locked') {
      return { ok: false, error: 'Session is locked.' };
    }
    const newEntry = {
      id: `fin-${Date.now()}`,
      sessionId: state.session.id,
      category: entry.category,
      description: entry.description.trim(),
      amount: entry.amount,
      entryDate: entry.entryDate,
      notes: entry.notes?.trim() || undefined,
      createdBy: currentUser.name,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      financialEntries: [newEntry, ...prev.financialEntries],
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actorId: currentUser.id,
          actorName: currentUser.name,
          actorRole: currentUser.role,
          action: 'FINANCIAL_ENTRY_ADDED',
          entityType: 'financial',
          entityId: newEntry.id,
          summary: `Recorded ${entry.category}: ${entry.description} (₹${entry.amount})`,
        },
        ...prev.auditLogs,
      ],
    }));

    return { ok: true };
  };

  const deleteFinancialEntry = (id: string) => {
    if (!permissions.canManageFinancials || state.session.status === 'locked') return;
    setState((prev) => ({
      ...prev,
      financialEntries: prev.financialEntries.filter((f) => f.id !== id),
    }));
  };

  const updateShareholders = (shareholders: StocklyState['shareholders']) => {
    if (!permissions.canManageShareholders) return;
    setState((prev) => ({ ...prev, shareholders }));
  };

  const updateShopSettings: StocklyContextValue['updateShopSettings'] = (params) => {
    if (!permissions.canManageUsers) return;
    setState((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        shopName: params.shopName.trim() || prev.session.shopName,
        name: params.sessionName.trim() || prev.session.name,
        sessionDate: params.sessionDate || prev.session.sessionDate,
        valuationBasis: params.valuationBasis.trim() || prev.session.valuationBasis,
      },
    }));
  };

  const updateMemberRole = (memberId: string, role: UserRole) => {
    if (!permissions.canManageUsers) return;
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
    }));
  };

  const resetDemoData = () => {
    const fresh = createInitialCleanState();
    setState(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  };

  return (
    <StocklyContext.Provider
      value={{
        state,
        currentUser,
        permissions,
        valuation,
        hydrated,
        roleChosen,
        enterAsOwner,
        enterAsStaff,
        lockAndSwitchPath,
        updateOwnerPin,
        switchUser,
        submitCount,
        decideCorrection,
        toggleSessionLock,
        upsertProduct,
        importValidatedProducts,
        addFinancialEntry,
        deleteFinancialEntry,
        updateShareholders,
        updateShopSettings,
        updateMemberRole,
        resetDemoData,
      }}
    >
      {children}
    </StocklyContext.Provider>
  );
}

export function useStockly() {
  const ctx = useContext(StocklyContext);
  if (!ctx) {
    throw new Error('useStockly must be used inside StocklyProvider');
  }
  return ctx;
}
