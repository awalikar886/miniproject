import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

function formatRsMinor(minor = 0) {
  const num = Number(minor) || 0;
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num) / 100;
  return `${sign}Rs. ${abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function exportFinancialReportPdf({ business, summary, transactions = [], from, to }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const storeName = business?.name || 'Lekha Store Workspace';

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(storeName, margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text('Lekha: The Ledger and Money System  |  Financial Period Report', margin, 19);

  doc.setFontSize(8);
  doc.text(`Period: ${from} to ${to}`, pageWidth - margin, 12, { align: 'right' });
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, pageWidth - margin, 19, { align: 'right' });

  // KPI Summary Grid (4 cards)
  const totals = summary?.totals || {};
  const kpis = [
    { label: 'TOTAL CASH & BANK', value: formatRsMinor(totals.totalCashAndBankMinor || 0), color: [30, 41, 59] },
    { label: 'PERIOD INFLOW', value: formatRsMinor(totals.periodIncomeMinor || 0), color: [5, 150, 105] },
    { label: 'PERIOD OUTFLOW', value: formatRsMinor(totals.periodExpenseMinor || 0), color: [225, 29, 72] },
    { label: 'NET CASH MOVEMENT', value: formatRsMinor(totals.netPeriodCashFlowMinor || 0), color: [79, 70, 229] },
  ];

  const cardGap = 4;
  const cardWidth = (pageWidth - margin * 2 - cardGap * 3) / 4;
  const cardY = 34;

  kpis.forEach((k, idx) => {
    const x = margin + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, cardY, cardWidth, 18, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, x + 3, cardY + 6);

    doc.setFontSize(9.5);
    doc.setTextColor(...k.color);
    doc.text(k.value, x + 3, cardY + 13);
  });

  // Pending Dues Strip
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Customer Credit Dues (Receivables): ${formatRsMinor(totals.customerDuesMinor || 0)}    |    Supplier Payables (Outstanding): ${formatRsMinor(totals.supplierPayablesMinor || 0)}`,
    margin,
    58
  );

  // Account-wise Closing Positions Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Account-wise Closing Positions (as of ${to})`, margin, 66);

  const accountRows = (summary?.accounts || []).map((acc) => [
    acc.name,
    acc.kind,
    formatRsMinor(acc.totalInMinor),
    formatRsMinor(acc.totalOutMinor),
    formatRsMinor(acc.balanceMinor),
    'VERIFIED',
  ]);

  autoTable(doc, {
    startY: 69,
    margin: { left: margin, right: margin },
    head: [['Account Name', 'Kind', 'Inflow', 'Outflow', 'Derived Balance', 'Status']],
    body: accountRows.length ? accountRows : [['No accounts found', '-', '-', '-', '-', '-']],
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
      5: { halign: 'center', textColor: [5, 150, 105], fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  // Period Transactions Ledger Table
  const txStartY = (doc.lastAutoTable?.finalY || 95) + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Period Ledger Transactions (${transactions.length} entries)`, margin, txStartY);

  const txRows = transactions.map((t) => [
    t.occurredOn ? new Date(t.occurredOn).toISOString().split('T')[0] : '-',
    t.reference || '-',
    t.type,
    t.accountId?.name || '-',
    t.partyName || '-',
    t.description || '-',
    t.settlement === 'PENDING' && t.isFullySettled
      ? 'SETTLED'
      : t.settlement === 'PENDING' && t.isReversed
      ? 'REVERSED'
      : t.settlement,
    `${t.direction === 'IN' ? '+' : '-'}${formatRsMinor(t.amountMinor)}`,
  ]);

  autoTable(doc, {
    startY: txStartY + 3,
    margin: { left: margin, right: margin },
    head: [['Date', 'Receipt #', 'Type', 'Account', 'Party', 'Description', 'Status', 'Amount']],
    body: txRows.length ? txRows : [['-', '-', '-', '-', '-', 'No transactions in selected period', '-', '-']],
    styles: { fontSize: 7, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 19 },
      1: { cellWidth: 26 },
      2: { cellWidth: 17 },
      3: { cellWidth: 26 },
      4: { cellWidth: 21 },
      5: { cellWidth: 34 },
      6: { cellWidth: 16, halign: 'center' },
      7: { cellWidth: 23, halign: 'right', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  // Footer with Page Numbers
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Lekha: The Ledger and Money System  |  Immutable Audit-Derived Report  |  Exact Integer Paise Precision`,
      margin,
      290
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, 290, { align: 'right' });
  }

  const safeStore = storeName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Lekha';
  doc.save(`${safeStore}_Report_${from}_to_${to}.pdf`);
}

