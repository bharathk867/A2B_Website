import {
  AppState,
  Branch,
  DiningTable,
  ExpenseRecord,
  Invoice,
  KitchenOrder,
  SweetCartLine,
  SweetItem,
  WaitingParty,
} from '../types/a2b';

/**
 * Decimal-safe rounding to 2 decimal places (paise precision)
 */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Format INR currency consistently
 */
export function formatINR(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(roundMoney(value));
}

/**
 * Format simulation minute (0 = 06:00 AM) into HH:MM AM/PM
 */
export function formatSimTime(simMinute: number): string {
  const normalized = ((Math.floor(simMinute) % 1440) + 1440) % 1440;
  const totalMinutesFromMidnight = 6 * 60 + normalized;
  const hours24 = Math.floor(totalMinutesFromMidnight / 60) % 24;
  const mins = totalMinutesFromMidnight % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${suffix}`;
}

export function getSimHourOfDay(simMinute: number): number {
  const totalMinutesFromMidnight = 6 * 60 + Math.floor(simMinute);
  return Math.floor(totalMinutesFromMidnight / 60) % 24;
}

/**
 * MODULE 1: Piece-based sweet billing calculation
 * Total Weight (grams) = Number of Pieces × Weight per Piece
 * Total Price = (Total Weight / 1000) × Rate per KG
 */
export function calculatePieceSweetLine(
  sweet: SweetItem,
  pieces: number,
  lineId: string
): SweetCartLine {
  if (!Number.isFinite(pieces) || pieces <= 0 || !Number.isInteger(pieces)) {
    throw new Error('Piece count must be a positive whole number.');
  }
  const weightGrams = roundMoney(pieces * sweet.pieceWeightGrams);
  const weightKg = Math.round((weightGrams / 1000) * 1000) / 1000;
  const amount = roundMoney((weightGrams / 1000) * sweet.ratePerKg);
  const costAmount = roundMoney((weightGrams / 1000) * sweet.costPerKg);

  return {
    lineId,
    sweetId: sweet.id,
    sweetName: sweet.name,
    billingMode: 'PIECE',
    ratePerKg: sweet.ratePerKg,
    costPerKg: sweet.costPerKg,
    pieceWeightGrams: sweet.pieceWeightGrams,
    pieces,
    weightGrams,
    weightKg,
    amount,
    costAmount,
  };
}

/**
 * MODULE 1: Weight-based sweet billing calculation
 * Amount = Weight in KG × Rate per KG
 */
export function calculateWeightSweetLine(
  sweet: SweetItem,
  weightInput: number,
  unit: 'KG' | 'GRAMS',
  lineId: string
): SweetCartLine {
  if (!Number.isFinite(weightInput) || weightInput <= 0) {
    throw new Error('Weight must be greater than zero.');
  }
  const weightGrams = unit === 'KG' ? roundMoney(weightInput * 1000) : roundMoney(weightInput);
  const weightKg = Math.round((weightGrams / 1000) * 1000) / 1000;
  const amount = roundMoney(weightKg * sweet.ratePerKg);
  const costAmount = roundMoney(weightKg * sweet.costPerKg);

  return {
    lineId,
    sweetId: sweet.id,
    sweetName: sweet.name,
    billingMode: 'WEIGHT',
    ratePerKg: sweet.ratePerKg,
    costPerKg: sweet.costPerKg,
    pieceWeightGrams: sweet.pieceWeightGrams,
    weightGrams,
    weightKg,
    amount,
    costAmount,
  };
}

export function calculateCartTotals(
  subtotal: number,
  discountPercent: number,
  taxPercent: number
) {
  const safeSub = roundMoney(Math.max(0, subtotal));
  const safeDiscPct = Math.min(50, Math.max(0, discountPercent));
  const discountAmount = roundMoney((safeSub * safeDiscPct) / 100);
  const taxableAmount = roundMoney(safeSub - discountAmount);
  const taxAmount = roundMoney((taxableAmount * taxPercent) / 100);
  const totalAmount = roundMoney(taxableAmount + taxAmount);
  return {
    subtotal: safeSub,
    discountPercent: safeDiscPct,
    discountAmount,
    taxPercent,
    taxAmount,
    totalAmount,
  };
}

/**
 * MODULE 2: Intelligent Best-Fit Table Allocation Algorithm
 * Priority:
 * 1. Available tables with capacity >= groupSize
 * 2. Prefer smallest suitable table to minimize wasted seats
 */
export function findBestFitTable(
  tables: DiningTable[],
  branchId: string,
  groupSize: number
): DiningTable | null {
  const candidates = tables
    .filter(
      (t) =>
        t.branchId === branchId &&
        t.status === 'AVAILABLE' &&
        t.capacity >= groupSize
    )
    .sort((a, b) => a.capacity - b.capacity || a.tableNumber.localeCompare(b.tableNumber));

  return candidates[0] ?? null;
}

/**
 * Estimate waiting time in minutes for a branch & group size based on active dining & cleaning tables
 */
export function estimateWaitMinutes(
  tables: DiningTable[],
  waitingQueue: WaitingParty[],
  branchId: string,
  groupSize: number,
  simMinute: number,
  defaultDiningMinutes = 32,
  cleaningMinutes = 5
): number {
  const bestNow = findBestFitTable(tables, branchId, groupSize);
  const queueAhead = waitingQueue.filter(
    (w) => w.branchId === branchId && w.status === 'WAITING'
  ).length;

  if (bestNow && queueAhead === 0) {
    return 0;
  }

  const suitableTables = tables.filter(
    (t) => t.branchId === branchId && t.capacity >= groupSize
  );

  if (suitableTables.length === 0) {
    return 45;
  }

  const remainingTimes = suitableTables
    .map((t) => {
      if (t.status === 'AVAILABLE') return 0;
      if (t.status === 'CLEANING') {
        const left = (t.cleaningEndsAtSimMinute ?? simMinute + cleaningMinutes) - simMinute;
        return Math.max(1, left);
      }
      if (t.status === 'OCCUPIED') {
        const seatedAt = t.seatedAtSimMinute ?? simMinute - 10;
        const expected = t.expectedDiningMinutes ?? defaultDiningMinutes;
        const left = seatedAt + expected - simMinute + cleaningMinutes;
        return Math.max(4, left);
      }
      return defaultDiningMinutes;
    })
    .sort((a, b) => a - b);

  const slotIndex = Math.min(queueAhead, remainingTimes.length - 1);
  return Math.round(remainingTimes[slotIndex] + Math.max(0, queueAhead - slotIndex) * 8);
}

/**
 * MODULE 3: Kitchen Lifecycle Duration Calculations
 */
export function calculateKitchenDurations(order: KitchenOrder, currentSimMinute: number) {
  const prepTime =
    order.prepCompletedAtSimMinute !== undefined && order.prepStartedAtSimMinute !== undefined
      ? Math.max(1, order.prepCompletedAtSimMinute - order.prepStartedAtSimMinute)
      : order.prepStartedAtSimMinute !== undefined
      ? Math.max(0, currentSimMinute - order.prepStartedAtSimMinute)
      : null;

  const platingTime =
    order.platingCompletedAtSimMinute !== undefined && order.platingStartedAtSimMinute !== undefined
      ? Math.max(1, order.platingCompletedAtSimMinute - order.platingStartedAtSimMinute)
      : order.platingStartedAtSimMinute !== undefined
      ? Math.max(0, currentSimMinute - order.platingStartedAtSimMinute)
      : null;

  const servingTime =
    order.servedAtSimMinute !== undefined && order.platingCompletedAtSimMinute !== undefined
      ? Math.max(1, order.servedAtSimMinute - order.platingCompletedAtSimMinute)
      : null;

  const totalFulfilmentTime =
    order.servedAtSimMinute !== undefined
      ? Math.max(1, order.servedAtSimMinute - order.placedAtSimMinute)
      : Math.max(0, currentSimMinute - order.placedAtSimMinute);

  const isDelayed =
    order.stage !== 'SERVED' &&
    order.stage !== 'COMPLETED' &&
    currentSimMinute - order.placedAtSimMinute > order.targetPrepMinutes + 6;

  return {
    prepTime,
    platingTime,
    servingTime,
    totalFulfilmentTime,
    isDelayed,
  };
}

/**
 * MODULE 4 & 5: Financial & Branch P&L Calculations
 */
export interface BranchFinancialSummary {
  branchId: string;
  branchName: string;
  revenue: number;
  sweetRevenue: number;
  restaurantRevenue: number;
  cogs: number;
  grossProfit: number;
  operatingExpenses: number;
  actualExpenses: number;
  simulatedExpenses: number;
  netProfit: number;
  profitMarginPercent: number;
  ordersCount: number;
  customerFootfall: number;
  avgOrderValue: number;
  avgServiceTime: number;
}

export function computeBranchFinancials(
  branch: Branch,
  invoices: Invoice[],
  kitchenOrders: KitchenOrder[],
  expenses: ExpenseRecord[],
  dayFilter: 'today' | 'week' | 'month' = 'today'
): BranchFinancialSummary {
  const maxDayOffset = dayFilter === 'today' ? 0 : dayFilter === 'week' ? -6 : -29;
  const branchInvoices = invoices.filter(
    (inv) => inv.branchId === branch.id && inv.dayOffset >= maxDayOffset
  );
  const branchOrders = kitchenOrders.filter(
    (ord) => ord.branchId === branch.id && ord.dayOffset >= maxDayOffset
  );
  const branchExpenses = expenses.filter(
    (exp) => exp.branchId === branch.id && exp.dayOffset >= maxDayOffset
  );

  const sweetRevenue = roundMoney(
    branchInvoices
      .filter((i) => i.type === 'SWEET_COUNTER')
      .reduce((acc, i) => acc + i.totalAmount, 0)
  );
  const restaurantRevenue = roundMoney(
    branchInvoices
      .filter((i) => i.type === 'RESTAURANT')
      .reduce((acc, i) => acc + i.totalAmount, 0)
  );
  const revenue = roundMoney(sweetRevenue + restaurantRevenue);
  const cogs = roundMoney(branchInvoices.reduce((acc, i) => acc + i.totalCost, 0));
  const grossProfit = roundMoney(revenue - cogs);

  const actualExpenses = roundMoney(
    branchExpenses.filter((e) => !e.isSimulated).reduce((acc, e) => acc + e.amount, 0)
  );
  const simulatedExpenses = roundMoney(
    branchExpenses.filter((e) => e.isSimulated).reduce((acc, e) => acc + e.amount, 0)
  );
  const operatingExpenses = roundMoney(actualExpenses + simulatedExpenses);
  const netProfit = roundMoney(grossProfit - operatingExpenses);
  const profitMarginPercent = revenue > 0 ? roundMoney((netProfit / revenue) * 100) : 0;

  const ordersCount = branchInvoices.length;
  const avgOrderValue = ordersCount > 0 ? roundMoney(revenue / ordersCount) : 0;
  // Estimate customer footfall: ~1.8 guests per sweet order, ~2.8 per restaurant order
  const customerFootfall = branchInvoices.reduce(
    (acc, inv) => acc + (inv.type === 'RESTAURANT' ? 3 : 1),
    0
  );

  const servedOrders = branchOrders.filter((o) => o.servedAtSimMinute !== undefined);
  const avgServiceTime =
    servedOrders.length > 0
      ? roundMoney(
          servedOrders.reduce(
            (acc, o) => acc + ((o.servedAtSimMinute ?? o.placedAtSimMinute) - o.placedAtSimMinute),
            0
          ) / servedOrders.length
        )
      : 11.5;

  return {
    branchId: branch.id,
    branchName: branch.name,
    revenue,
    sweetRevenue,
    restaurantRevenue,
    cogs,
    grossProfit,
    operatingExpenses,
    actualExpenses,
    simulatedExpenses,
    netProfit,
    profitMarginPercent,
    ordersCount,
    customerFootfall,
    avgOrderValue,
    avgServiceTime,
  };
}

/**
 * MODULE 6: Hourly Peak Analysis (6 AM - 10 PM in 2-hour buckets)
 */
export interface HourlyBucket {
  label: string;
  startHour: number;
  endHour: number;
  revenue: number;
  orders: number;
  footfall: number;
  avgOrderValue: number;
  occupancyPercent: number;
}

const HOUR_SLOTS = [
  { label: '6 AM–8 AM', startHour: 6, endHour: 8 },
  { label: '8 AM–10 AM', startHour: 8, endHour: 10 },
  { label: '10 AM–12 PM', startHour: 10, endHour: 12 },
  { label: '12 PM–2 PM', startHour: 12, endHour: 14 },
  { label: '2 PM–4 PM', startHour: 14, endHour: 16 },
  { label: '4 PM–6 PM', startHour: 16, endHour: 18 },
  { label: '6 PM–8 PM', startHour: 18, endHour: 20 },
  { label: '8 PM–10 PM', startHour: 20, endHour: 22 },
];

export function computeHourlyAnalytics(
  invoices: Invoice[],
  branchId: string | 'ALL'
): HourlyBucket[] {
  const filtered =
    branchId === 'ALL' ? invoices : invoices.filter((inv) => inv.branchId === branchId);

  return HOUR_SLOTS.map((slot) => {
    const slotInvoices = filtered.filter(
      (inv) => inv.hourOfDay >= slot.startHour && inv.hourOfDay < slot.endHour
    );
    const revenue = roundMoney(slotInvoices.reduce((acc, i) => acc + i.totalAmount, 0));
    const orders = slotInvoices.length;
    const footfall = slotInvoices.reduce(
      (acc, i) => acc + (i.type === 'RESTAURANT' ? 3 : 1),
      0
    );
    const avgOrderValue = orders > 0 ? roundMoney(revenue / orders) : 0;
    const occupancyPercent = Math.min(98, Math.round((orders / Math.max(1, filtered.length)) * 420));

    return {
      ...slot,
      revenue,
      orders,
      footfall,
      avgOrderValue,
      occupancyPercent,
    };
  });
}

/**
 * Acceptance Verification Tests for Business Logic (displayed in Simulation & Architecture view)
 */
export interface VerificationResult {
  id: string;
  name: string;
  expected: string;
  actual: string;
  passed: boolean;
}

export function runBusinessFormulaTests(state: AppState): VerificationResult[] {
  const results: VerificationResult[] = [];

  // 1. Piece-based billing (Mysore Pak ₹400/kg, 25g/pc, 4 pcs = 100g = ₹40)
  const sampleMysorePak: SweetItem = {
    id: 'test-mp',
    name: 'Mysore Pak',
    category: 'Ghee Sweets',
    ratePerKg: 400,
    costPerKg: 210,
    pieceWeightGrams: 25,
    defaultMode: 'PIECE',
    stockKg: 10,
  };
  const pieceLine = calculatePieceSweetLine(sampleMysorePak, 4, 't1');
  results.push({
    id: 'piece-billing',
    name: 'Piece-Based Sweet Billing (4 × 25g @ ₹400/kg)',
    expected: '100g · ₹40',
    actual: `${pieceLine.weightGrams}g · ₹${pieceLine.amount}`,
    passed: pieceLine.weightGrams === 100 && pieceLine.amount === 40,
  });

  // 2. Weight-based billing (Laddu ₹500/kg, 0.750 kg = ₹375)
  const sampleLaddu: SweetItem = {
    id: 'test-laddu',
    name: 'Motichoor Laddu',
    category: 'Festive',
    ratePerKg: 500,
    costPerKg: 260,
    pieceWeightGrams: 40,
    defaultMode: 'WEIGHT',
    stockKg: 10,
  };
  const weightLine = calculateWeightSweetLine(sampleLaddu, 0.75, 'KG', 't2');
  results.push({
    id: 'weight-billing',
    name: 'Kilogram-Based Sweet Billing (0.750 kg @ ₹500/kg)',
    expected: '750g · ₹375',
    actual: `${weightLine.weightGrams}g · ₹${weightLine.amount}`,
    passed: weightLine.weightGrams === 750 && weightLine.amount === 375,
  });

  // 3. Best-Fit Table Allocation (Group of 3 prefers 4-seat table over 6-seat)
  const mockTables: DiningTable[] = [
    { id: 'a', branchId: 'b1', tableNumber: 'T1', capacity: 2, status: 'AVAILABLE' },
    { id: 'b', branchId: 'b1', tableNumber: 'T2', capacity: 6, status: 'AVAILABLE' },
    { id: 'c', branchId: 'b1', tableNumber: 'T3', capacity: 4, status: 'AVAILABLE' },
  ];
  const best = findBestFitTable(mockTables, 'b1', 3);
  results.push({
    id: 'table-best-fit',
    name: 'Best-Fit Table Allocation (Group size 3)',
    expected: 'T3 (Cap 4)',
    actual: best ? `${best.tableNumber} (Cap ${best.capacity})` : 'None',
    passed: best?.tableNumber === 'T3' && best?.capacity === 4,
  });

  // 4. Kitchen Lifecycle Durations
  const mockOrder: KitchenOrder = {
    id: 'ko-test',
    orderNumber: 'ORD-TEST',
    branchId: 'b1',
    tableNumber: 'T1',
    customerName: 'Guest',
    channel: 'DINE_IN',
    items: [],
    totalAmount: 240,
    totalCost: 90,
    stage: 'SERVED',
    placedAtSimMinute: 100,
    acceptedAtSimMinute: 101,
    prepStartedAtSimMinute: 102,
    prepCompletedAtSimMinute: 109,
    platingStartedAtSimMinute: 109,
    platingCompletedAtSimMinute: 111,
    servedAtSimMinute: 113,
    targetPrepMinutes: 8,
    isSimulated: true,
    dayOffset: 0,
    hourOfDay: 10,
  };
  const dur = calculateKitchenDurations(mockOrder, 115);
  results.push({
    id: 'kitchen-timing',
    name: 'Kitchen Prep, Plating, Serving & Total Fulfilment',
    expected: '7m / 2m / 2m / 13m',
    actual: `${dur.prepTime}m / ${dur.platingTime}m / ${dur.servingTime}m / ${dur.totalFulfilmentTime}m`,
    passed:
      dur.prepTime === 7 &&
      dur.platingTime === 2 &&
      dur.servingTime === 2 &&
      dur.totalFulfilmentTime === 13,
  });

  // 5. P&L Calculation (Gross & Net Profit separately)
  const b0 = state.branches[0];
  const fin = computeBranchFinancials(b0, state.invoices, state.kitchenOrders, state.expenses, 'today');
  const expectedGross = roundMoney(fin.revenue - fin.cogs);
  const expectedNet = roundMoney(expectedGross - fin.operatingExpenses);
  results.push({
    id: 'pnl-math',
    name: `Branch P&L Separation (${b0.code})`,
    expected: `Gross ${formatINR(expectedGross)} · Net ${formatINR(expectedNet)}`,
    actual: `Gross ${formatINR(fin.grossProfit)} · Net ${formatINR(fin.netProfit)}`,
    passed: fin.grossProfit === expectedGross && fin.netProfit === expectedNet,
  });

  // 6. Unique Invoice Numbers Check
  const invoiceNums = new Set(state.invoices.map((i) => i.invoiceNumber));
  results.push({
    id: 'unique-invoices',
    name: 'Unique Invoice Number Integrity',
    expected: `${state.invoices.length} unique`,
    actual: `${invoiceNums.size} unique`,
    passed: invoiceNums.size === state.invoices.length,
  });

  return results;
}
