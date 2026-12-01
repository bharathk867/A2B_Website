import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import {
  KitchenStage,
  PaymentMethod,
  SweetCartLine,
  UserRole,
} from './src/types/a2b';
import {
  calculateCartTotals,
  calculatePieceSweetLine,
  calculateWeightSweetLine,
  findBestFitTable,
  formatSimTime,
  getSimHourOfDay,
  roundMoney,
} from './src/utils/calculations';
import {
  advanceOrderStage,
  getState,
  nextInvoiceNumber,
  pushActivity,
  resetState,
  runSimulationTick,
  saveState,
} from './server/store';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const TOKEN_SECRET = process.env.JWT_SECRET || crypto.randomBytes(24).toString('hex');

app.use(express.json());

interface AuthUser {
  username: string;
  role: UserRole;
  assignedBranchId: string | 'ALL';
}

function signDemoToken(payload: AuthUser): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyDemoToken(token: string): AuthUser | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const expected = crypto
      .createHmac('sha256', TOKEN_SECRET)
      .update(`${parts[0]}.${parts[1]}`)
      .digest('base64url');
    if (expected !== parts[2]) return null;
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8')) as AuthUser;
  } catch {
    return null;
  }
}

function attachOptionalUser(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const decoded = verifyDemoToken(authHeader.slice(7));
    if (decoded) {
      (req as Request & { user?: AuthUser }).user = decoded;
    }
  }
  next();
}

app.use('/api', attachOptionalUser);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.post('/api/auth/session', (req, res) => {
  const { role, branchId } = req.body as { role?: UserRole; branchId?: string };
  const safeRole: UserRole =
    role === 'BRANCH_MANAGER' || role === 'STAFF' ? role : 'ADMIN';
  const assignedBranchId =
    safeRole === 'ADMIN' ? 'ALL' : branchId || 'br-anna';
  const username =
    safeRole === 'ADMIN'
      ? 'A2B Executive Admin'
      : safeRole === 'BRANCH_MANAGER'
      ? 'Branch Manager'
      : 'Counter & Kitchen Staff';

  const user: AuthUser = { username, role: safeRole, assignedBranchId };
  const token = signDemoToken(user);
  res.json({ token, user });
});

app.get('/api/state', (_req, res) => {
  res.json(getState());
});

/**
 * MODULE 1: Smart Sweet Billing Counter Checkout
 */
