/**
 * Centralized backend financial calculation engine.
 * All invoice, purchase, quotation, dashboard, analytics, and report math runs here.
 */

const ONES = [
  '', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ',
  'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ',
  'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen ',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

/**
 * Convert numeric monetary amount to Indian currency words.
 */
export function priceToWords(price, currency = 'INR') {
  const unitName = currency === 'USD' ? 'Dollars' : currency === 'EUR' ? 'Euros' : 'Rupees';
  let num = Math.floor(Number(price) || 0);
  if (num <= 0) return `Zero ${unitName} only`;

  const numStr = num.toString();
  if (numStr.length > 9) return 'Overflow';
  const n = ('000000000' + numStr).slice(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return '';

  let str = '';
  str += Number(n[1]) !== 0 ? (ONES[Number(n[1])] || `${TENS[n[1][0]]} ${ONES[n[1][1]]}`) + 'Crore ' : '';
  str += Number(n[2]) !== 0 ? (ONES[Number(n[2])] || `${TENS[n[2][0]]} ${ONES[n[2][1]]}`) + 'Lakh ' : '';
  str += Number(n[3]) !== 0 ? (ONES[Number(n[3])] || `${TENS[n[3][0]]} ${ONES[n[3][1]]}`) + 'Thousand ' : '';
  str += Number(n[4]) !== 0 ? (ONES[Number(n[4])] || `${TENS[n[4][0]]} ${ONES[n[4][1]]}`) + 'Hundred ' : '';
  str += Number(n[5]) !== 0
    ? `${str !== '' ? 'and ' : ''}${ONES[Number(n[5])] || `${TENS[n[5][0]]} ${ONES[n[5][1]]}`}${unitName} `
    : `${unitName} `;
  return `${str.trim()} only`;
}

/**
 * Compute authoritative Sales Invoice totals from items, discount, and payment.
 */
export function computeSaleInvoiceTotals({
  items = [],
  discountAmount = 0,
  amountPaid = 0,
  paymentStatus,
} = {}) {
  let calculatedTax = 0;
  let netTotal = 0;
  let totalQuantity = 0;

  const normalizedItems = (items || []).map((item) => {
    const qty = Number(item.quantity ?? 1);
    const price = Number(item.price ?? item.unitPrice ?? 0);
    const itemDiscount = Number(item.discount || 0);
    const taxRate = item.taxRate !== undefined && item.taxRate !== null && item.taxRate !== ''
      ? Number(item.taxRate)
      : 18;

    const itemSubtotal = (qty * price) - itemDiscount;
    const itemTax = itemSubtotal * (taxRate / 100);
    const itemTotal = itemSubtotal + itemTax;

    netTotal += itemSubtotal;
    calculatedTax += itemTax;
    totalQuantity += qty;

    return {
      name: item.name || item.description || 'Line Item',
      qty,
      price,
      discount: itemDiscount,
      taxRate,
      subtotal: itemSubtotal,
      taxAmount: itemTax,
      total: itemTotal,
    };
  });

  const calculatedDiscount = Number(discountAmount || 0);
  const totalAmount = netTotal + calculatedTax;
  const paidAmount = Number(amountPaid || 0);
  const amountDue = totalAmount - paidAmount;

  let resolvedStatus = paymentStatus;
  if (!resolvedStatus) {
    if (paidAmount >= totalAmount) {
      resolvedStatus = 'Paid';
    } else if (paidAmount > 0) {
      resolvedStatus = 'Partial';
    } else {
      resolvedStatus = 'Pending';
    }
  }

  return {
    items: normalizedItems,
    baseAmount: netTotal,
    taxAmount: calculatedTax,
    cgstAmount: calculatedTax / 2,
    sgstAmount: calculatedTax / 2,
    discountAmount: calculatedDiscount,
    totalAmount,
    totalQuantity,
    amountPaid: paidAmount,
    amountDue,
    paymentStatus: resolvedStatus,
    amountInWords: priceToWords(totalAmount),
  };
}

/**
 * Attach computed invoice summary fields to a persisted SaleInvoice document.
 */
export function enrichSaleInvoice(invoiceDoc) {
  const plain = typeof invoiceDoc.toObject === 'function' ? invoiceDoc.toObject() : { ...invoiceDoc };
  const computed = computeSaleInvoiceTotals({
    items: plain.items || [],
    discountAmount: plain.discountAmount || 0,
    amountPaid: plain.amountPaid || 0,
    paymentStatus: plain.paymentStatus,
  });

  const totalAmountVal = Number(plain.totalAmount ?? plain.total ?? computed.totalAmount) || 0;
  const taxAmountVal = plain.taxAmount !== undefined && plain.taxAmount !== null
    ? Number(plain.taxAmount)
    : computed.taxAmount;
  const baseAmountVal = totalAmountVal - taxAmountVal;
  const amountPaidVal = Number(plain.amountPaid || 0);
  const amountDueVal = plain.amountDue !== undefined && plain.amountDue !== null
    ? Number(plain.amountDue)
    : totalAmountVal - amountPaidVal;

  plain.baseAmount = baseAmountVal;
  plain.summary = {
    items: computed.items,
    baseAmount: baseAmountVal,
    taxAmount: taxAmountVal,
    cgstAmount: taxAmountVal / 2,
    sgstAmount: taxAmountVal / 2,
    totalAmount: totalAmountVal,
    totalQuantity: computed.totalQuantity,
    amountPaid: amountPaidVal,
    amountDue: amountDueVal,
    amountInWords: priceToWords(totalAmountVal),
  };

  return plain;
}

/**
 * Compute Purchase Order subtotal, tax, and total from line items.
 */
export function computePurchaseOrderTotals({ items = [] } = {}) {
  let subtotal = 0;
  let taxAmount = 0;

  (items || []).forEach((item) => {
    const qty = Number(item.quantity || 0);
    const price = Number(item.price || 0);
    const taxRate = item.taxRate !== undefined && item.taxRate !== null && item.taxRate !== ''
      ? Number(item.taxRate)
      : 18;
    const itemSubtotal = qty * price;
    subtotal += itemSubtotal;
    taxAmount += itemSubtotal * (taxRate / 100);
  });

  return {
    subtotal,
    taxAmount,
    totalAmount: subtotal + taxAmount,
  };
}

/**
 * Compute Purchase Entry line totals, charges, grand total, amount due, and payment status.
 */
export function computePurchaseEntryTotals({
  items = [],
  transportationCharges = 0,
  packingCharges = 0,
  loadingUnloadingCharges = 0,
  otherCharges = 0,
  amountPaid = 0,
  paymentStatus,
} = {}) {
  let subTotal = 0;
  let totalDiscount = 0;
  let taxTotal = 0;

  const updatedItems = (items || []).map((item) => {
    const qty = Number(item.quantity || 0);
    const price = Number(item.price || 0);
    const discountVal = Number(item.discountValue || 0);
    const discountType = item.discountType || 'percentage';
    const taxRate = item.taxRate !== undefined && item.taxRate !== null && item.taxRate !== ''
      ? Number(item.taxRate)
      : 0;

    const itemSubtotal = qty * price;
    const discAmt = discountType === 'percentage'
      ? itemSubtotal * (discountVal / 100)
      : discountVal;

    const taxableAmount = Math.max(0, itemSubtotal - discAmt);
    const itemTaxAmount = taxableAmount * (taxRate / 100);
    const totalItemAmount = taxableAmount + itemTaxAmount;

    subTotal += itemSubtotal;
    totalDiscount += discAmt;
    taxTotal += itemTaxAmount;

    return {
      ...item,
      quantity: qty,
      price,
      discountType,
      discountValue: discountVal,
      discountAmount: discAmt,
      taxRate,
      taxAmount: itemTaxAmount,
      totalItemAmount,
    };
  });

  const additionalChargesTotal =
    Number(transportationCharges || 0) +
    Number(packingCharges || 0) +
    Number(loadingUnloadingCharges || 0) +
    Number(otherCharges || 0);

  const grandTotal = subTotal - totalDiscount + taxTotal + additionalChargesTotal;
  const paidNum = Math.max(0, Math.min(Number(amountPaid || 0), grandTotal));
  const rawDue = grandTotal - paidNum;
  const amountDue = rawDue >= 0 ? rawDue : 0;

  let resolvedStatus;
  if (grandTotal <= 0) {
    resolvedStatus = paymentStatus || 'Unpaid';
  } else if (paidNum <= 0) {
    resolvedStatus = 'Unpaid';
  } else if (paidNum >= grandTotal) {
    resolvedStatus = 'Paid';
  } else {
    resolvedStatus = 'Partial';
  }

  return {
    items: updatedItems,
    subTotal,
    totalDiscount,
    taxTotal,
    additionalChargesTotal,
    grandTotal,
    amountPaid: paidNum,
    amountDue,
    paymentStatus: resolvedStatus,
    amountInWords: priceToWords(grandTotal),
  };
}

/**
 * Compute Quotation line items, GST, and grand total.
 */
export function computeQuotationTotals({
  items = [],
  taxRate = 18,
  discountAmount = 0,
  isInterState = false,
} = {}) {
  const ratePct = Number(taxRate);
  const safeTaxRate = Number.isFinite(ratePct) ? ratePct : 18;

  let subtotal = 0;
  let gstTotal = 0;

  const computedItems = (items || []).map((item) => {
    const qty = Number(item.quantity || 1);
    const rate = Number(item.rate || 0);
    const itemDiscount = Number(item.discount || 0);
    const itemTaxRate = item.taxRate !== undefined && item.taxRate !== null && item.taxRate !== ''
      ? Number(item.taxRate)
      : safeTaxRate;

    const itemSubtotal = Math.max(0, qty * rate - itemDiscount);
    const itemGst = itemSubtotal * (itemTaxRate / 100);
    subtotal += itemSubtotal;
    gstTotal += itemGst;
    return {
      ...(item.productRef ? { productRef: item.productRef } : {}),
      service: item.service || '',
      ...(item.description ? { description: item.description } : {}),
      ...(item.hsnCode ? { hsnCode: item.hsnCode } : {}),
      quantity: qty,
      ...(item.unit ? { unit: item.unit } : {}),
      rate,
      discount: itemDiscount,
      taxRate: itemTaxRate,
      itemSubtotal,
      itemGst,
      itemTotal: itemSubtotal + itemGst,
    };
  });

  const docDiscount = Number(discountAmount || 0);
  const grandTotal = Math.max(0, subtotal - docDiscount + gstTotal);
  const cgstAmount = isInterState ? 0 : gstTotal / 2;
  const sgstAmount = isInterState ? 0 : gstTotal / 2;
  const igstAmount = isInterState ? gstTotal : 0;

  return {
    items: computedItems,
    subtotal,
    amount: subtotal,
    discountAmount: docDiscount,
    gstTotal,
    cgstAmount,
    sgstAmount,
    igstAmount,
    grandTotal,
    taxRate: safeTaxRate,
    amountInWords: priceToWords(grandTotal),
  };
}

export function checkDateInPeriod(dateValue, period) {
  if (!dateValue) return false;
  const dateObj = new Date(dateValue);
  if (isNaN(dateObj.getTime())) return false;
  const now = new Date();

  if (period === 'This Month') {
    return dateObj.getMonth() === now.getMonth() && dateObj.getFullYear() === now.getFullYear();
  }
  if (period === 'Last 30 Days') {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(now.getDate() - 30);
    return dateObj >= thirtyDaysAgo && dateObj <= now;
  }
  if (period === 'This Quarter') {
    const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
    const quarterStart = new Date(now.getFullYear(), quarterStartMonth, 1);
    return dateObj >= quarterStart && dateObj <= now;
  }
  if (period === 'This Year') {
    return dateObj.getFullYear() === now.getFullYear();
  }
  return true;
}

export function checkDateInPreviousPeriod(dateValue, period) {
  if (!dateValue) return false;
  const dateObj = new Date(dateValue);
  if (isNaN(dateObj.getTime())) return false;
  const now = new Date();

  if (period === 'This Month') {
    const prevMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    return dateObj.getMonth() === prevMonth && dateObj.getFullYear() === prevYear;
  }
  if (period === 'Last 30 Days') {
    const sixtyDaysAgo = new Date();
    sixtyDaysAgo.setDate(now.getDate() - 60);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(now.getDate() - 30);
    return dateObj >= sixtyDaysAgo && dateObj < thirtyDaysAgo;
  }
  if (period === 'This Quarter') {
    const currentQStart = Math.floor(now.getMonth() / 3) * 3;
    const prevQStartMonth = currentQStart - 3 < 0 ? 9 : currentQStart - 3;
    const prevQYear = currentQStart - 3 < 0 ? now.getFullYear() - 1 : now.getFullYear();
    const prevQStart = new Date(prevQYear, prevQStartMonth, 1);
    const prevQEnd = new Date(prevQYear, prevQStartMonth + 3, 0);
    return dateObj >= prevQStart && dateObj <= prevQEnd;
  }
  if (period === 'This Year') {
    return dateObj.getFullYear() === now.getFullYear() - 1;
  }
  return false;
}

export function getPeriodDateRangeLabel(period) {
  const now = new Date();
  const fmt = (d) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  if (period === 'This Month') {
    return `${fmt(new Date(now.getFullYear(), now.getMonth(), 1))} — ${fmt(new Date(now.getFullYear(), now.getMonth() + 1, 0))}`;
  }
  if (period === 'Last 30 Days') {
    const start = new Date();
    start.setDate(now.getDate() - 30);
    return `${fmt(start)} — ${fmt(now)}`;
  }
  if (period === 'This Quarter') {
    const qStartMonth = Math.floor(now.getMonth() / 3) * 3;
    return `${fmt(new Date(now.getFullYear(), qStartMonth, 1))} — ${fmt(now)}`;
  }
  if (period === 'This Year') {
    return `01 Jan ${now.getFullYear()} — 31 Dec ${now.getFullYear()}`;
  }
  return 'All Time Consolidated Record';
}

const matchesCompany = (doc, companyId) => {
  if (!companyId) return true;
  const docCompanyId = doc.companyId?._id || doc.companyId;
  return String(docCompanyId || '') === String(companyId);
};

/**
 * Compute Dashboard KPIs, category breakdown, 6-month cash flow chart, and recent activity.
 */
export function computeDashboardData({
  invoices = [],
  expenses = [],
  purchaseEntries = [],
  companyId = '',
  timePeriod = 'All Time',
}) {
  const companyInvoices = invoices.filter((inv) => matchesCompany(inv, companyId));
  const companyExpenses = expenses.filter((exp) => matchesCompany(exp, companyId));
  const companyPurchases = purchaseEntries.filter((pr) => matchesCompany(pr, companyId));

  const filteredInvoices = companyInvoices.filter((inv) => checkDateInPeriod(inv.invoiceDate || inv.createdAt, timePeriod));
  const filteredExpenses = companyExpenses.filter((exp) => checkDateInPeriod(exp.date || exp.createdAt, timePeriod));
  const filteredPurchases = companyPurchases.filter((pr) => checkDateInPeriod(pr.purchaseDate || pr.createdAt, timePeriod));

  let totalSales = 0;
  let salesPaid = 0;
  let salesDue = 0;
  filteredInvoices.forEach((inv) => {
    totalSales += inv.totalAmount || 0;
    salesPaid += inv.amountPaid || 0;
    salesDue += inv.amountDue || 0;
  });

  let expensesPaid = 0;
  let expensesPending = 0;
  filteredExpenses.forEach((exp) => {
    if (exp.paymentStatus === 'Paid') expensesPaid += exp.amount || 0;
    else expensesPending += exp.amount || 0;
  });

  let purchasePending = 0;
  let totalPurchasesBilled = 0;
  filteredPurchases.forEach((pr) => {
    purchasePending += pr.amountDue || 0;
    totalPurchasesBilled += pr.grandTotal || pr.totalAmount || 0;
  });

  const netProfit = totalSales - (expensesPaid + expensesPending + totalPurchasesBilled);

  const categoryMap = {};
  filteredExpenses.forEach((exp) => {
    const cat = exp.category?.name || 'Unclassified';
    categoryMap[cat] = (categoryMap[cat] || 0) + (exp.amount || 0);
  });
  const expenseData = Object.keys(categoryMap).map((name) => ({ name, value: categoryMap[name] }));

  const now = new Date();
  const buildMonthBucket = (year, monthIndex) => {
    const d = new Date(year, monthIndex, 1);
    const monthName = d.toLocaleString('default', { month: 'short' });
    return {
      month: `${monthName} ${year.toString().slice(-2)}`,
      year,
      monthIndex,
      Sales: 0,
      Expenses: 0,
    };
  };

  let startMonth = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  let endMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  if (timePeriod === 'This Year') {
    startMonth = new Date(now.getFullYear(), 0, 1);
  } else if (timePeriod === 'This Quarter') {
    const qStart = Math.floor(now.getMonth() / 3) * 3;
    startMonth = new Date(now.getFullYear(), qStart, 1);
    endMonth = new Date(now.getFullYear(), qStart + 2, 1);
  } else if (timePeriod === 'All Time') {
    const allDates = [
      ...filteredInvoices.map((inv) => new Date(inv.invoiceDate || inv.createdAt)),
      ...filteredExpenses.map((exp) => new Date(exp.date || exp.createdAt)),
      ...filteredPurchases.map((pr) => new Date(pr.purchaseDate || pr.createdAt)),
    ].filter((d) => !isNaN(d.getTime()));

    if (allDates.length > 0) {
      const minDate = new Date(Math.min(...allDates));
      const maxDate = new Date(Math.max(...allDates));
      const minMonth = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
      const maxMonth = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);
      if (maxMonth > endMonth) endMonth = maxMonth;
      startMonth = minMonth < startMonth ? minMonth : startMonth;
    }
  }

  const months = [];
  const cursor = new Date(startMonth);
  let bucketCount = 0;
  while (cursor <= endMonth && bucketCount < 120) {
    months.push(buildMonthBucket(cursor.getFullYear(), cursor.getMonth()));
    cursor.setMonth(cursor.getMonth() + 1);
    bucketCount++;
  }

  const chartInvoices = timePeriod === 'All Time' || timePeriod === 'This Year' || timePeriod === 'This Quarter'
    ? filteredInvoices
    : companyInvoices;
  const chartExpenses = timePeriod === 'All Time' || timePeriod === 'This Year' || timePeriod === 'This Quarter'
    ? filteredExpenses
    : companyExpenses;
  const chartPurchases = timePeriod === 'All Time' || timePeriod === 'This Year' || timePeriod === 'This Quarter'
    ? filteredPurchases
    : companyPurchases;

  const findMonthBucket = (dateVal) => {
    if (!dateVal) return null;
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return null;
    return months.find((m) => m.monthIndex === d.getMonth() && m.year === d.getFullYear()) || null;
  };

  chartInvoices.forEach((inv) => {
    const bucket = findMonthBucket(inv.invoiceDate || inv.createdAt);
    if (bucket) bucket.Sales += inv.totalAmount || 0;
  });

  chartExpenses.forEach((exp) => {
    const bucket = findMonthBucket(exp.date || exp.createdAt);
    if (bucket) bucket.Expenses += exp.amount || 0;
  });

  chartPurchases.forEach((pr) => {
    const bucket = findMonthBucket(pr.purchaseDate || pr.createdAt);
    if (bucket) bucket.Expenses += pr.grandTotal || pr.totalAmount || 0;
  });

  const cashFlowData = months.map(({ month, Sales, Expenses }) => ({ month, Sales, Expenses }));

  const recentActivity = [
    ...companyInvoices.map((inv) => ({
      id: inv._id,
      type: 'Sale',
      title: `Invoice ${inv.invoiceNumber}`,
      subtitle: inv.customerName || 'Direct Customer',
      amount: inv.totalAmount || 0,
      date: new Date(inv.invoiceDate || inv.createdAt),
      status: inv.paymentStatus || 'Unpaid',
      path: '/sales',
    })),
    ...companyExpenses.map((exp) => ({
      id: exp._id,
      type: 'Expense',
      title: exp.title,
      subtitle: exp.category?.name || 'Operational Cost',
      amount: exp.amount || 0,
      date: new Date(exp.date || exp.createdAt),
      status: exp.paymentStatus || 'Paid',
      path: '/expenses',
    })),
    ...companyPurchases.map((pr) => ({
      id: pr._id,
      type: 'Purchase',
      title: pr.purchaseVoucherNumber || 'Purchase Entry',
      subtitle: pr.supplierName || pr.vendor?.name || 'Supplier',
      amount: pr.grandTotal || pr.totalAmount || 0,
      date: new Date(pr.purchaseDate || pr.createdAt),
      status: pr.paymentStatus || 'Unpaid',
      path: '/purchases',
    })),
  ]
    .sort((a, b) => b.date - a.date)
    .slice(0, 5);

  return {
    stats: {
      totalSales,
      salesPaid,
      salesDue,
      expensesPaid,
      expensesPending,
      purchasePending,
      totalInvoices: filteredInvoices.length,
      totalExpenses: filteredExpenses.length,
      netProfit,
    },
    expenseData,
    cashFlowData,
    recentActivity,
  };
}

/**
 * Compute Analytics KPIs, cash flow timeline, donut breakdown, top categories, and transaction ledger.
 */
export function computeAnalyticsData({
  invoices = [],
  expenses = [],
  purchaseEntries = [],
  companyId = '',
  activeCompanyName = '—',
  timePeriod = 'All Time',
  txFilter = 'All',
  searchTerm = '',
}) {
  const companyInvoices = invoices.filter((inv) => matchesCompany(inv, companyId));
  const companyExpenses = expenses.filter((exp) => matchesCompany(exp, companyId));
  const companyPurchases = purchaseEntries.filter((pr) => matchesCompany(pr, companyId));

  let currentInflow = 0;
  let currentOutflow = 0;
  let prevInflow = 0;
  let prevOutflow = 0;

  companyInvoices.forEach((inv) => {
    const date = inv.invoiceDate || inv.createdAt;
    const amount = inv.totalAmount || 0;
    if (checkDateInPeriod(date, timePeriod)) currentInflow += amount;
    else if (checkDateInPreviousPeriod(date, timePeriod)) prevInflow += amount;
  });

  companyExpenses.forEach((exp) => {
    const date = exp.date || exp.createdAt;
    const amount = exp.amount || 0;
    if (checkDateInPeriod(date, timePeriod)) currentOutflow += amount;
    else if (checkDateInPreviousPeriod(date, timePeriod)) prevOutflow += amount;
  });

  companyPurchases.forEach((pr) => {
    const date = pr.purchaseDate || pr.createdAt;
    const amount = pr.grandTotal || pr.totalAmount || 0;
    if (checkDateInPeriod(date, timePeriod)) currentOutflow += amount;
    else if (checkDateInPreviousPeriod(date, timePeriod)) prevOutflow += amount;
  });

  const netCashFlow = currentInflow - currentOutflow;
  const prevNetCashFlow = prevInflow - prevOutflow;

  const calcGrowth = (curr, prev) => {
    if (prev === 0) return curr > 0 ? 100 : 0;
    return Number((((curr - prev) / prev) * 100).toFixed(1));
  };

  const stats = {
    inflow: currentInflow,
    outflow: currentOutflow,
    totalFlow: currentInflow + currentOutflow,
    netCashFlow,
    closingBalance: netCashFlow,
    openingBalance: 0,
    inflowGrowth: calcGrowth(currentInflow, prevInflow),
    outflowGrowth: calcGrowth(currentOutflow, prevOutflow),
    netGrowth: calcGrowth(netCashFlow, prevNetCashFlow),
  };

  const now = new Date();
  let cashFlowTimeline = [];

  if (timePeriod === 'This Month' || timePeriod === 'Last 30 Days') {
    const daysCount = timePeriod === 'This Month'
      ? new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
      : 30;
    const dataset = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      if (timePeriod === 'This Month' && d.getMonth() !== now.getMonth()) continue;
      dataset.push({
        label: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
        dateObj: new Date(d.getFullYear(), d.getMonth(), d.getDate()),
        Inflow: 0,
        Outflow: 0,
      });
    }

    const matchDay = (dateVal) => {
      const d = new Date(dateVal);
      return dataset.find(
        (pt) =>
          pt.dateObj.getDate() === d.getDate() &&
          pt.dateObj.getMonth() === d.getMonth() &&
          pt.dateObj.getFullYear() === d.getFullYear()
      );
    };

    companyInvoices.forEach((inv) => {
      const m = matchDay(inv.invoiceDate || inv.createdAt);
      if (m) m.Inflow += inv.totalAmount || 0;
    });
    companyExpenses.forEach((exp) => {
      const m = matchDay(exp.date || exp.createdAt);
      if (m) m.Outflow -= exp.amount || 0;
    });
    companyPurchases.forEach((pr) => {
      const m = matchDay(pr.purchaseDate || pr.createdAt);
      if (m) m.Outflow -= pr.grandTotal || pr.totalAmount || 0;
    });

    cashFlowTimeline = dataset.map((item) => ({
      name: item.label,
      Inflow: item.Inflow,
      Outflow: item.Outflow,
      'Net Cash Flow': item.Inflow + item.Outflow,
    }));
  } else {
    let oldestDate = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const allDates = [
      ...companyInvoices.map((inv) => new Date(inv.invoiceDate || inv.createdAt)),
      ...companyExpenses.map((exp) => new Date(exp.date || exp.createdAt)),
      ...companyPurchases.map((pr) => new Date(pr.purchaseDate || pr.createdAt)),
    ].filter((d) => !isNaN(d.getTime()));

    if (allDates.length > 0) {
      const minDate = new Date(Math.min(...allDates));
      oldestDate = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    }

    const dataset = [];
    const current = new Date(oldestDate);
    let timelineCount = 0;
    while (current <= now && timelineCount < 120) {
      dataset.push({
        monthName: current.toLocaleString('default', { month: 'short' }),
        year: current.getFullYear(),
        monthIndex: current.getMonth(),
        Inflow: 0,
        Outflow: 0,
      });
      current.setMonth(current.getMonth() + 1);
      timelineCount++;
    }

    companyInvoices.forEach((inv) => {
      const d = new Date(inv.invoiceDate || inv.createdAt);
      const m = dataset.find((pt) => pt.monthIndex === d.getMonth() && pt.year === d.getFullYear());
      if (m) m.Inflow += inv.totalAmount || 0;
    });
    companyExpenses.forEach((exp) => {
      const d = new Date(exp.date || exp.createdAt);
      const m = dataset.find((pt) => pt.monthIndex === d.getMonth() && pt.year === d.getFullYear());
      if (m) m.Outflow -= exp.amount || 0;
    });
    companyPurchases.forEach((pr) => {
      const d = new Date(pr.purchaseDate || pr.createdAt);
      const m = dataset.find((pt) => pt.monthIndex === d.getMonth() && pt.year === d.getFullYear());
      if (m) m.Outflow -= pr.grandTotal || pr.totalAmount || 0;
    });

    cashFlowTimeline = dataset.map((item) => ({
      name: `${item.monthName} ${item.year.toString().slice(-2)}`,
      Inflow: item.Inflow,
      Outflow: item.Outflow,
      'Net Cash Flow': item.Inflow + item.Outflow,
    }));
  }

  const totalFlow = currentInflow + currentOutflow;
  const donutData = totalFlow === 0
    ? []
    : [
        { name: 'Inflow', value: currentInflow, color: '#10b981', pct: ((currentInflow / totalFlow) * 100).toFixed(1) },
        { name: 'Outflow', value: currentOutflow, color: '#ef4444', pct: ((currentOutflow / totalFlow) * 100).toFixed(1) },
      ];

  const categoriesMap = {};
  companyExpenses.forEach((exp) => {
    if (checkDateInPeriod(exp.date || exp.createdAt, timePeriod)) {
      const catName = exp.category?.name || 'Operations';
      categoriesMap[catName] = (categoriesMap[catName] || 0) + (exp.amount || 0);
    }
  });
  companyPurchases.forEach((pr) => {
    if (checkDateInPeriod(pr.purchaseDate || pr.createdAt, timePeriod)) {
      const amount = pr.grandTotal || pr.totalAmount || 0;
      categoriesMap.Procurements = (categoriesMap.Procurements || 0) + amount;
    }
  });

  const totalOut = currentOutflow || 1;
  const topCategories = Object.keys(categoriesMap)
    .map((name) => ({ name, amount: categoriesMap[name] }))
    .sort((a, b) => b.amount - a.amount)
    .map((item) => ({
      ...item,
      pct: Number(((item.amount / totalOut) * 100).toFixed(1)),
    }))
    .slice(0, 5);

  const feed = [
    ...companyInvoices.map((inv) => ({
      id: inv._id,
      type: 'Inflow',
      category: 'Sales Revenue',
      description: `Invoice ${inv.invoiceNumber}`,
      account: inv.companyId?.companyName || activeCompanyName,
      amount: inv.totalAmount || 0,
      date: new Date(inv.invoiceDate || inv.createdAt),
      method: 'Bank Transfer',
      status: inv.paymentStatus || 'Pending',
    })),
    ...companyExpenses.map((exp) => ({
      id: exp._id,
      type: 'Outflow',
      category: exp.category?.name || 'Office Supplies',
      description: exp.title,
      account: exp.companyId?.companyName || exp.paymentMethod || '—',
      amount: exp.amount || 0,
      date: new Date(exp.date || exp.createdAt),
      method: exp.paymentMethod || 'UPI',
      status: exp.paymentStatus || 'Paid',
    })),
    ...companyPurchases.map((pr) => ({
      id: pr._id,
      type: 'Outflow',
      category: 'Procurements',
      description: pr.purchaseVoucherNumber || 'Purchase Entry',
      account: pr.companyId?.companyName || pr.paymentMode || '—',
      amount: pr.grandTotal || pr.totalAmount || 0,
      date: new Date(pr.purchaseDate || pr.createdAt),
      method: pr.paymentMode || 'NEFT',
      status: pr.paymentStatus || 'Pending',
    })),
  ].sort((a, b) => b.date - a.date);

  const query = (searchTerm || '').toLowerCase().trim();
  const consolidatedTransactions = feed.filter((tx) => {
    if (txFilter === 'Inflow' && tx.type !== 'Inflow') return false;
    if (txFilter === 'Outflow' && tx.type !== 'Outflow') return false;
    if (query) {
      return (
        tx.description.toLowerCase().includes(query) ||
        tx.category.toLowerCase().includes(query) ||
        tx.account.toLowerCase().includes(query)
      );
    }
    return true;
  });

  return {
    stats,
    dateRangeLabel: getPeriodDateRangeLabel(timePeriod),
    cashFlowTimeline,
    donutData,
    topCategories,
    consolidatedTransactions,
  };
}

