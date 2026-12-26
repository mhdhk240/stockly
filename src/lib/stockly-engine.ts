import Decimal from 'decimal.js';
import { isValidNonNegativeNumber } from './currency';
import { StocklyState } from './demo-data';
import { getPermissions } from './permissions';
import {
  AuditLogEntry,
  CountCorrection,
  CountStatus,
  Product,
  ProductUnit,
  StockCount,
} from '@/types/stockly';

export interface SubmitCountResult {
  ok: boolean;
  error?: string;
  conflict?: boolean;
  requiresApproval?: boolean;
  state: StocklyState;
}

function makeAudit(
  state: StocklyState,
  action: string,
  entityType: AuditLogEntry['entityType'],
  entityId: string,
  summary: string
): AuditLogEntry {
  const actor = state.members.find((m) => m.id === state.currentUserId) ?? state.members[0];
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    entityType,
    entityId,
    summary,
  };
}

/**
 * Submits or updates a stock count with:
 * - Session lock enforcement
 * - Non-negative numeric validation (never marks missing/invalid quantity as counted)
 * - Optimistic concurrency version check to prevent conflicting edits
 * - Post-submission approval workflow for counters editing already-counted items
 */
export function applyStockCount(
  state: StocklyState,
  params: {
    productId: string;
    quantity: string;
    expectedVersion?: number;
    markNeedsReview?: boolean;
    notes?: string;
    reason?: string;
  }
): SubmitCountResult {
  if (state.session.status === 'locked') {
    return {
      ok: false,
      error: 'This stock-taking session is locked. Unlock or start a new session to make changes.',
      state,
    };
  }

  const actor = state.members.find((m) => m.id === state.currentUserId);
  if (!actor || !actor.active) {
    return { ok: false, error: 'Active user account not found.', state };
  }

  const perms = getPermissions(actor.role);
  if (!perms.canSubmitCount) {
    return { ok: false, error: 'You do not have permission to submit stock counts.', state };
  }

  if (!isValidNonNegativeNumber(params.quantity)) {
    return {
      ok: false,
      error: 'Please enter a valid non-negative quantity before saving.',
      state,
    };
  }

  const product = state.products.find((p) => p.id === params.productId && p.active);
  if (!product) {
    return { ok: false, error: 'Product not found.', state };
  }

  const normalizedQty = new Decimal(params.quantity.trim()).toDecimalPlaces(3).toString();
  const existingCount = state.counts.find((c) => c.productId === params.productId);
  const now = new Date().toISOString();

  // Optimistic concurrency check
  if (
    existingCount &&
    params.expectedVersion !== undefined &&
    existingCount.version !== params.expectedVersion
  ) {
    return {
      ok: false,
      conflict: true,
      error: `This product was just updated by ${existingCount.countedByName ?? 'another user'}. Please review the latest count before saving.`,
      state,
    };
  }

  // If already counted and actor is a Counter (cannot edit directly post-submission),
  // create a correction request requiring Supervisor/Owner approval.
  if (
    existingCount &&
    existingCount.status === 'counted' &&
    !perms.canEditAnyCountDirectly
  ) {
    const correction: CountCorrection = {
      id: `corr-${Date.now()}`,
      sessionId: state.session.id,
      productId: product.id,
      productName: product.name,
      previousQuantity: existingCount.countedQuantity,
      requestedQuantity: normalizedQty,
      reason: params.reason?.trim() || 'Counter requested post-submission correction',
      requestedByUserId: actor.id,
      requestedByName: actor.name,
      requestedAt: now,
      status: 'pending',
    };

    const updatedCounts = state.counts.map((c) =>
      c.productId === product.id
        ? {
            ...c,
            status: 'needs_review' as CountStatus,
            version: c.version + 1,
            updatedAt: now,
          }
        : c
    );

    const audit = makeAudit(
      state,
      'CORRECTION_REQUESTED',
      'correction',
      correction.id,
      `Requested correction for ${product.name} (${existingCount.countedQuantity} → ${normalizedQty} ${product.unit})`
    );

    return {
      ok: true,
      requiresApproval: true,
      state: {
        ...state,
        counts: updatedCounts,
        corrections: [correction, ...state.corrections],
        auditLogs: [audit, ...state.auditLogs],
      },
    };
  }

  const nextStatus: CountStatus = params.markNeedsReview ? 'needs_review' : 'counted';
  let updatedCounts: StockCount[];

  if (existingCount) {
    updatedCounts = state.counts.map((c) =>
      c.productId === product.id
        ? {
            ...c,
            countedQuantity: normalizedQty,
            status: nextStatus,
            countedByUserId: actor.id,
            countedByName: actor.name,
            countedAt: now,
            notes: params.notes ?? c.notes,
            version: c.version + 1,
            updatedAt: now,
          }
        : c
    );
  } else {
    updatedCounts = [
      ...state.counts,
      {
        id: `cnt-${Date.now()}`,
        sessionId: state.session.id,
        productId: product.id,
        countedQuantity: normalizedQty,
        status: nextStatus,
        countedByUserId: actor.id,
        countedByName: actor.name,
        countedAt: now,
        notes: params.notes,
        version: 1,
        updatedAt: now,
      },
    ];
  }

  const audit = makeAudit(
    state,
    'COUNT_SUBMITTED',
    'count',
    product.id,
    `Counted ${product.name}: ${normalizedQty} ${product.unit}${nextStatus === 'needs_review' ? ' (flagged for review)' : ''}`
  );

  return {
    ok: true,
    state: {
      ...state,
      counts: updatedCounts,
      auditLogs: [audit, ...state.auditLogs],
    },
  };
}

