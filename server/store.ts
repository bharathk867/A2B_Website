import fs from 'fs';
import path from 'path';
import {
  AppState,
  KitchenStage,
  PaymentMethod,
} from '../src/types/a2b';
import {
  findBestFitTable,
  formatSimTime,
  getSimHourOfDay,
  roundMoney,
} from '../src/utils/calculations';
import { createSeedState } from './seedData';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'a2b-state.json');

let stateCache: AppState | null = null;
let invoiceCounter = 5000;

export function getState(): AppState {
  if (stateCache) return stateCache;

  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      stateCache = JSON.parse(raw) as AppState;
      return stateCache;
    }
  } catch {
    // Fall back to clean seed state if file is unreadable
  }

  stateCache = createSeedState();
  saveState(stateCache);
  return stateCache;
}

export function saveState(next: AppState): void {
  stateCache = next;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(next, null, 2), 'utf-8');
  } catch {
    // Keep operating cleanly in memory if disk write fails
  }
}

export function resetState(): AppState {
  const fresh = createSeedState();
  saveState(fresh);
  return fresh;
}

export function nextInvoiceNumber(branchCode: string): string {
  invoiceCounter += 1;
  return `A2B-${branchCode}-${Date.now().toString().slice(-5)}${invoiceCounter}`;
}

export function pushActivity(
  state: AppState,
  branchId: string,
  category: 'BILLING' | 'TABLE' | 'KITCHEN' | 'INVENTORY' | 'SIMULATION',
  message: string,
  isSimulated: boolean
) {
  state.activityFeed.unshift({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    branchId,
    category,
    message,
    timeLabel: formatSimTime(state.simulation.simMinute),
    isSimulated,
  });
  if (state.activityFeed.length > 60) {
    state.activityFeed = state.activityFeed.slice(0, 60);
  }
}

const STAGE_SEQUENCE: KitchenStage[] = [
  'ORDER_PLACED',
  'ACCEPTED',
  'PREPARING',
  'READY_FOR_PLATING',
  'PLATED',
  'SERVED',
  'COMPLETED',
];

export function advanceOrderStage(
  state: AppState,
  orderId: string,
  targetStage?: KitchenStage
) {
  const order = state.kitchenOrders.find((o) => o.id === orderId);
  if (!order) return null;

  const currentIdx = STAGE_SEQUENCE.indexOf(order.stage);
  const nextStage =
    targetStage ??
    (currentIdx >= 0 && currentIdx < STAGE_SEQUENCE.length - 1
      ? STAGE_SEQUENCE[currentIdx + 1]
      : 'COMPLETED');

  const nowMin = state.simulation.simMinute;
  order.stage = nextStage;

  if (nextStage === 'ACCEPTED' && order.acceptedAtSimMinute === undefined) {
    order.acceptedAtSimMinute = nowMin;
    if (!order.assignedStaffName) {
      const staff = state.kitchenStaff.find((s) => s.branchId === order.branchId);
      if (staff) {
        order.assignedStaffId = staff.id;
        order.assignedStaffName = staff.name;
        staff.activeOrders += 1;
      }
    }
  } else if (nextStage === 'PREPARING' && order.prepStartedAtSimMinute === undefined) {
    if (order.acceptedAtSimMinute === undefined) order.acceptedAtSimMinute = nowMin;
    order.prepStartedAtSimMinute = nowMin;
  } else if (nextStage === 'READY_FOR_PLATING' && order.prepCompletedAtSimMinute === undefined) {
    if (order.prepStartedAtSimMinute === undefined) order.prepStartedAtSimMinute = Math.max(0, nowMin - 4);
    order.prepCompletedAtSimMinute = nowMin;
  } else if (nextStage === 'PLATED') {
    if (order.platingStartedAtSimMinute === undefined) order.platingStartedAtSimMinute = Math.max(0, nowMin - 1);
    order.platingCompletedAtSimMinute = nowMin;
  } else if (nextStage === 'SERVED') {
    if (order.platingCompletedAtSimMinute === undefined) order.platingCompletedAtSimMinute = Math.max(0, nowMin - 1);
    order.servedAtSimMinute = nowMin;
  } else if (nextStage === 'COMPLETED') {
    if (order.servedAtSimMinute === undefined) order.servedAtSimMinute = nowMin;
    order.completedAtSimMinute = nowMin;
    if (order.assignedStaffId) {
      const staff = state.kitchenStaff.find((s) => s.id === order.assignedStaffId);
      if (staff) {
        staff.activeOrders = Math.max(0, staff.activeOrders - 1);
        staff.completedToday += 1;
      }
    }
  }

  return order;
}

