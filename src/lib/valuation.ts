import Decimal from 'decimal.js';
import { toDecimal } from './currency';
import {
  FinancialEntry,
  Product,
  SessionPriceSnapshot,
  StockCount,
} from '@/types/stockly';

export interface ValuationSummary {
  stockPurchaseValue: string;
  estimatedSellingValue: string;
  estimatedGrossMargin: string;
  cashAndBank: string;
  otherAssets: string;
  receivables: string;
  supplierPayables: string;
  loansAndLiabilities: string;
  expenses: string;
  totalLiabilities: string;
  adjustments: string;
  eligibleBusinessAssets: string;
  netBusinessAssets: string;
  totalProducts: number;
  countedProducts: number;
  remainingProducts: number;
  needsReviewProducts: number;
  completionPercent: number;
}

export interface ProductValuationRow {
  productId: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  purchasePrice: string;
  sellingPrice: string;
  countedQuantity: string | null;
  status: StockCount['status'];
  purchaseValue: string;
  sellingValue: string;
  countedByName: string | null;
  countedAt: string | null;
}

/**
 * Computes product-level and shop-level valuation using exact Decimal arithmetic.
 * Uses dated session price snapshots when available so historical reports never change
 * if product prices are edited later.
 */
export function calculateValuation(
  products: Product[],
  counts: StockCount[],
  snapshots: SessionPriceSnapshot[],
  financialEntries: FinancialEntry[]
): { summary: ValuationSummary; rows: ProductValuationRow[] } {
  const snapshotMap = new Map<string, SessionPriceSnapshot>();
  for (const snap of snapshots) {
    snapshotMap.set(snap.productId, snap);
  }

  const countMap = new Map<string, StockCount>();
  for (const c of counts) {
    countMap.set(c.productId, c);
  }

  let stockPurchaseTotal = new Decimal(0);
  let estimatedSellingTotal = new Decimal(0);
  let countedProducts = 0;
  let needsReviewProducts = 0;

  const activeProducts = products.filter((p) => p.active);

  const rows: ProductValuationRow[] = activeProducts.map((product) => {
    const snap = snapshotMap.get(product.id);
    const purchasePrice = toDecimal(snap ? snap.purchasePrice : product.purchasePrice);
    const sellingPrice = toDecimal(snap ? snap.sellingPrice : product.sellingPrice);
    const count = countMap.get(product.id);

    const status: StockCount['status'] = count ? count.status : 'pending';
    const hasQty =
      count !== undefined &&
      count.countedQuantity !== null &&
      count.countedQuantity !== '' &&
      status !== 'pending';

    if (status === 'counted') {
      countedProducts += 1;
    } else if (status === 'needs_review') {
      countedProducts += 1;
      needsReviewProducts += 1;
    }

    const qty = hasQty ? toDecimal(count!.countedQuantity) : new Decimal(0);
    const purchaseVal = qty.mul(purchasePrice).toDecimalPlaces(2);
    const sellingVal = qty.mul(sellingPrice).toDecimalPlaces(2);

    stockPurchaseTotal = stockPurchaseTotal.plus(purchaseVal);
    estimatedSellingTotal = estimatedSellingTotal.plus(sellingVal);

    return {
      productId: product.id,
      code: snap ? snap.productCode : product.code,
      name: snap ? snap.productName : product.name,
      category: snap ? snap.category : product.category,
      unit: snap ? snap.unit : product.unit,
      purchasePrice: purchasePrice.toFixed(2),
      sellingPrice: sellingPrice.toFixed(2),
      countedQuantity: hasQty ? count!.countedQuantity : null,
      status,
      purchaseValue: purchaseVal.toFixed(2),
      sellingValue: sellingVal.toFixed(2),
      countedByName: count?.countedByName ?? null,
      countedAt: count?.countedAt ?? null,
    };
  });

  const estimatedGrossMargin = estimatedSellingTotal.minus(stockPurchaseTotal);

  let cashAndBank = new Decimal(0);
  let otherAssets = new Decimal(0);
  let receivables = new Decimal(0);
  let supplierPayables = new Decimal(0);
  let loansAndLiabilities = new Decimal(0);
  let expenses = new Decimal(0);
  let adjustments = new Decimal(0);

  for (const entry of financialEntries) {
    const amt = toDecimal(entry.amount);
    switch (entry.category) {
      case 'cash':
      case 'bank':
        cashAndBank = cashAndBank.plus(amt);
        break;
      case 'other_assets':
        otherAssets = otherAssets.plus(amt);
        break;
      case 'receivables':
        receivables = receivables.plus(amt);
        break;
      case 'supplier_payables':
        supplierPayables = supplierPayables.plus(amt);
        break;
      case 'loans_liabilities':
        loansAndLiabilities = loansAndLiabilities.plus(amt);
        break;
      case 'expenses':
        expenses = expenses.plus(amt);
        break;
      case 'adjustments':
        adjustments = adjustments.plus(amt);
        break;
    }
  }

  const totalLiabilities = supplierPayables.plus(loansAndLiabilities).plus(expenses);
  const eligibleBusinessAssets = stockPurchaseTotal
    .plus(cashAndBank)
    .plus(otherAssets)
    .plus(adjustments);

  // Net business assets = Eligible business assets + receivables - liabilities
  const netBusinessAssets = eligibleBusinessAssets
    .plus(receivables)
    .minus(totalLiabilities);

  const totalProducts = activeProducts.length;
  const remainingProducts = Math.max(0, totalProducts - countedProducts);
  const completionPercent =
    totalProducts === 0 ? 0 : Math.round((countedProducts / totalProducts) * 100);

  return {
    summary: {
      stockPurchaseValue: stockPurchaseTotal.toFixed(2),
      estimatedSellingValue: estimatedSellingTotal.toFixed(2),
      estimatedGrossMargin: estimatedGrossMargin.toFixed(2),
      cashAndBank: cashAndBank.toFixed(2),
      otherAssets: otherAssets.toFixed(2),
      receivables: receivables.toFixed(2),
      supplierPayables: supplierPayables.toFixed(2),
      loansAndLiabilities: loansAndLiabilities.toFixed(2),
      expenses: expenses.toFixed(2),
      totalLiabilities: totalLiabilities.toFixed(2),
      adjustments: adjustments.toFixed(2),
      eligibleBusinessAssets: eligibleBusinessAssets.toFixed(2),
      netBusinessAssets: netBusinessAssets.toFixed(2),
      totalProducts,
      countedProducts,
      remainingProducts,
      needsReviewProducts,
      completionPercent,
    },
    rows,
  };
}