export function applyCorrectionDecision(
  state: StocklyState,
  correctionId: string,
  decision: 'approved' | 'rejected'
): { ok: boolean; error?: string; state: StocklyState } {
  const actor = state.members.find((m) => m.id === state.currentUserId);
  if (!actor || !getPermissions(actor.role).canApproveCorrections) {
    return {
      ok: false,
      error: 'Only a Supervisor or Owner can approve or reject corrections.',
      state,
    };
  }

  if (state.session.status === 'locked') {
    return { ok: false, error: 'Session is locked.', state };
  }

  const correction = state.corrections.find((c) => c.id === correctionId);
  if (!correction || correction.status !== 'pending') {
    return { ok: false, error: 'Pending correction not found.', state };
  }

  const now = new Date().toISOString();
  const updatedCorrections = state.corrections.map((c) =>
    c.id === correctionId
      ? { ...c, status: decision, reviewedByName: actor.name, reviewedAt: now }
      : c
  );

  const updatedCounts = state.counts.map((c) => {
    if (c.productId !== correction.productId) return c;
    if (decision === 'approved') {
      return {
        ...c,
        countedQuantity: correction.requestedQuantity,
        status: 'counted' as CountStatus,
        countedByUserId: correction.requestedByUserId,
        countedByName: correction.requestedByName,
        countedAt: now,
        version: c.version + 1,
        updatedAt: now,
      };
    }
    return {
      ...c,
      status: (c.countedQuantity !== null ? 'counted' : 'pending') as CountStatus,
      version: c.version + 1,
      updatedAt: now,
    };
  });

  const audit = makeAudit(
    state,
    decision === 'approved' ? 'CORRECTION_APPROVED' : 'CORRECTION_REJECTED',
    'correction',
    correctionId,
    `${decision === 'approved' ? 'Approved' : 'Rejected'} correction for ${correction.productName} (${correction.requestedQuantity})`
  );

  return {
    ok: true,
    state: {
      ...state,
      corrections: updatedCorrections,
      counts: updatedCounts,
      auditLogs: [audit, ...state.auditLogs],
    },
  };
}

export function applySessionLock(
  state: StocklyState,
  lock: boolean
): { ok: boolean; error?: string; state: StocklyState } {
  const actor = state.members.find((m) => m.id === state.currentUserId);
  if (!actor || !getPermissions(actor.role).canLockSession) {
    return { ok: false, error: 'Only the Owner / Admin can lock or unlock a session.', state };
  }

  const now = new Date().toISOString();
  const audit = makeAudit(
    state,
    lock ? 'SESSION_LOCKED' : 'SESSION_UNLOCKED',
    'session',
    state.session.id,
    lock ? 'Finalized and locked stock-taking session' : 'Re-opened stock-taking session'
  );

  return {
    ok: true,
    state: {
      ...state,
      session: {
        ...state.session,
        status: lock ? 'locked' : 'active',
        approvedBy: lock ? actor.name : null,
        approvedAt: lock ? now : null,
      },
      auditLogs: [audit, ...state.auditLogs],
    },
  };
}

