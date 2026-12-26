import { describe, it, expect } from 'vitest';
import { formatINR } from '../currency';
import { calculateValuation } from '../valuation';
import {
  buildExcelBuffer,
  normalizeUnit,
  parseSpreadsheetBuffer,
  validateImportRows,
  ColumnMapping,
} from '../excel';
import { createInitialDemoState } from '../demo-data';
import {
  applyCorrectionDecision,
  applyProductUpsert,
  applySessionLock,
  applyStockCount,
} from '../stockly-engine';
import { getPermissions } from '../permissions';

describe('Currency & Valuation Calculations', () => {
  it('formats Indian Rupee currency accurately', () => {
    expect(formatINR('125450')).toBe('₹1,25,450.00');
    expect(formatINR('999.5')).toBe('₹999.50');
    expect(formatINR('10000000')).toBe('₹1,00,00,000.00');
    expect(formatINR('-4500.25')).toBe('-₹4,500.25');
  });

  it('computes exact valuation and preserves historical snapshot prices', () => {
    const state = createInitialDemoState();
    const { summary } = calculateValuation(
      state.products,
      state.counts,
      state.snapshots,
      state.financialEntries
    );

    expect(summary.totalProducts).toBe(12);
    expect(summary.countedProducts).toBe(8);
    expect(summary.remainingProducts).toBe(4);
    expect(summary.needsReviewProducts).toBe(1);
    expect(Number(summary.stockPurchaseValue)).toBeGreaterThan(0);
    expect(Number(summary.estimatedSellingValue)).toBeGreaterThan(
      Number(summary.stockPurchaseValue)
    );

    // Updating a product master price should NOT alter historical session snapshot valuation
    const updated = applyProductUpsert(state, {
      id: 'prod-1',
      code: 'GR-101',
      name: 'Sona Masoori Rice (25 kg Bag)',
      category: 'Groceries',
      unit: 'boxes',
      purchasePrice: '9999.00',
      sellingPrice: '10999.00',
    });
    expect(updated.ok).toBe(true);

    const afterPriceEdit = calculateValuation(
      updated.state.products,
      updated.state.counts,
      updated.state.snapshots,
      updated.state.financialEntries
    );
    expect(afterPriceEdit.summary.stockPurchaseValue).toBe(summary.stockPurchaseValue);
  });
});

describe('Excel Import Validation & Export', () => {
  it('flags duplicates, missing names, invalid prices, unsupported units, and existing updates', () => {
    const state = createInitialDemoState();
    const mapping: ColumnMapping = {
      code: 'Code',
      name: 'Name',
      category: 'Category',
      unit: 'Unit',
      purchasePrice: 'Purchase',
      sellingPrice: 'Selling',
    };

    const rows = [
      { Code: 'NEW-1', Name: 'Valid Item', Category: 'Snacks', Unit: 'packets', Purchase: '20', Selling: '25' },
      { Code: 'NEW-1', Name: 'Duplicate Code', Category: 'Snacks', Unit: 'packets', Purchase: '20', Selling: '25' },
      { Code: 'NEW-2', Name: '', Category: 'Snacks', Unit: 'pieces', Purchase: '10', Selling: '15' },
      { Code: 'NEW-3', Name: 'Bad Unit', Category: 'Snacks', Unit: '???', Purchase: '10', Selling: '15' },
      { Code: 'NEW-4', Name: 'Bad Price', Category: 'Snacks', Unit: 'kg', Purchase: '-5', Selling: 'abc' },
      { Code: 'GR-101', Name: 'Rice Updated', Category: 'Groceries', Unit: 'boxes', Purchase: '1200', Selling: '1380' },
    ];

    const result = validateImportRows(rows, mapping, state.products);
    expect(result.newCount).toBe(1);
    expect(result.updateCount).toBe(1);
    expect(result.errorCount).toBe(4);
    expect(result.rows[1].isDuplicateInFile).toBe(true);
    expect(result.rows[2].errors).toContain('Missing product name');
    expect(result.rows[3].errors[0]).toContain('Unsupported unit');
    expect(result.rows[4].errors.length).toBeGreaterThanOrEqual(2);
    expect(result.rows[5].willUpdateExisting).toBe(true);
  });

  it('supports electrical & plumbing units, abbreviations, and custom units', () => {
    expect(normalizeUnit('pc')).toBe('pieces');
    expect(normalizeUnit('Roll')).toBe('rolls');
    expect(normalizeUnit('m')).toBe('metres');
    expect(normalizeUnit('Coil')).toBe('coils');
    expect(normalizeUnit('Length')).toBe('lengths');
    expect(normalizeUnit('Set')).toBe('sets');
    expect(normalizeUnit('Pair')).toBe('pairs');
    expect(normalizeUnit('Bottle')).toBe('bottles');
    expect(normalizeUnit('Bundle')).toBe('bundles');
    expect(normalizeUnit('Bag')).toBe('bags');
    expect(normalizeUnit('Carton')).toBe('cartons');
    expect(normalizeUnit('sq ft')).toBe('sq_ft');
    expect(normalizeUnit('Spool')).toBe('Spool');
  });

  it('builds and parses an Excel buffer cleanly for report exports', () => {
    const buf = buildExcelBuffer('Stock Register', [
      { Code: 'GR-101', Product: 'Rice', Qty: 24, Value: 28320 },
    ]);
    const parsed = parseSpreadsheetBuffer(buf);
    expect(parsed.headers).toEqual(['Code', 'Product', 'Qty', 'Value']);
    expect(parsed.rows[0].Code).toBe('GR-101');
    expect(parsed.rows[0].Qty).toBe('24');
  });
});

