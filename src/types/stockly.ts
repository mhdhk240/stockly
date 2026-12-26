export type UserRole = 'owner' | 'supervisor' | 'counter';

export type ProductUnit = 'pieces' | 'packets' | 'boxes' | 'kilograms' | 'litres';

export const PRODUCT_UNITS: { value: ProductUnit; label: string; shortLabel: string }[] = [
  { value: 'pieces', label: 'Pieces', shortLabel: 'pcs' },
  { value: 'packets', label: 'Packets', shortLabel: 'pkts' },
  { value: 'boxes', label: 'Boxes', shortLabel: 'boxes' },
  { value: 'kilograms', label: 'Kilograms', shortLabel: 'kg' },
  { value: 'litres', label: 'Litres', shortLabel: 'L' },
];

export interface ShopMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  assignedCategories: string[];
  active: boolean;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: ProductUnit;
  purchasePrice: string; // Decimal string for exact arithmetic
  sellingPrice: string;  // Decimal string for exact arithmetic
  assignedToUserId?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PriceHistoryEntry {
  id: string;
  productId: string;
  purchasePrice: string;
  sellingPrice: string;
  changedBy: string;
  changedAt: string;
  reason?: string;
}

export type SessionStatus = 'active' | 'review' | 'locked';

export interface StockSession {
  id: string;
  shopName: string;
  name: string; // e.g. "FY 2026-27 Annual Stock Count"
  sessionDate: string; // ISO date YYYY-MM-DD
  valuationBasis: string; // e.g. "Lower of cost or net realisable value (Purchase Cost Basis)"
  status: SessionStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
  createdAt: string;
}

export interface SessionPriceSnapshot {
  sessionId: string;
  productId: string;
  productCode: string;
  productName: string;
  category: string;
  unit: ProductUnit;
  purchasePrice: string;
  sellingPrice: string;
  snapshotDate: string;
}

export type CountStatus = 'pending' | 'counted' | 'needs_review';

export interface StockCount {
  id: string;
  sessionId: string;
  productId: string;
  countedQuantity: string | null; // null when pending
  status: CountStatus;
  countedByUserId: string | null;
  countedByName: string | null;
  countedAt: string | null;
  notes?: string;
  version: number; // Optimistic concurrency version
  updatedAt: string;
}

export type CorrectionStatus = 'pending' | 'approved' | 'rejected';

export interface CountCorrection {
  id: string;
  sessionId: string;
  productId: string;
  productName: string;
  previousQuantity: string | null;
  requestedQuantity: string;
  reason: string;
  requestedByUserId: string;
  requestedByName: string;
  requestedAt: string;
  status: CorrectionStatus;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
}

export type FinancialCategory =
  | 'cash'
  | 'bank'
  | 'receivables'
  | 'supplier_payables'
  | 'loans_liabilities'
  | 'other_assets'
  | 'adjustments';

export const FINANCIAL_CATEGORIES: {
  value: FinancialCategory;
  label: string;
  description: string;
  group: 'asset' | 'receivable' | 'liability' | 'adjustment';
}[] = [
  {
    value: 'cash',
    label: 'Cash in Hand',
    description: 'Physical cash in the shop register and safe',
    group: 'asset',
  },
  {
    value: 'bank',
    label: 'Bank Balances',
    description: 'Money currently in shop bank accounts',
    group: 'asset',
  },
  {
    value: 'receivables',
    label: 'Customer Receivables',
    description: 'Money customers owe the shop on credit',
    group: 'receivable',
  },
  {
    value: 'supplier_payables',
    label: 'Supplier Payables',
    description: 'Money the shop owes to suppliers and wholesalers',
    group: 'liability',
  },
  {
    value: 'loans_liabilities',
    label: 'Loans & Other Liabilities',
    description: 'Bank loans, personal business loans, or unpaid bills',
    group: 'liability',
  },
  {
    value: 'other_assets',
    label: 'Other Business Assets',
    description: 'Equipment, fixtures, deposits, or other eligible shop assets',
    group: 'asset',
  },
  {
    value: 'adjustments',
    label: 'Financial Adjustments',
    description: 'Damaged stock write-offs or approved accounting adjustments (can be negative)',
    group: 'adjustment',
  },
];

export interface FinancialEntry {
  id: string;
  sessionId: string;
  category: FinancialCategory;
  description: string;
  amount: string; // Decimal string
  entryDate: string; // YYYY-MM-DD
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface Shareholder {
  id: string;
  name: string;
  ownershipPercent: string; // Decimal string, e.g. "50.00"
  approvedDistribution: string; // Decimal string, e.g. "0.00"
  notes?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: 'product' | 'count' | 'correction' | 'session' | 'financial' | 'shareholder' | 'import' | 'member';
  entityId: string;
  summary: string;
}