export function applyProductUpsert(
  state: StocklyState,
  input: {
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
  }
): { ok: boolean; error?: string; state: StocklyState } {
  const actor = state.members.find((m) => m.id === state.currentUserId);
  if (!actor || !actor.active) {
    return { ok: false, error: 'Active user account not found.', state };
  }

  const perms = getPermissions(actor.role);
  const now = new Date().toISOString();
  const normalizedCode = input.code.trim();
  const existing = input.id
    ? state.products.find((p) => p.id === input.id)
    : state.products.find((p) => p.code.toUpperCase() === normalizedCode.toUpperCase());

  if (existing && !perms.canManageProducts) {
    return { ok: false, error: 'Only the Owner / Admin can edit existing products.', state };
  }

  if (!existing && !perms.canManageProducts && !perms.canAddMissingProductWhileCounting) {
    return { ok: false, error: 'You do not have permission to add products.', state };
  }

  if (existing) {
    const updatedProduct: Product = {
      ...existing,
      code: normalizedCode,
      name: input.name.trim(),
      category: input.category.trim() || 'General',
      unit: input.unit,
      baseUnit: input.baseUnit?.trim() || null,
      unitsPerPack: input.unitsPerPack?.trim() || null,
      purchasePrice: new Decimal(input.purchasePrice).toFixed(2),
      sellingPrice: new Decimal(input.sellingPrice).toFixed(2),
      assignedToUserId: input.assignedToUserId ?? existing.assignedToUserId,
      updatedAt: now,
    };

    const priceChanged =
      existing.purchasePrice !== updatedProduct.purchasePrice ||
      existing.sellingPrice !== updatedProduct.sellingPrice;

    const priceHistory = priceChanged
      ? [
          {
            id: `ph-${Date.now()}`,
            productId: existing.id,
            purchasePrice: updatedProduct.purchasePrice,
            sellingPrice: updatedProduct.sellingPrice,
            changedBy: actor.name,
            changedAt: now,
            reason: 'Updated product price',
          },
          ...state.priceHistory,
        ]
      : state.priceHistory;

    const audit = makeAudit(
      state,
      'PRODUCT_UPDATED',
      'product',
      existing.id,
      `Updated product ${updatedProduct.code} (${updatedProduct.name})`
    );

    // If Owner completes details on a staff-added product, mark its count as counted
    const updatedCounts = state.counts.map((c) => {
      if (
        c.productId === existing.id &&
        c.status === 'needs_review' &&
        c.countedQuantity !== null &&
        perms.canManageProducts
      ) {
        return {
          ...c,
          status: 'counted' as CountStatus,
          notes: undefined,
          version: c.version + 1,
          updatedAt: now,
        };
      }
      return c;
    });

    return {
      ok: true,
      state: {
        ...state,
        products: state.products.map((p) => (p.id === existing.id ? updatedProduct : p)),
        counts: updatedCounts,
        priceHistory,
        auditLogs: [audit, ...state.auditLogs],
      },
    };
  }

  const newId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const newProduct: Product = {
    id: newId,
    code: normalizedCode,
    name: input.name.trim(),
    category: input.category.trim() || 'General',
    unit: input.unit,
    baseUnit: input.baseUnit?.trim() || null,
    unitsPerPack: input.unitsPerPack?.trim() || null,
    purchasePrice: new Decimal(input.purchasePrice).toFixed(2),
    sellingPrice: new Decimal(input.sellingPrice).toFixed(2),
    assignedToUserId: input.assignedToUserId ?? null,
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  const newSnapshot = {
    sessionId: state.session.id,
    productId: newId,
    productCode: newProduct.code,
    productName: newProduct.name,
    category: newProduct.category,
    unit: newProduct.unit,
    baseUnit: newProduct.baseUnit ?? null,
    unitsPerPack: newProduct.unitsPerPack ?? null,
    purchasePrice: newProduct.purchasePrice,
    sellingPrice: newProduct.sellingPrice,
    snapshotDate: state.session.sessionDate,
  };

  const addedByCounter = !perms.canManageProducts;
  const newCount: StockCount = {
    id: `cnt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sessionId: state.session.id,
    productId: newId,
    countedQuantity: null,
    status: addedByCounter ? 'needs_review' : 'pending',
    countedByUserId: addedByCounter ? actor.id : null,
    countedByName: addedByCounter ? actor.name : null,
    countedAt: addedByCounter ? now : null,
    notes: addedByCounter ? 'New product added during counting — review details' : undefined,
    version: 1,
    updatedAt: now,
  };

  const audit = makeAudit(
    state,
    addedByCounter ? 'PRODUCT_CREATED_BY_COUNTER' : 'PRODUCT_CREATED',
    'product',
    newId,
    `Added product ${newProduct.code} (${newProduct.name})${addedByCounter ? ' (flagged for owner review)' : ''}`
  );

  return {
    ok: true,
    state: {
      ...state,
      products: [newProduct, ...state.products],
      snapshots: [...state.snapshots, newSnapshot],
      counts: [...state.counts, newCount],
      auditLogs: [audit, ...state.auditLogs],
    },
  };
}
