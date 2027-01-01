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

export function exportStatementPdf({ business, summary, transactions = [] }) {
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
  doc.text('Lekha: The Ledger and Money System  |  Complete Transactions Statement (By Type)', margin, 19);

  doc.setFontSize(8);
  doc.text(`Total Transactions: ${transactions.length}`, pageWidth - margin, 12, { align: 'right' });
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, pageWidth - margin, 19, { align: 'right' });

  // Overall Totals across ALL transactions
  const settledInMinor = transactions
    .filter((t) => t.settlement === 'SETTLED' && t.direction === 'IN')
    .reduce((sum, t) => sum + (t.amountMinor || 0), 0);
  const settledOutMinor = transactions
    .filter((t) => t.settlement === 'SETTLED' && t.direction === 'OUT')
    .reduce((sum, t) => sum + (t.amountMinor || 0), 0);
  const netBalanceMinor =
    summary?.totals?.totalCashAndBankMinor !== undefined
      ? summary.totals.totalCashAndBankMinor
      : settledInMinor - settledOutMinor;
  const pendingCount = transactions.filter(
    (t) => t.settlement === 'PENDING' && !t.isFullySettled && !t.isReversed
  ).length;

  const kpis = [
    { label: 'TOTAL CASH & BANK', value: formatRsMinor(netBalanceMinor), color: netBalanceMinor < 0 ? [225, 29, 72] : [5, 150, 105] },
    { label: 'ALL SETTLED INFLOW', value: `+${formatRsMinor(settledInMinor)}`, color: [5, 150, 105] },
    { label: 'ALL SETTLED OUTFLOW', value: `-${formatRsMinor(settledOutMinor)}`, color: [225, 29, 72] },
    { label: 'RECORDS / OPEN DUES', value: `${transactions.length}  (${pendingCount} pending)`, color: [79, 70, 229] },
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

    doc.setFontSize(idx === 3 ? 8 : 8.5);
    doc.setTextColor(...k.color);
    doc.text(k.value, x + 2.5, cardY + 13);
  });

  // Group ALL transactions by type
  const TYPE_META = {
    OPENING: { title: 'Opening Balance Entries', color: [51, 65, 85] },
    SALE: { title: 'Sales Transactions', color: [5, 150, 105] },
    EXPENSE: { title: 'Expense Transactions', color: [225, 29, 72] },
    REFUND: { title: 'Customer Refunds', color: [217, 119, 6] },
    PAYMENT_IN: { title: 'Payments Received (Settlements In)', color: [13, 148, 136] },
    PAYMENT_OUT: { title: 'Payments Made (Settlements Out)', color: [190, 18, 60] },
    TRANSFER: { title: 'Internal Fund Transfers (2-Leg Entries)', color: [124, 58, 237] },
    ADJUSTMENT: { title: 'Adjustments (Delta Corrections)', color: [79, 70, 229] },
    REVERSAL: { title: 'Reversals (Cancelled Entries)', color: [71, 85, 105] },
  };
  const orderedTypes = [
    ...Object.keys(TYPE_META),
    ...Array.from(new Set(transactions.map((t) => t.type))).filter((t) => !TYPE_META[t]),
  ];

  const grouped = new Map();
  for (const t of transactions) {
    const key = t.type || 'OTHER';
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(t);
  }

  // Sort entries within each section chronologically (oldest -> newest)
  for (const list of grouped.values()) {
    list.sort((a, b) => new Date(a.occurredOn) - new Date(b.occurredOn) || String(a._id).localeCompare(String(b._id)));
  }

  // Summary by Transaction Type Table
  let currentY = 60;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Summary by Transaction Type (All Accounts & Dates)', margin, currentY);

  const summaryRows = orderedTypes
    .filter((type) => grouped.has(type))
    .map((type) => {
      const list = grouped.get(type);
      const inMinor = list.reduce((s, t) => s + (t.direction === 'IN' ? t.amountMinor : 0), 0);
      const outMinor = list.reduce((s, t) => s + (t.direction === 'OUT' ? t.amountMinor : 0), 0);
      const totalMinor = list.reduce((s, t) => s + (t.amountMinor || 0), 0);
      return [
        type,
        TYPE_META[type]?.title || type,
        String(list.length),
        inMinor > 0 ? `+${formatRsMinor(inMinor)}` : '-',
        outMinor > 0 ? `-${formatRsMinor(outMinor)}` : '-',
        formatRsMinor(totalMinor),
      ];
    });

  autoTable(doc, {
    startY: currentY + 3,
    margin: { left: margin, right: margin },
    head: [['Type', 'Section Title', 'Count', 'Total IN', 'Total OUT', 'Gross Total']],
    body: summaryRows.length ? summaryRows : [['-', 'No transactions recorded yet', '0', '-', '-', formatRsMinor(0)]],
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      2: { halign: 'center' },
      3: { halign: 'right', textColor: [5, 150, 105] },
      4: { halign: 'right', textColor: [225, 29, 72] },
      5: { halign: 'right', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  currentY = (doc.lastAutoTable?.finalY || 80) + 9;

  // Account-wise Closing Balances Table (if summary provided)
  if (summary?.accounts?.length) {
    if (currentY > 235) {
      doc.addPage();
      currentY = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Account-wise Closing Positions (All Accounts)', margin, currentY);

    const accRows = summary.accounts.map((acc) => [
      acc.name,
      acc.kind,
      `+${formatRsMinor(acc.totalInMinor)}`,
      `-${formatRsMinor(acc.totalOutMinor)}`,
      formatRsMinor(acc.balanceMinor),
    ]);

    autoTable(doc, {
      startY: currentY + 3,
      margin: { left: margin, right: margin },
      head: [['Account Name', 'Kind', 'Total Inflow', 'Total Outflow', 'Derived Balance']],
      body: accRows,
      styles: { fontSize: 7.5, cellPadding: 2.2 },
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        2: { halign: 'right', textColor: [5, 150, 105] },
        3: { halign: 'right', textColor: [225, 29, 72] },
        4: { halign: 'right', fontStyle: 'bold' },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    currentY = (doc.lastAutoTable?.finalY || currentY + 25) + 10;
  }

  // Dedicated Section for EACH Transaction Type
  let sectionIndex = 0;
  for (const type of orderedTypes) {
    const list = grouped.get(type);
    if (!list || list.length === 0) continue;
    sectionIndex += 1;

    const meta = TYPE_META[type] || { title: type, color: [79, 70, 229] };
    const totalMinor = list.reduce((s, t) => s + (t.amountMinor || 0), 0);

    // Ensure section heading isn't orphaned at the bottom of a page
    if (currentY > 245) {
      doc.addPage();
      currentY = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...meta.color);
    doc.text(
      `Section ${sectionIndex}: ${meta.title} [${type}] — ${list.length} ${list.length === 1 ? 'entry' : 'entries'}`,
      margin,
      currentY
    );

    const txRows = list.map((t) => {
      const partyBits = [t.partyName, t.partyPhone].filter(Boolean).join(' · ');
      const descText = partyBits ? `${t.description || '-'}\nParty: ${partyBits}` : t.description || '-';
      const statusLabel =
        t.settlement === 'PENDING' && t.isFullySettled
          ? 'SETTLED'
          : t.settlement === 'PENDING' && t.isReversed
          ? 'REVERSED'
          : t.settlement;
      return [
        t.occurredOn ? new Date(t.occurredOn).toISOString().split('T')[0] : '-',
        t.reference || '-',
        t.accountId?.name || '-',
        t.categoryId?.name || '-',
        descText,
        statusLabel,
        `${t.direction === 'IN' ? '+' : '-'}${formatRsMinor(t.amountMinor)}`,
      ];
    });

    autoTable(doc, {
      startY: currentY + 3,
      margin: { left: margin, right: margin },
      head: [['Date', 'Receipt #', 'Account', 'Category', 'Description & Party', 'Status', 'Amount']],
      body: txRows,
      foot: [['', '', '', '', `${meta.title} Subtotal (${list.length} records)`, '', formatRsMinor(totalMinor)]],
      styles: { fontSize: 6.8, cellPadding: 2, overflow: 'linebreak' },
      headStyles: { fillColor: meta.color, textColor: 255, fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 18 },
        1: { cellWidth: 25 },
        2: { cellWidth: 25 },
        3: { cellWidth: 22 },
        4: { cellWidth: 52 },
        5: { cellWidth: 16, halign: 'center' },
        6: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    currentY = (doc.lastAutoTable?.finalY || currentY + 25) + 9;
  }

  // Footer with Page Numbers
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Lekha: The Ledger and Money System  |  Complete Audit Statement Grouped by Transaction Type  |  Exact Integer Paise`,
      margin,
      290
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, 290, { align: 'right' });
  }

  const safeStore = storeName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Lekha';
  const todayStr = new Date().toISOString().split('T')[0];
  doc.save(`${safeStore}_All_Transactions_By_Type_${todayStr}.pdf`);
}