/**
 * Controlled simulation engine tick: advances simulation clock by `minutesStep`
 * and executes consistent multi-branch events without duplicate transactions.
 */
export function runSimulationTick(minutesStep = 3): AppState {
  const state = getState();
  const sim = state.simulation;
  sim.simMinute += minutesStep;

  // Wrap day cleanly at 10:00 PM (960 mins from 6:00 AM)
  if (sim.simMinute >= 960) {
    sim.simMinute = 0;
    sim.simDay += 1;
  }

  const nowMin = sim.simMinute;
  const hourOfDay = getSimHourOfDay(nowMin);
  const isPeak = (hourOfDay >= 8 && hourOfDay <= 10) || (hourOfDay >= 12 && hourOfDay <= 14) || (hourOfDay >= 18 && hourOfDay <= 20);
  const arrivalMultiplier = isPeak ? sim.peakIntensity : 0.75;

  // 1. Auto-finish cleaning tables
  for (const table of state.tables) {
    if (
      table.status === 'CLEANING' &&
      table.cleaningEndsAtSimMinute !== undefined &&
      nowMin >= table.cleaningEndsAtSimMinute
    ) {
      table.status = 'AVAILABLE';
      table.cleaningEndsAtSimMinute = undefined;
      pushActivity(state, table.branchId, 'TABLE', `Table ${table.tableNumber} cleaned and ready for seating`, true);
    }

    // Auto-depart guests whose dining duration elapsed
    if (
      table.status === 'OCCUPIED' &&
      table.seatedAtSimMinute !== undefined &&
      nowMin >= table.seatedAtSimMinute + (table.expectedDiningMinutes ?? sim.avgDiningMinutes)
    ) {
      const party = table.currentPartyName ?? 'Diner';
      table.status = 'CLEANING';
      table.cleaningEndsAtSimMinute = nowMin + sim.cleaningMinutes;
      table.currentPartyName = undefined;
      table.currentGroupSize = undefined;
      table.seatedAtSimMinute = undefined;
      table.expectedDiningMinutes = undefined;
      pushActivity(state, table.branchId, 'TABLE', `${party} departed ${table.tableNumber} · Cleaning (${sim.cleaningMinutes}m)`, true);
    }
  }

  // 2. Allocate FIFO waiting queue to best-fit available tables
  for (const waiter of state.waitingQueue.filter((w) => w.status === 'WAITING')) {
    const bestTable = findBestFitTable(state.tables, waiter.branchId, waiter.groupSize);
    if (bestTable) {
      waiter.status = 'SEATED';
      bestTable.status = 'OCCUPIED';
      bestTable.currentPartyName = waiter.customerName;
      bestTable.currentGroupSize = waiter.groupSize;
      bestTable.seatedAtSimMinute = nowMin;
      bestTable.expectedDiningMinutes = sim.avgDiningMinutes;
      pushActivity(
        state,
        waiter.branchId,
        'TABLE',
        `FIFO seated ${waiter.customerName} (${waiter.groupSize}p) at best-fit ${bestTable.tableNumber} (cap ${bestTable.capacity})`,
        true
      );
    }
  }

  // 3. Progress active kitchen orders along the 7-stage lifecycle
  for (const order of state.kitchenOrders) {
    if (order.dayOffset !== 0 || order.stage === 'COMPLETED') continue;
    const elapsed = nowMin - order.placedAtSimMinute;
    if (order.stage === 'ORDER_PLACED' && elapsed >= 1) {
      advanceOrderStage(state, order.id, 'ACCEPTED');
    } else if (order.stage === 'ACCEPTED' && elapsed >= 2) {
      advanceOrderStage(state, order.id, 'PREPARING');
    } else if (order.stage === 'PREPARING' && elapsed >= order.targetPrepMinutes) {
      advanceOrderStage(state, order.id, 'READY_FOR_PLATING');
    } else if (order.stage === 'READY_FOR_PLATING' && elapsed >= order.targetPrepMinutes + 2) {
      advanceOrderStage(state, order.id, 'PLATED');
    } else if (order.stage === 'PLATED' && elapsed >= order.targetPrepMinutes + 4) {
      advanceOrderStage(state, order.id, 'SERVED');
      pushActivity(state, order.branchId, 'KITCHEN', `${order.orderNumber} served to ${order.tableNumber}`, true);
    } else if (order.stage === 'SERVED' && elapsed >= order.targetPrepMinutes + 18) {
      advanceOrderStage(state, order.id, 'COMPLETED');
    }
  }

  // 4. Generate realistic customer arrivals, sweet bills, and dining orders
  const branchPick = state.branches[(Math.floor(nowMin / Math.max(1, minutesStep))) % state.branches.length];
  const eventRoll = Math.random();
  const threshold = Math.min(0.9, (sim.arrivalRatePerHour / 25) * arrivalMultiplier * 0.45);

  if (eventRoll < threshold) {
    const sweet = state.sweets[Math.floor(Math.random() * state.sweets.length)];
    const pieces = 2 + Math.floor(Math.random() * 6);
    const weightGrams = roundMoney(pieces * sweet.pieceWeightGrams);
    const weightKg = Math.round((weightGrams / 1000) * 1000) / 1000;
    const subtotal = roundMoney(weightKg * sweet.ratePerKg);
    const cost = roundMoney(weightKg * sweet.costPerKg);
    const taxAmount = roundMoney((subtotal * sim.taxPercent) / 100);
    const totalAmount = roundMoney(subtotal + taxAmount);
    const payMethod: PaymentMethod = ['UPI', 'CASH', 'CARD'][Math.floor(Math.random() * 3)] as PaymentMethod;

    const invNum = nextInvoiceNumber(branchPick.code);
    state.invoices.unshift({
      id: `inv-sim-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      invoiceNumber: invNum,
      branchId: branchPick.id,
      type: 'SWEET_COUNTER',
      customerName: `Sim Counter Guest`,
      items: [
        {
          name: sweet.name,
          detail: `${pieces} pcs × ${sweet.pieceWeightGrams}g (${weightGrams}g @ ₹${sweet.ratePerKg}/kg)`,
          quantityLabel: `${pieces} pcs`,
          amount: subtotal,
          costAmount: cost,
        },
      ],
      subtotal,
      discountPercent: 0,
      discountAmount: 0,
      taxPercent: sim.taxPercent,
      taxAmount,
      totalAmount,
      totalCost: cost,
      paymentMethod: payMethod,
      createdAtSimMinute: nowMin,
      createdAtLabel: formatSimTime(nowMin),
      dayOffset: 0,
      hourOfDay,
      isSimulated: true,
    });

    sweet.stockKg = Math.max(1, roundMoney(sweet.stockKg - weightKg));
    pushActivity(
      state,
      branchPick.id,
      'BILLING',
      `Sweet Bill ${invNum}: ${pieces} pcs ${sweet.name} (${weightGrams}g) · ₹${totalAmount}`,
      true
    );
  } else if (eventRoll < threshold + 0.35) {
    // Restaurant party arrival + order
    const groupSize = [2, 2, 4, 4, 6][Math.floor(Math.random() * 5)];
    const guestNames = ['Suresh K.', 'Divya M.', 'Ganesh R.', 'Aishwarya P.', 'Bharath S.'];
    const guestName = guestNames[Math.floor(Math.random() * guestNames.length)];
    const bestTable = findBestFitTable(state.tables, branchPick.id, groupSize);

    if (bestTable) {
      bestTable.status = 'OCCUPIED';
      bestTable.currentPartyName = guestName;
      bestTable.currentGroupSize = groupSize;
      bestTable.seatedAtSimMinute = nowMin;
      bestTable.expectedDiningMinutes = sim.avgDiningMinutes;

      const item = state.menuItems[Math.floor(Math.random() * state.menuItems.length)];
      const qty = Math.max(1, Math.min(4, groupSize));
      const subtotal = roundMoney(item.price * qty);
      const cost = roundMoney(item.costPrice * qty);
      const taxAmount = roundMoney((subtotal * sim.taxPercent) / 100);
      const totalAmount = roundMoney(subtotal + taxAmount);
      const invNum = nextInvoiceNumber(branchPick.code);

      state.invoices.unshift({
        id: `inv-sim-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        invoiceNumber: invNum,
        branchId: branchPick.id,
        type: 'RESTAURANT',
        customerName: guestName,
        items: [
          {
            name: item.name,
            detail: `${qty} × ₹${item.price}`,
            quantityLabel: `${qty} nos`,
            amount: subtotal,
            costAmount: cost,
          },
        ],
        subtotal,
        discountPercent: 0,
        discountAmount: 0,
        taxPercent: sim.taxPercent,
        taxAmount,
        totalAmount,
        totalCost: cost,
        paymentMethod: 'UPI',
        createdAtSimMinute: nowMin,
        createdAtLabel: formatSimTime(nowMin),
        dayOffset: 0,
        hourOfDay,
        isSimulated: true,
      });

      state.kitchenOrders.unshift({
        id: `ko-sim-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        orderNumber: `ORD-${branchPick.code}-${String(nowMin).padStart(3, '0')}${Math.floor(Math.random() * 9)}`,
        branchId: branchPick.id,
        tableId: bestTable.id,
        tableNumber: bestTable.tableNumber,
        customerName: guestName,
        channel: 'DINE_IN',
        items: [
          {
            menuItemId: item.id,
            name: item.name,
            quantity: qty,
            price: item.price,
            costPrice: item.costPrice,
            prepTargetMinutes: item.prepTargetMinutes,
          },
        ],
        totalAmount,
        totalCost: cost,
        stage: 'ORDER_PLACED',
        placedAtSimMinute: nowMin,
        targetPrepMinutes: item.prepTargetMinutes,
        isSimulated: true,
        dayOffset: 0,
        hourOfDay,
      });

      // Deduct one key ingredient atomically
      const ing = state.inventory.find((i) => i.branchId === branchPick.id);
      if (ing) {
        ing.currentStock = Math.max(2, roundMoney(ing.currentStock - 0.35));
      }

      pushActivity(
        state,
        branchPick.id,
        'SIMULATION',
        `${guestName} (${groupSize}p) seated at ${bestTable.tableNumber} & ordered ${qty}× ${item.name}`,
        true
      );
    } else {
      state.waitingQueue.push({
        id: `wq-sim-${Date.now()}`,
        branchId: branchPick.id,
        customerName: guestName,
        groupSize,
        arrivedAtSimMinute: nowMin,
        arrivedAtLabel: formatSimTime(nowMin),
        status: 'WAITING',
      });
      pushActivity(
        state,
        branchPick.id,
        'TABLE',
        `${guestName} (${groupSize}p) added to FIFO waiting queue`,
        true
      );
    }
  }

  saveState(state);
  return state;
}