/**
 * Filter and aggregate Expenses, Purchase Entries, and Sales Invoices for Reports.
 */
export function computeReportsData({
  expenses = [],
  purchaseEntries = [],
  invoices = [],
  companyId = '',
  searchTerm = '',
  fromDate = '',
  toDate = '',
}) {
  const query = (searchTerm || '').toLowerCase().trim();
  const fromStart = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
  const toEnd = toDate ? new Date(`${toDate}T23:59:59`) : null;

  const checkDateInRange = (dateValue) => {
    if (!dateValue) return true;
    const dateObj = new Date(dateValue);
    if (fromStart && dateObj < fromStart) return false;
    if (toEnd && dateObj > toEnd) return false;
    return true;
  };

  const filteredExpenses = expenses
    .filter((exp) => {
      if (!matchesCompany(exp, companyId)) return false;
      const matchSearch =
        !query ||
        (exp.title && exp.title.toLowerCase().includes(query)) ||
        (exp.category?.name && exp.category.name.toLowerCase().includes(query)) ||
        (exp.paidTo && exp.paidTo.toLowerCase().includes(query)) ||
        (exp.notes && exp.notes.toLowerCase().includes(query));
      return matchSearch && checkDateInRange(exp.date);
    })
    .map((exp) => {
      const plain = typeof exp.toObject === 'function' ? exp.toObject() : { ...exp };
      plain.amountInWords = priceToWords(plain.amount || 0);
      return plain;
    });

  const expenseTotal = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const expensePaid = filteredExpenses
    .filter((e) => e.paymentStatus === 'Paid')
    .reduce((sum, e) => sum + (e.amount || 0), 0);
  const expenseRemaining = filteredExpenses
    .filter((e) => e.paymentStatus !== 'Paid')
    .reduce((sum, e) => sum + (e.amount || 0), 0);

  const filteredPurchases = purchaseEntries
    .filter((entry) => {
      if (!matchesCompany(entry, companyId)) return false;
      const matchSearch =
        !query ||
        (entry.invoiceNumber && entry.invoiceNumber.toLowerCase().includes(query)) ||
        (entry.supplierName && entry.supplierName.toLowerCase().includes(query)) ||
        (entry.vendor?.name && entry.vendor.name.toLowerCase().includes(query)) ||
        (entry.purchaseVoucherNumber && entry.purchaseVoucherNumber.toLowerCase().includes(query));
      return matchSearch && checkDateInRange(entry.purchaseDate || entry.createdAt);
    })
    .map((entry) => {
      const plain = typeof entry.toObject === 'function' ? entry.toObject() : { ...entry };
      plain.amountInWords = priceToWords(plain.grandTotal || plain.totalAmount || 0);
      return plain;
    });

  const purchaseTotal = filteredPurchases.reduce((sum, p) => sum + (p.grandTotal || p.totalAmount || 0), 0);
  const purchasePaid = filteredPurchases.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
  const purchaseRemaining = filteredPurchases.reduce((sum, p) => sum + (p.amountDue || 0), 0);

  const filteredInvoices = invoices
    .filter((inv) => {
      if (!matchesCompany(inv, companyId)) return false;
      const matchSearch =
        !query ||
        (inv.invoiceNumber && inv.invoiceNumber.toLowerCase().includes(query)) ||
        (inv.customerName && inv.customerName.toLowerCase().includes(query)) ||
        (inv.customerCompany && inv.customerCompany.toLowerCase().includes(query));
      return matchSearch && checkDateInRange(inv.invoiceDate || inv.createdAt);
    })
    .map(enrichSaleInvoice);

  const salesTotal = filteredInvoices.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
  const salesTax = filteredInvoices.reduce((sum, s) => sum + (s.taxAmount || 0), 0);
  const salesNet = salesTotal - salesTax;

  return {
    filteredExpenses,
    expenseMetrics: { total: expenseTotal, paid: expensePaid, remaining: expenseRemaining },
    filteredPurchases,
    purchaseMetrics: { total: purchaseTotal, paid: purchasePaid, remaining: purchaseRemaining },
    filteredInvoices,
    salesMetrics: { total: salesTotal, tax: salesTax, net: salesNet },
  };
}