describe('Multi-user Counting, Conflicts, Locking & Permissions', () => {
  it('allows multiple counters to update different products and rejects invalid quantities', () => {
    let state = createInitialDemoState();

    // Counter 1 updates prod-7
    state = { ...state, currentUserId: 'user-counter-1' };
    const invalid = applyStockCount(state, { productId: 'prod-7', quantity: '' });
    expect(invalid.ok).toBe(false);

    const res1 = applyStockCount(state, { productId: 'prod-7', quantity: '18', expectedVersion: 1 });
    expect(res1.ok).toBe(true);
    state = res1.state;

    // Supervisor updates prod-11
    state = { ...state, currentUserId: 'user-supervisor' };
    const res2 = applyStockCount(state, { productId: 'prod-11', quantity: '30', expectedVersion: 1 });
    expect(res2.ok).toBe(true);
    expect(res2.state.counts.find((c) => c.productId === 'prod-7')?.countedQuantity).toBe('18');
    expect(res2.state.counts.find((c) => c.productId === 'prod-11')?.countedQuantity).toBe('30');
  });

  it('detects conflicting concurrent edits via version check', () => {
    const state = createInitialDemoState();
    const first = applyStockCount(state, {
      productId: 'prod-7',
      quantity: '15',
      expectedVersion: 1,
    });
    expect(first.ok).toBe(true);

    // Second user submits with stale expectedVersion = 1
    const stale = applyStockCount(first.state, {
      productId: 'prod-7',
      quantity: '20',
      expectedVersion: 1,
    });
    expect(stale.ok).toBe(false);
    expect(stale.conflict).toBe(true);
  });

  it('requires Supervisor/Owner approval when a Counter edits an already-counted item', () => {
    let state = createInitialDemoState();
    state = { ...state, currentUserId: 'user-counter-1' };

    const edit = applyStockCount(state, {
      productId: 'prod-1', // already counted
      quantity: '26',
      expectedVersion: 1,
      reason: 'Found 2 extra bags',
    });
    expect(edit.ok).toBe(true);
    expect(edit.requiresApproval).toBe(true);
    expect(edit.state.counts.find((c) => c.productId === 'prod-1')?.status).toBe('needs_review');

    // Counter cannot approve their own correction
    const counterApprove = applyCorrectionDecision(edit.state, edit.state.corrections[0].id, 'approved');
    expect(counterApprove.ok).toBe(false);

    // Supervisor approves correction
    const supState = { ...edit.state, currentUserId: 'user-supervisor' };
    const approved = applyCorrectionDecision(supState, supState.corrections[0].id, 'approved');
    expect(approved.ok).toBe(true);
    expect(approved.state.counts.find((c) => c.productId === 'prod-1')?.countedQuantity).toBe('26');
    expect(approved.state.counts.find((c) => c.productId === 'prod-1')?.status).toBe('counted');
  });

  it('enforces session locking and role permissions', () => {
    let state = createInitialDemoState();
    expect(getPermissions('counter').canManageFinancials).toBe(false);
    expect(getPermissions('supervisor').canApproveCorrections).toBe(true);
    expect(getPermissions('owner').canLockSession).toBe(true);

    // Counter cannot lock session
    state = { ...state, currentUserId: 'user-counter-1' };
    expect(applySessionLock(state, true).ok).toBe(false);

    // Owner locks session
    state = { ...state, currentUserId: 'user-owner' };
    const locked = applySessionLock(state, true);
    expect(locked.ok).toBe(true);
    expect(locked.state.session.status).toBe('locked');

    // Cannot submit counts once locked
    const blockedCount = applyStockCount(locked.state, {
      productId: 'prod-7',
      quantity: '10',
    });
    expect(blockedCount.ok).toBe(false);
  });

  it('allows a counter to add a missing product while counting and flags it for owner review', () => {
    let state = createInitialDemoState();
    state = { ...state, currentUserId: 'user-counter-1' };

    const added = applyProductUpsert(state, {
      code: 'EL-901',
      name: 'PVC Conduit 20mm',
      category: 'Electrical',
      unit: 'lengths',
      purchasePrice: '0',
      sellingPrice: '0',
    });
    expect(added.ok).toBe(true);
    const createdProd = added.state.products.find((p) => p.code === 'EL-901');
    expect(createdProd).toBeDefined();
    const createdCount = added.state.counts.find((c) => c.productId === createdProd!.id);
    expect(createdCount?.status).toBe('needs_review');

    // Counter cannot edit an existing product's prices
    const editExisting = applyProductUpsert(added.state, {
      id: 'prod-1',
      code: 'GR-101',
      name: 'Sona Masoori Rice',
      category: 'Groceries',
      unit: 'boxes',
      purchasePrice: '1',
      sellingPrice: '1',
    });
    expect(editExisting.ok).toBe(false);
  });
});