app.post('/api/billing/sweet', (req, res) => {
  const {
    branchId,
    customerName,
    customerPhone,
    lines,
    discountPercent = 0,
    paymentMethod = 'UPI',
  } = req.body as {
    branchId: string;
    customerName?: string;
    customerPhone?: string;
    lines: {
      sweetId: string;
      billingMode: 'PIECE' | 'WEIGHT';
      pieces?: number;
      weightInput?: number;
      unit?: 'KG' | 'GRAMS';
    }[];
    discountPercent?: number;
    paymentMethod?: PaymentMethod;
  };

  if (!branchId || !Array.isArray(lines) || lines.length === 0) {
    return res.status(400).json({ error: 'Branch and at least one sweet item are required.' });
  }

  const state = getState();
  const branch = state.branches.find((b) => b.id === branchId);
  if (!branch) {
    return res.status(404).json({ error: 'Branch not found.' });
  }

  const computedLines: SweetCartLine[] = [];
  try {
    lines.forEach((rawLine, idx) => {
      const sweet = state.sweets.find((s) => s.id === rawLine.sweetId);
      if (!sweet) throw new Error('Sweet item not found.');

      if (rawLine.billingMode === 'PIECE') {
        computedLines.push(calculatePieceSweetLine(sweet, Number(rawLine.pieces), `line-${idx}`));
      } else {
        computedLines.push(
          calculateWeightSweetLine(
            sweet,
            Number(rawLine.weightInput),
            rawLine.unit || 'KG',
            `line-${idx}`
          )
        );
      }
    });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }

  const subtotal = roundMoney(computedLines.reduce((acc, l) => acc + l.amount, 0));
  const totalCost = roundMoney(computedLines.reduce((acc, l) => acc + l.costAmount, 0));
  const totals = calculateCartTotals(subtotal, Number(discountPercent), state.simulation.taxPercent);
  const invoiceNumber = nextInvoiceNumber(branch.code);

  const invoice = {
    id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    invoiceNumber,
    branchId: branch.id,
    type: 'SWEET_COUNTER' as const,
    customerName: customerName?.trim() || 'Walk-in Guest',
    customerPhone: customerPhone?.trim() || undefined,
    items: computedLines.map((l) => ({
      name: l.sweetName,
      detail:
        l.billingMode === 'PIECE'
          ? `${l.pieces} pcs × ${l.pieceWeightGrams}g = ${l.weightGrams}g @ ₹${l.ratePerKg}/kg`
          : `${l.weightKg.toFixed(3)} kg @ ₹${l.ratePerKg}/kg`,
      quantityLabel: l.billingMode === 'PIECE' ? `${l.pieces} pcs` : `${l.weightGrams}g`,
      amount: l.amount,
      costAmount: l.costAmount,
    })),
    ...totals,
    totalCost,
    paymentMethod,
    createdAtSimMinute: state.simulation.simMinute,
    createdAtLabel: formatSimTime(state.simulation.simMinute),
    dayOffset: 0,
    hourOfDay: getSimHourOfDay(state.simulation.simMinute),
    isSimulated: false,
  };

  // Deduct sweet stock atomically
  computedLines.forEach((line) => {
    const sweet = state.sweets.find((s) => s.id === line.sweetId);
    if (sweet) {
      sweet.stockKg = Math.max(0, roundMoney(sweet.stockKg - line.weightKg));
    }
  });

  state.invoices.unshift(invoice);
  pushActivity(
    state,
    branch.id,
    'BILLING',
    `Sweet Invoice ${invoiceNumber} (${computedLines.length} items) · ₹${totals.totalAmount} via ${paymentMethod}`,
    false
  );
  saveState(state);

  res.json({ invoice, state });
});

/**
 * Restaurant POS Order -> Kitchen Operations KDS + Invoice
 */