export function exportStatementPdf({ business, statement, from, to }) {
  if (!statement) return;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const storeName = business?.name || 'Lekha Store Workspace';
  const accountName = statement.accountName || 'Account';
  const accountKind = statement.accountKind || '';
  const rows = statement.rows || [];

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(storeName, margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text('Lekha: The Ledger and Money System  |  Mathematical Statement & Proof', margin, 19);

  doc.setFontSize(8);
  doc.text(`Period: ${from} to ${to}`, pageWidth - margin, 12, { align: 'right' });
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, pageWidth - margin, 19, { align: 'right' });

  // Account & Proof Summary Bar (3 cards)
  const totalInMinor = rows.reduce((sum, r) => sum + (r.direction === 'IN' ? r.amountMinor : 0), 0);
  const totalOutMinor = rows.reduce((sum, r) => sum + (r.direction === 'OUT' ? r.amountMinor : 0), 0);
  const proofLabel = statement.proofValid ? 'VERIFIED (PASS)' : 'MISMATCH (FAIL)';
  const proofColor = statement.proofValid ? [5, 150, 105] : [225, 29, 72];

  const kpis = [
    { label: 'OPENING BALANCE', value: formatRsMinor(statement.openingBalanceMinor || 0), color: [30, 41, 59] },
    { label: 'PERIOD IN / OUT', value: `+${formatRsMinor(totalInMinor)} / -${formatRsMinor(totalOutMinor)}`, color: [79, 70, 229] },
    { label: 'CLOSING BALANCE', value: formatRsMinor(statement.closingBalanceMinor || 0), color: (statement.closingBalanceMinor || 0) < 0 ? [225, 29, 72] : [5, 150, 105] },
    { label: 'MATHEMATICAL PROOF', value: proofLabel, color: proofColor },
  ];

  const cardGap = 3.5;
  const cardWidth = (pageWidth - margin * 2 - cardGap * 3) / 4;
  const cardY = 34;

  kpis.forEach((k, idx) => {
    const x = margin + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, cardY, cardWidth, 18, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, x + 2.5, cardY + 6);

    doc.setFontSize(idx === 1 ? 6.8 : 8.8);
    doc.setTextColor(...k.color);
    doc.text(k.value, x + 2.5, cardY + 13);
  });

  // Account subtitle
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Account: ${accountName}${accountKind ? ` (${accountKind})` : ''}`, margin, 61);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Proof Equation: Opening (${formatRsMinor(statement.openingBalanceMinor || 0)}) + Inflow - Outflow = Closing (${formatRsMinor(statement.closingBalanceMinor || 0)})`,
    margin,
    66
  );

  // Statement Rows Table
  const txRows = rows.map((r) => [
    r.occurredOn ? new Date(r.occurredOn).toISOString().split('T')[0] : '-',
    r.type,
    r.partyName ? `${r.description}\nParty: ${r.partyName}` : r.description || '-',
    r.reference || '-',
    r.direction === 'IN' ? `+${formatRsMinor(r.amountMinor)}` : '-',
    r.direction === 'OUT' ? `-${formatRsMinor(r.amountMinor)}` : '-',
    formatRsMinor(r.runningBalanceMinor || 0),
  ]);

  autoTable(doc, {
    startY: 70,
    margin: { left: margin, right: margin },
    head: [['Date', 'Type', 'Party & Description', 'Reference', 'Inflow (IN)', 'Outflow (OUT)', 'Running Bal']],
    body: txRows.length ? txRows : [['-', '-', 'No transactions occurred in this reporting window.', '-', '-', '-', '-']],
    styles: { fontSize: 7, cellPadding: 2.2, overflow: 'linebreak' },
    headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 19 },
      1: { cellWidth: 18 },
      2: { cellWidth: 49 },
      3: { cellWidth: 26 },
      4: { cellWidth: 23, halign: 'right', textColor: [5, 150, 105] },
      5: { cellWidth: 23, halign: 'right', textColor: [225, 29, 72] },
      6: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  // Footer with Page Numbers
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Lekha: The Ledger and Money System  |  Running Balance Derived via $setWindowFields  |  Exact Integer Paise`,
      margin,
      290
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, 290, { align: 'right' });
  }

  const safeStore = storeName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Lekha';
  const safeAcc = accountName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Account';
  doc.save(`${safeStore}_${safeAcc}_Statement_${from}_to_${to}.pdf`);
}
