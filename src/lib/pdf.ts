import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatINR, formatQuantity } from './currency';
import { ProductValuationRow, ValuationSummary } from './valuation';
import { Shareholder, StockSession } from '@/types/stockly';

export type ReportTab = 'stock_register' | 'counting_progress' | 'financial_summary' | 'shareholder_report';

export function exportReportToPDF(params: {
  reportType: ReportTab;
  session: StockSession;
  summary: ValuationSummary;
  rows: ProductValuationRow[];
  shareholders: Shareholder[];
  isDraft: boolean;
}): void {
  const { reportType, session, summary, rows, shareholders, isDraft } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header
  doc.setFontSize(16);
  doc.setTextColor(36, 92, 69); // Forest green #245C45
  doc.text('Stockly — ' + session.shopName, 14, 18);

  doc.setFontSize(11);
  doc.setTextColor(36, 40, 36);
  const titles: Record<ReportTab, string> = {
    stock_register: 'Stock Register Report',
    counting_progress: 'Counting Progress Report',
    financial_summary: 'Financial Summary Report',
    shareholder_report: 'Shareholder Report',
  };
  doc.text(titles[reportType], 14, 25);

  doc.setFontSize(9);
  doc.setTextColor(92, 99, 92);
  const statusLabel = isDraft
    ? 'DRAFT REPORT (Session In Progress)'
    : `FINAL REPORT — Approved (${session.approvedBy ?? 'Owner'})`;
  doc.text(`Session: ${session.name} | Date: ${session.sessionDate}`, 14, 31);
  doc.text(`Valuation Basis: ${session.valuationBasis}`, 14, 36);
  doc.text(`Status: ${statusLabel}`, 14, 41);

  if (reportType === 'stock_register') {
    autoTable(doc, {
      startY: 47,
      head: [['Code', 'Product', 'Unit', 'Qty', 'Purchase', 'Selling', 'Purchase Val', 'Selling Val']],
      body: rows.map((r) => [
        r.code,
        r.name,
        r.unit,
        formatQuantity(r.countedQuantity),
        formatINR(r.purchasePrice),
        formatINR(r.sellingPrice),
        formatINR(r.purchaseValue),
        formatINR(r.sellingValue),
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [36, 92, 69] },
      foot: [[
        'TOTAL',
        `${rows.length} items`,
        '',
        '',
        '',
        '',
        formatINR(summary.stockPurchaseValue),
        formatINR(summary.estimatedSellingValue),
      ]],
      footStyles: { fillColor: [240, 244, 241], textColor: [36, 40, 36], fontStyle: 'bold' },
    });
  } else if (reportType === 'counting_progress') {
    autoTable(doc, {
      startY: 47,
      head: [['Code', 'Product', 'Category', 'Status', 'Qty', 'Counted By']],
      body: rows.map((r) => [
        r.code,
        r.name,
        r.category,
        r.status === 'counted' ? 'Counted' : r.status === 'needs_review' ? 'Needs Review' : 'Pending',
        formatQuantity(r.countedQuantity),
        r.countedByName ?? '—',
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [36, 92, 69] },
    });
  } else if (reportType === 'financial_summary') {
    autoTable(doc, {
      startY: 47,
      head: [['Line Item', 'Amount']],
      body: [
        ['Stock Valuation (Purchase Cost Basis)', formatINR(summary.stockPurchaseValue)],
        ['Estimated Selling Value (Informational)', formatINR(summary.estimatedSellingValue)],
        ['Estimated Gross Margin (Before Expenses)', formatINR(summary.estimatedGrossMargin)],
        ['Cash & Bank Balances', formatINR(summary.cashAndBank)],
        ['Other Business Assets', formatINR(summary.otherAssets)],
        ['Customer Receivables', formatINR(summary.receivables)],
        ['Supplier Payables (Less)', formatINR(summary.supplierPayables)],
        ['Loans & Other Liabilities (Less)', formatINR(summary.loansAndLiabilities)],
        ['Net Business Assets', formatINR(summary.netBusinessAssets)],
      ],
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [36, 92, 69] },
    });
  } else {
    autoTable(doc, {
      startY: 47,
      head: [['Shareholder', 'Ownership %', 'Share of Net Assets', 'Zakat (2.5%)', 'Approved Distribution']],
      body: shareholders.map((s) => {
        const sharePct = parseFloat(s.ownershipPercent) / 100;
        const netShareNum = Math.max(0, parseFloat(summary.netBusinessAssets) * sharePct);
        const netShare = (parseFloat(summary.netBusinessAssets) * sharePct).toFixed(2);
        const zakat = (netShareNum * 0.025).toFixed(2);
        return [
          s.name,
          `${s.ownershipPercent}%`,
          formatINR(netShare),
          formatINR(zakat),
          formatINR(s.approvedDistribution),
        ];
      }),
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [36, 92, 69] },
    });
  }

  doc.save(`stockly-${reportType}-${session.sessionDate}.pdf`);
}