app.post('/api/pos/order', (req, res) => {
  const {
    branchId,
    tableId,
    customerName,
    items,
    paymentMethod = 'UPI',
  } = req.body as {
    branchId: string;
    tableId?: string;
    customerName?: string;
    items: { menuItemId: string; quantity: number }[];
    paymentMethod?: PaymentMethod;
  };

  if (!branchId || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Branch and menu items are required.' });
  }

  const state = getState();
  const branch = state.branches.find((b) => b.id === branchId);
  if (!branch) {
    return res.status(404).json({ error: 'Branch not found.' });
  }

  const resolvedItems = items
    .map((reqItem) => {
      const menu = state.menuItems.find((m) => m.id === reqItem.menuItemId);
      const qty = Math.max(1, Math.floor(Number(reqItem.quantity) || 1));
      if (!menu) return null;
      return {
        menuItemId: menu.id,
        name: menu.name,
        quantity: qty,
        price: menu.price,
        costPrice: menu.costPrice,
        prepTargetMinutes: menu.prepTargetMinutes,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (resolvedItems.length === 0) {
    return res.status(400).json({ error: 'Valid menu items are required.' });
  }

  const subtotal = roundMoney(
    resolvedItems.reduce((acc, i) => acc + i.price * i.quantity, 0)
  );
  const totalCost = roundMoney(
    resolvedItems.reduce((acc, i) => acc + i.costPrice * i.quantity, 0)
  );
  const totals = calculateCartTotals(subtotal, 0, state.simulation.taxPercent);
  const targetPrepMinutes = Math.max(...resolvedItems.map((i) => i.prepTargetMinutes));

  const table = tableId ? state.tables.find((t) => t.id === tableId) : undefined;
  if (table && table.status === 'AVAILABLE') {
    table.status = 'OCCUPIED';
    table.currentPartyName = customerName?.trim() || 'POS Guest';
    table.currentGroupSize = Math.min(table.capacity, 2);
    table.seatedAtSimMinute = state.simulation.simMinute;
    table.expectedDiningMinutes = state.simulation.avgDiningMinutes;
  }

  const orderNumber = `ORD-${branch.code}-${Date.now().toString().slice(-4)}`;
  const invoiceNumber = nextInvoiceNumber(branch.code);

  const kitchenOrder = {
    id: `ko-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    orderNumber,
    branchId: branch.id,
    tableId: table?.id,
    tableNumber: table?.tableNumber || 'Takeaway',
    customerName: customerName?.trim() || table?.currentPartyName || 'Walk-in Diner',
    channel: table ? ('DINE_IN' as const) : ('TAKEAWAY' as const),
    items: resolvedItems,
    totalAmount: totals.totalAmount,
    totalCost,
    stage: 'ORDER_PLACED' as const,
    placedAtSimMinute: state.simulation.simMinute,
    targetPrepMinutes,
    isSimulated: false,
    dayOffset: 0,
    hourOfDay: getSimHourOfDay(state.simulation.simMinute),
  };

  const invoice = {
    id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    invoiceNumber,
    branchId: branch.id,
    type: 'RESTAURANT' as const,
    customerName: kitchenOrder.customerName,
    items: resolvedItems.map((i) => ({
      name: i.name,
      detail: `${i.quantity} × ₹${i.price}`,
      quantityLabel: `${i.quantity} nos`,
      amount: roundMoney(i.price * i.quantity),
      costAmount: roundMoney(i.costPrice * i.quantity),
    })),
    ...totals,
    totalCost,
    paymentMethod,
    createdAtSimMinute: state.simulation.simMinute,
    createdAtLabel: formatSimTime(state.simulation.simMinute),
    dayOffset: 0,
    hourOfDay: getSimHourOfDay(state.simulation.simMinute),
    isSimulated: false,
  };

  state.kitchenOrders.unshift(kitchenOrder);
  state.invoices.unshift(invoice);
  pushActivity(
    state,
    branch.id,
    'KITCHEN',
    `POS Order ${orderNumber} (${kitchenOrder.tableNumber}) sent to Kitchen KDS · ₹${totals.totalAmount}`,
    false
  );
  saveState(state);

  res.json({ order: kitchenOrder, invoice, state });
});

/**
 * MODULE 2: Table Management (Arrival + Queue + Actions)
 */
app.post('/api/tables/arrive', (req, res) => {
  const { branchId, customerName, groupSize, autoSeat = true } = req.body as {
    branchId: string;
    customerName: string;
    groupSize: number;
    autoSeat?: boolean;
  };

  const size = Math.max(1, Math.min(12, Math.floor(Number(groupSize) || 2)));
  const state = getState();
  const nowMin = state.simulation.simMinute;
  const bestTable = findBestFitTable(state.tables, branchId, size);

  if (autoSeat && bestTable) {
    bestTable.status = 'OCCUPIED';
    bestTable.currentPartyName = customerName?.trim() || 'Guest Party';
    bestTable.currentGroupSize = size;
    bestTable.seatedAtSimMinute = nowMin;
    bestTable.expectedDiningMinutes = state.simulation.avgDiningMinutes;
    pushActivity(
      state,
      branchId,
      'TABLE',
      `Best-fit allocated ${bestTable.tableNumber} (Cap ${bestTable.capacity}) to ${bestTable.currentPartyName} (${size}p)`,
      false
    );
    saveState(state);
    return res.json({ allocatedTable: bestTable, queued: false, state });
  }

  const party = {
    id: `wq-${Date.now()}`,
    branchId,
    customerName: customerName?.trim() || 'Guest Party',
    groupSize: size,
    arrivedAtSimMinute: nowMin,
    arrivedAtLabel: formatSimTime(nowMin),
    status: 'WAITING' as const,
  };
  state.waitingQueue.push(party);
  pushActivity(
    state,
    branchId,
    'TABLE',
    `${party.customerName} (${size}p) added to FIFO waiting queue`,
    false
  );
  saveState(state);
  return res.json({ queuedParty: party, queued: true, suggestedTable: bestTable, state });
});

app.post('/api/tables/action', (req, res) => {
  const { action, tableId, waiterId, targetTableId, guestName, groupSize } = req.body as {
    action: 'FINISH_DINING' | 'MARK_CLEAN' | 'RESERVE' | 'RELEASE_RESERVE' | 'SEAT_WAITER' | 'TRANSFER';
    tableId: string;
    waiterId?: string;
    targetTableId?: string;
    guestName?: string;
    groupSize?: number;
  };

  const state = getState();
  const table = state.tables.find((t) => t.id === tableId);
  if (!table) return res.status(404).json({ error: 'Table not found.' });

  const nowMin = state.simulation.simMinute;

  if (action === 'FINISH_DINING') {
    const oldParty = table.currentPartyName || 'Guest';
    table.status = 'CLEANING';
    table.cleaningEndsAtSimMinute = nowMin + state.simulation.cleaningMinutes;
    table.currentPartyName = undefined;
    table.currentGroupSize = undefined;
    table.seatedAtSimMinute = undefined;
    table.expectedDiningMinutes = undefined;
    pushActivity(
      state,
      table.branchId,
      'TABLE',
      `${oldParty} finished dining at ${table.tableNumber} → Cleaning (${state.simulation.cleaningMinutes}m)`,
      false
    );
  } else if (action === 'MARK_CLEAN') {
    table.status = 'AVAILABLE';
    table.cleaningEndsAtSimMinute = undefined;
    pushActivity(state, table.branchId, 'TABLE', `${table.tableNumber} marked clean & AVAILABLE`, false);
  } else if (action === 'RESERVE') {
    table.status = 'RESERVED';
    table.reservedForName = guestName?.trim() || 'Reserved Guest';
    pushActivity(state, table.branchId, 'TABLE', `${table.tableNumber} reserved for ${table.reservedForName}`, false);
  } else if (action === 'RELEASE_RESERVE') {
    table.status = 'AVAILABLE';
    table.reservedForName = undefined;
  } else if (action === 'SEAT_WAITER' && waiterId) {
    const waiter = state.waitingQueue.find((w) => w.id === waiterId);
    if (!waiter) return res.status(404).json({ error: 'Waiting party not found.' });
    waiter.status = 'SEATED';
    table.status = 'OCCUPIED';
    table.currentPartyName = waiter.customerName;
    table.currentGroupSize = waiter.groupSize;
    table.seatedAtSimMinute = nowMin;
    table.expectedDiningMinutes = state.simulation.avgDiningMinutes;
    pushActivity(
      state,
      table.branchId,
      'TABLE',
      `Manually seated ${waiter.customerName} (${waiter.groupSize}p) from queue at ${table.tableNumber}`,
      false
    );
  } else if (action === 'TRANSFER' && targetTableId) {
    const target = state.tables.find((t) => t.id === targetTableId);
    if (!target || target.status !== 'AVAILABLE') {
      return res.status(400).json({ error: 'Target table must be AVAILABLE.' });
    }
    target.status = 'OCCUPIED';
    target.currentPartyName = table.currentPartyName || guestName || 'Transferred Party';
    target.currentGroupSize = table.currentGroupSize || groupSize || 2;
    target.seatedAtSimMinute = table.seatedAtSimMinute || nowMin;
    target.expectedDiningMinutes = table.expectedDiningMinutes || state.simulation.avgDiningMinutes;

    table.status = 'CLEANING';
    table.cleaningEndsAtSimMinute = nowMin + state.simulation.cleaningMinutes;
    table.currentPartyName = undefined;
    table.currentGroupSize = undefined;
    table.seatedAtSimMinute = undefined;
    pushActivity(
      state,
      table.branchId,
      'TABLE',
      `Transferred ${target.currentPartyName} from ${table.tableNumber} to ${target.tableNumber}`,
      false
    );
  }

  saveState(state);
  res.json({ state });
});

/**
 * MODULE 3: Kitchen Operations KDS Stage Progression
 */
app.post('/api/kitchen/advance', (req, res) => {
  const { orderId, targetStage, staffId } = req.body as {
    orderId: string;
    targetStage?: KitchenStage;
    staffId?: string;
  };
  const state = getState();
  const order = state.kitchenOrders.find((o) => o.id === orderId);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  if (staffId) {
    const staff = state.kitchenStaff.find((s) => s.id === staffId);
    if (staff) {
      order.assignedStaffId = staff.id;
      order.assignedStaffName = staff.name;
    }
  }

  const updated = advanceOrderStage(state, orderId, targetStage);
  if (updated) {
    pushActivity(
      state,
      updated.branchId,
      'KITCHEN',
      `${updated.orderNumber} (${updated.tableNumber}) moved to ${updated.stage.replace(/_/g, ' ')}`,
      false
    );
  }
  saveState(state);
  res.json({ order: updated, state });
});

/**
 * MODULE 5: Inventory Restock & Expenses
 */
app.post('/api/inventory/restock', (req, res) => {
  const { inventoryId, addQuantity } = req.body as { inventoryId: string; addQuantity: number };
  const qty = Number(addQuantity);
  if (!inventoryId || !Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: 'Valid positive quantity required.' });
  }
  const state = getState();
  const item = state.inventory.find((i) => i.id === inventoryId);
  if (!item) return res.status(404).json({ error: 'Inventory item not found.' });

  item.currentStock = roundMoney(item.currentStock + qty);
  item.lastUpdatedLabel = formatSimTime(state.simulation.simMinute);
  pushActivity(
    state,
    item.branchId,
    'INVENTORY',
    `Restocked +${qty} ${item.unit} of ${item.name}`,
    false
  );
  saveState(state);
  res.json({ state });
});

app.post('/api/expenses', (req, res) => {
  const { branchId, category, description, amount } = req.body as {
    branchId: string;
    category: 'Rent' | 'Salaries' | 'Electricity' | 'Maintenance' | 'Ingredients' | 'Other';
    description: string;
    amount: number;
  };
  const amt = Number(amount);
  if (!branchId || !description?.trim() || !Number.isFinite(amt) || amt <= 0) {
    return res.status(400).json({ error: 'Valid branch, description, and positive amount required.' });
  }
  const state = getState();
  state.expenses.unshift({
    id: `exp-act-${Date.now()}`,
    branchId,
    category,
    description: description.trim(),
    amount: roundMoney(amt),
    dayOffset: 0,
    isSimulated: false,
    createdAtLabel: formatSimTime(state.simulation.simMinute),
  });
  pushActivity(
    state,
    branchId,
    'BILLING',
    `Actual expense logged: ${category} · ₹${roundMoney(amt)} (${description.trim()})`,
    false
  );
  saveState(state);
  res.json({ state });
});

/**
 * MODULE 7: Simulation Engine Controls
 */
app.post('/api/simulation/control', (req, res) => {
  const { action, speed, config } = req.body as {
    action: 'START' | 'PAUSE' | 'RESUME' | 'STOP' | 'STEP' | 'RESET' | 'UPDATE_CONFIG';
    speed?: 1 | 2 | 5 | 10;
    config?: Partial<ReturnType<typeof getState>['simulation']>;
  };

  let state = getState();

  if (action === 'RESET') {
    state = resetState();
    return res.json({ state });
  }

  if (action === 'STEP') {
    state = runSimulationTick(3);
    return res.json({ state });
  }

  if (action === 'START') {
    state.simulation.running = true;
    state.simulation.paused = false;
    pushActivity(state, 'br-anna', 'SIMULATION', `Simulation started at ${state.simulation.speed}x speed`, true);
  } else if (action === 'PAUSE') {
    state.simulation.paused = true;
  } else if (action === 'RESUME') {
    state.simulation.running = true;
    state.simulation.paused = false;
  } else if (action === 'STOP') {
    state.simulation.running = false;
    state.simulation.paused = false;
  }

  if (speed && [1, 2, 5, 10].includes(speed)) {
    state.simulation.speed = speed;
  }

  if (config) {
    state.simulation = { ...state.simulation, ...config };
  }

  saveState(state);
  res.json({ state });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`A2B Smart Restaurant Simulation Server running on http://localhost:${PORT}`);
  });
}

startServer();