/**
 * Aggregate full profile KPIs and transaction records for a single Vendor.
 */
export function computeVendorDetailsSummary({
  vendor,
  purchaseEntries = [],
  purchaseOrders = [],
  supplierLedger = [],
  expenses = [],
  companyId = '',
}) {
  const vendorNameLower = (vendor?.name || '').trim().toLowerCase();

  const filteredEntries = purchaseEntries
    .filter((entry) => matchesCompany(entry, companyId))
    .map((entry) => {
      const plain = typeof entry.toObject === 'function' ? entry.toObject() : { ...entry };
      plain.amountInWords = priceToWords(plain.grandTotal || plain.totalAmount || 0);
      return plain;
    });

  const filteredOrders = purchaseOrders
    .filter((po) => matchesCompany(po, companyId))
    .map((po) => {
      const plain = typeof po.toObject === 'function' ? po.toObject() : { ...po };
      plain.amountInWords = priceToWords(plain.totalAmount || 0);
      return plain;
    });

  const filteredExpenses = expenses
    .filter((exp) => matchesCompany(exp, companyId))
    .filter((exp) => vendorNameLower && (exp.paidTo || '').trim().toLowerCase() === vendorNameLower)
    .map((exp) => {
      const plain = typeof exp.toObject === 'function' ? exp.toObject() : { ...exp };
      plain.amountInWords = priceToWords(plain.amount || 0);
      return plain;
    });

  const entryIds = new Set(filteredEntries.map((e) => String(e._id)));
  const filteredLedger = companyId
    ? supplierLedger.filter((item) => !item.purchaseEntry || entryIds.has(String(item.purchaseEntry?._id || item.purchaseEntry)))
    : supplierLedger;

  const totalBilled = filteredEntries.reduce((sum, e) => sum + (e.grandTotal || e.totalAmount || 0), 0);
  const totalPaid = filteredEntries.reduce((sum, e) => sum + (e.amountPaid || 0), 0);
  const totalDue = filteredEntries.reduce((sum, e) => sum + (e.amountDue || 0), 0);
  const totalExpensePaidToVendor = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const ledgerBalance = filteredLedger.length > 0
    ? (filteredLedger[filteredLedger.length - 1]?.balance ?? totalDue)
    : totalDue;

  return {
    vendor,
    summary: {
      totalBilled,
      totalPaid,
      totalDue,
      ledgerBalance,
      totalExpensePaidToVendor,
      purchaseEntryCount: filteredEntries.length,
      purchaseOrderCount: filteredOrders.length,
      expenseCount: filteredExpenses.length,
      totalTransactions: filteredEntries.length + filteredOrders.length + filteredExpenses.length,
    },
    purchaseEntries: filteredEntries,
    purchaseOrders: filteredOrders,
    supplierLedger: filteredLedger,
    expenses: filteredExpenses,
  };
}

export function computeCustomerDetailsSummary({
  customer,
  saleInvoices = [],
  quotations = [],
  companyId = '',
}) {
  const custEmailLower = (customer?.email || '').trim().toLowerCase();
  const custNameLower = (customer?.name || '').trim().toLowerCase();
  const custIdStr = customer?._id ? String(customer._id) : '';

  const filteredInvoices = saleInvoices
    .filter((inv) => matchesCompany(inv, companyId))
    .filter((inv) => {
      const invCustId = inv.customer?._id || inv.customer;
      if (custIdStr && invCustId && String(invCustId) === custIdStr) return true;
      const invEmail = (inv.customerEmail || '').trim().toLowerCase();
      const invName = (inv.customerName || '').trim().toLowerCase();
      return (custEmailLower && invEmail === custEmailLower) || (custNameLower && invName === custNameLower);
    })
    .map(enrichSaleInvoice);

  const filteredQuotations = quotations
    .filter((q) => matchesCompany(q, companyId))
    .filter((q) => {
      const qEmail = (q.clientEmail || '').trim().toLowerCase();
      const qName = (q.clientName || '').trim().toLowerCase();
      return (custEmailLower && qEmail === custEmailLower) || (custNameLower && qName === custNameLower);
    })
    .map((q) => (typeof q.toObject === 'function' ? q.toObject() : { ...q }));

  const totalInvoiced = filteredInvoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
  const totalReceived = filteredInvoices.reduce((sum, inv) => sum + (inv.amountPaid || 0), 0);
  const totalDue = filteredInvoices.reduce((sum, inv) => sum + (inv.amountDue || 0), 0);

  return {
    customer,
    summary: {
      totalInvoiced,
      totalReceived,
      totalDue,
      invoiceCount: filteredInvoices.length,
      quotationCount: filteredQuotations.length,
      totalTransactions: filteredInvoices.length + filteredQuotations.length,
    },
    invoices: filteredInvoices,
    quotations: filteredQuotations,
  };
}
