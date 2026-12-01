import {
  AppState,
  Branch,
  DiningTable,
  ExpenseRecord,
  InventoryItem,
  Invoice,
  KitchenOrder,
  KitchenStaffMember,
  MenuItem,
  SweetItem,
  WaitingParty,
} from '../src/types/a2b';
import { formatSimTime, roundMoney } from '../src/utils/calculations';

export function createSeedState(): AppState {
  const branches: Branch[] = [
    {
      id: 'br-anna',
      code: 'ANN',
      name: 'Chennai - Anna Nagar',
      city: 'Chennai',
      managerName: 'Karthik Sundaram',
      seatingCapacity: 28,
      dailyRent: 14500,
      dailySalaries: 18500,
      dailyElectricity: 3800,
      dailyMaintenance: 2100,
    },
    {
      id: 'br-tnagar',
      code: 'TNG',
      name: 'Chennai - T. Nagar',
      city: 'Chennai',
      managerName: 'Meenakshi Iyer',
      seatingCapacity: 32,
      dailyRent: 16800,
      dailySalaries: 21000,
      dailyElectricity: 4200,
      dailyMaintenance: 2400,
    },
    {
      id: 'br-velachery',
      code: 'VLC',
      name: 'Chennai - Velachery',
      city: 'Chennai',
      managerName: 'Aravind Krishnan',
      seatingCapacity: 24,
      dailyRent: 12200,
      dailySalaries: 15800,
      dailyElectricity: 3200,
      dailyMaintenance: 1800,
    },
    {
      id: 'br-pondy',
      code: 'PDY',
      name: 'Puducherry - Main Branch',
      city: 'Puducherry',
      managerName: 'Lakshmi Narayanan',
      seatingCapacity: 22,
      dailyRent: 9800,
      dailySalaries: 13200,
      dailyElectricity: 2700,
      dailyMaintenance: 1500,
    },
  ];

  const sweets: SweetItem[] = [
    { id: 'sw-01', name: 'Ghee Mysore Pak', category: 'Ghee Sweets', ratePerKg: 760, costPerKg: 410, pieceWeightGrams: 30, defaultMode: 'PIECE', stockKg: 24.5 },
    { id: 'sw-02', name: 'Classic Mysore Pak', category: 'Traditional', ratePerKg: 400, costPerKg: 215, pieceWeightGrams: 25, defaultMode: 'PIECE', stockKg: 18.0 },
    { id: 'sw-03', name: 'Motichoor Laddu', category: 'Festive', ratePerKg: 500, costPerKg: 265, pieceWeightGrams: 40, defaultMode: 'WEIGHT', stockKg: 32.0 },
    { id: 'sw-04', name: 'Kaju Katli', category: 'Cashew Sweets', ratePerKg: 1120, costPerKg: 640, pieceWeightGrams: 18, defaultMode: 'WEIGHT', stockKg: 19.5 },
    { id: 'sw-05', name: 'Badusha', category: 'Traditional', ratePerKg: 520, costPerKg: 270, pieceWeightGrams: 45, defaultMode: 'PIECE', stockKg: 21.0 },
    { id: 'sw-06', name: 'Gulab Jamun', category: 'Milk Sweets', ratePerKg: 480, costPerKg: 245, pieceWeightGrams: 40, defaultMode: 'PIECE', stockKg: 26.0 },
    { id: 'sw-07', name: 'Jangiri', category: 'Traditional', ratePerKg: 540, costPerKg: 280, pieceWeightGrams: 35, defaultMode: 'WEIGHT', stockKg: 16.5 },
    { id: 'sw-08', name: 'Adhirasam', category: 'Heritage', ratePerKg: 560, costPerKg: 295, pieceWeightGrams: 50, defaultMode: 'PIECE', stockKg: 14.0 },
    { id: 'sw-09', name: 'Milk Cake', category: 'Milk Sweets', ratePerKg: 680, costPerKg: 370, pieceWeightGrams: 35, defaultMode: 'WEIGHT', stockKg: 15.0 },
    { id: 'sw-10', name: 'Rasmalai', category: 'Bengali Sweets', ratePerKg: 640, costPerKg: 340, pieceWeightGrams: 60, defaultMode: 'PIECE', stockKg: 12.0 },
    { id: 'sw-11', name: 'Soan Papdi', category: 'Flaky Sweets', ratePerKg: 580, costPerKg: 290, pieceWeightGrams: 25, defaultMode: 'WEIGHT', stockKg: 22.0 },
    { id: 'sw-12', name: 'Srivilliputhur Palkova', category: 'Milk Sweets', ratePerKg: 720, costPerKg: 390, pieceWeightGrams: 30, defaultMode: 'WEIGHT', stockKg: 17.5 },
    { id: 'sw-13', name: 'Coconut Burfi', category: 'Traditional', ratePerKg: 500, costPerKg: 255, pieceWeightGrams: 30, defaultMode: 'PIECE', stockKg: 13.0 },
    { id: 'sw-14', name: 'Boondi Laddu', category: 'Festive', ratePerKg: 460, costPerKg: 240, pieceWeightGrams: 45, defaultMode: 'WEIGHT', stockKg: 28.0 },
    { id: 'sw-15', name: 'Kaju Pista Roll', category: 'Cashew Sweets', ratePerKg: 1240, costPerKg: 710, pieceWeightGrams: 22, defaultMode: 'PIECE', stockKg: 11.5 },
    { id: 'sw-16', name: 'Kalakand', category: 'Milk Sweets', ratePerKg: 660, costPerKg: 355, pieceWeightGrams: 32, defaultMode: 'WEIGHT', stockKg: 14.5 },
  ];

  const menuItems: MenuItem[] = [
    { id: 'mn-01', name: 'Ghee Masala Dosa', category: 'Tiffin', price: 145, costPrice: 52, prepTargetMinutes: 8 },
    { id: 'mn-02', name: 'Idli Sambar (2 Pcs)', category: 'Tiffin', price: 75, costPrice: 24, prepTargetMinutes: 4 },
    { id: 'mn-03', name: 'South Indian Full Meals', category: 'Meals', price: 220, costPrice: 84, prepTargetMinutes: 12 },
    { id: 'mn-04', name: 'Poori Masala (3 Pcs)', category: 'Tiffin', price: 115, costPrice: 41, prepTargetMinutes: 7 },
    { id: 'mn-05', name: 'Ven Pongal & Medu Vada', category: 'Tiffin', price: 125, costPrice: 44, prepTargetMinutes: 6 },
    { id: 'mn-06', name: 'Rava Onion Roast', category: 'Tiffin', price: 140, costPrice: 48, prepTargetMinutes: 9 },
    { id: 'mn-07', name: 'Mini Tiffin Combo', category: 'Tiffin', price: 185, costPrice: 68, prepTargetMinutes: 10 },
    { id: 'mn-08', name: 'Madras Filter Coffee', category: 'Beverages', price: 55, costPrice: 16, prepTargetMinutes: 3 },
    { id: 'mn-09', name: 'Paneer Butter Masala + Naan', category: 'Meals', price: 265, costPrice: 98, prepTargetMinutes: 14 },
    { id: 'mn-10', name: 'Subz Veg Biryani', category: 'Meals', price: 210, costPrice: 78, prepTargetMinutes: 11 },
    { id: 'mn-11', name: 'Bisibele Bath', category: 'Meals', price: 135, costPrice: 46, prepTargetMinutes: 6 },
    { id: 'mn-12', name: 'Curd Rice & Pickle', category: 'Meals', price: 105, costPrice: 34, prepTargetMinutes: 4 },
    { id: 'mn-13', name: 'Chole Bhature', category: 'Chaat & Snacks', price: 165, costPrice: 58, prepTargetMinutes: 9 },
    { id: 'mn-14', name: 'Samosa Ragda Chaat', category: 'Chaat & Snacks', price: 95, costPrice: 32, prepTargetMinutes: 5 },
    { id: 'mn-15', name: 'Madurai Bun Parotta', category: 'Tiffin', price: 150, costPrice: 54, prepTargetMinutes: 10 },
    { id: 'mn-16', name: 'Saffron Badam Milk', category: 'Beverages', price: 85, costPrice: 28, prepTargetMinutes: 3 },
  ];

  // Current simulation clock: 12:45 PM (6:00 AM + 405 mins) — right during lunch rush!
  const currentSimMinute = 405;

  const tables: DiningTable[] = [];
  const capacities = [2, 4, 4, 6, 4, 8];
  const sampleStatuses: ('AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'CLEANING')[] = [
    'OCCUPIED',
    'AVAILABLE',
    'RESERVED',
    'CLEANING',
    'OCCUPIED',
    'AVAILABLE',
  ];
  const guestNames = ['Raghavan Family', 'Priya & Team', 'Senthil Kumar', 'Anitha Nair', 'Vikram Rao', 'Deepak Party'];

  branches.forEach((b, bIdx) => {
    capacities.forEach((cap, idx) => {
      const status = sampleStatuses[(idx + bIdx) % sampleStatuses.length];
      const tableNum = `T${idx + 1}`;
      tables.push({
        id: `${b.id}-${tableNum}`,
        branchId: b.id,
        tableNumber: tableNum,
        capacity: cap,
        status,
        currentPartyName: status === 'OCCUPIED' ? guestNames[(idx + bIdx) % guestNames.length] : undefined,
        currentGroupSize: status === 'OCCUPIED' ? Math.max(2, cap - 1) : undefined,
        seatedAtSimMinute: status === 'OCCUPIED' ? currentSimMinute - (12 + idx * 4) : undefined,
        expectedDiningMinutes: status === 'OCCUPIED' ? 32 : undefined,
        cleaningEndsAtSimMinute: status === 'CLEANING' ? currentSimMinute + 3 : undefined,
        reservedForName: status === 'RESERVED' ? 'Dr. Subramanian (VIP)' : undefined,
      });
    });
  });

  const waitingQueue: WaitingParty[] = [
    {
      id: 'wq-1',
      branchId: 'br-anna',
      customerName: 'Nandini & Family',
      groupSize: 4,
      arrivedAtSimMinute: currentSimMinute - 8,
      arrivedAtLabel: formatSimTime(currentSimMinute - 8),
      status: 'WAITING',
    },
    {
      id: 'wq-2',
      branchId: 'br-anna',
      customerName: 'Harish V.',
      groupSize: 2,
      arrivedAtSimMinute: currentSimMinute - 4,
      arrivedAtLabel: formatSimTime(currentSimMinute - 4),
      status: 'WAITING',
    },
    {
      id: 'wq-3',
      branchId: 'br-tnagar',
      customerName: 'Kavitha Party',
      groupSize: 6,
      arrivedAtSimMinute: currentSimMinute - 11,
      arrivedAtLabel: formatSimTime(currentSimMinute - 11),
      status: 'WAITING',
    },
  ];

  const kitchenStaff: KitchenStaffMember[] = [];
  const staffRoster = [
    { name: 'Chef Murugan', station: 'Dosa & Tiffin' as const },
    { name: 'Chef Balasubramanian', station: 'Meals & Curry' as const },
    { name: 'Ramesh K.', station: 'Plating & Expo' as const },
    { name: 'Divya S.', station: 'Sweet Counter' as const },
  ];
  branches.forEach((b, bIdx) => {
    staffRoster.forEach((st, sIdx) => {
      kitchenStaff.push({
        id: `st-${b.code}-${sIdx + 1}`,
        branchId: b.id,
        name: st.name,
        station: st.station,
        activeOrders: sIdx < 2 ? 1 + ((bIdx + sIdx) % 2) : 0,
        completedToday: 18 + bIdx * 4 + sIdx * 3,
      });
    });
  });

  const kitchenOrders: KitchenOrder[] = [
    {
      id: 'ko-live-1',
      orderNumber: 'ORD-ANN-401',
      branchId: 'br-anna',
      tableId: 'br-anna-T1',
      tableNumber: 'T1',
      customerName: 'Raghavan Family',
      channel: 'DINE_IN',
      items: [
        { menuItemId: 'mn-01', name: 'Ghee Masala Dosa', quantity: 2, price: 145, costPrice: 52, prepTargetMinutes: 8 },
        { menuItemId: 'mn-08', name: 'Madras Filter Coffee', quantity: 2, price: 55, costPrice: 16, prepTargetMinutes: 3 },
      ],
      totalAmount: 400,
      totalCost: 136,
      stage: 'PREPARING',
      assignedStaffId: 'st-ANN-1',
      assignedStaffName: 'Chef Murugan',
      placedAtSimMinute: currentSimMinute - 7,
      acceptedAtSimMinute: currentSimMinute - 6,
      prepStartedAtSimMinute: currentSimMinute - 5,
      targetPrepMinutes: 8,
      isSimulated: true,
      dayOffset: 0,
      hourOfDay: 12,
    },
    {
      id: 'ko-live-2',
      orderNumber: 'ORD-ANN-402',
      branchId: 'br-anna',
      tableId: 'br-anna-T5',
      tableNumber: 'T5',
      customerName: 'Vikram Rao',
      channel: 'DINE_IN',
      items: [
        { menuItemId: 'mn-03', name: 'South Indian Full Meals', quantity: 3, price: 220, costPrice: 84, prepTargetMinutes: 12 },
      ],
      totalAmount: 660,
      totalCost: 252,
      stage: 'READY_FOR_PLATING',
      assignedStaffId: 'st-ANN-2',
      assignedStaffName: 'Chef Balasubramanian',
      placedAtSimMinute: currentSimMinute - 12,
      acceptedAtSimMinute: currentSimMinute - 11,
      prepStartedAtSimMinute: currentSimMinute - 10,
      prepCompletedAtSimMinute: currentSimMinute - 1,
      targetPrepMinutes: 12,
      isSimulated: true,
      dayOffset: 0,
      hourOfDay: 12,
    },
    {
      id: 'ko-live-3',
      orderNumber: 'ORD-ANN-403',
      branchId: 'br-anna',
      tableNumber: 'Takeaway',
      customerName: 'Arjun Mehta',
      channel: 'TAKEAWAY',
      items: [
        { menuItemId: 'mn-07', name: 'Mini Tiffin Combo', quantity: 2, price: 185, costPrice: 68, prepTargetMinutes: 10 },
      ],
      totalAmount: 370,
      totalCost: 136,
      stage: 'ORDER_PLACED',
      placedAtSimMinute: currentSimMinute - 2,
      targetPrepMinutes: 10,
      isSimulated: true,
      dayOffset: 0,
      hourOfDay: 12,
    },
    {
      id: 'ko-live-4',
      orderNumber: 'ORD-TNG-401',
      branchId: 'br-tnagar',
      tableId: 'br-tnagar-T4',
      tableNumber: 'T4',
      customerName: 'Priya & Team',
      channel: 'DINE_IN',
      items: [
        { menuItemId: 'mn-09', name: 'Paneer Butter Masala + Naan', quantity: 2, price: 265, costPrice: 98, prepTargetMinutes: 14 },
        { menuItemId: 'mn-10', name: 'Subz Veg Biryani', quantity: 2, price: 210, costPrice: 78, prepTargetMinutes: 11 },
      ],
      totalAmount: 950,
      totalCost: 352,
      stage: 'PLATED',
      assignedStaffId: 'st-TNG-3',
      assignedStaffName: 'Ramesh K.',
      placedAtSimMinute: currentSimMinute - 15,
      acceptedAtSimMinute: currentSimMinute - 14,
      prepStartedAtSimMinute: currentSimMinute - 13,
      prepCompletedAtSimMinute: currentSimMinute - 3,
      platingStartedAtSimMinute: currentSimMinute - 3,
      platingCompletedAtSimMinute: currentSimMinute - 1,
      targetPrepMinutes: 14,
      isSimulated: true,
      dayOffset: 0,
      hourOfDay: 12,
    },
  ];

  // Generate 7 days of historical + today's simulated invoices and completed kitchen orders across all 4 branches
  const invoices: Invoice[] = [];
  const expenses: ExpenseRecord[] = [];
  const hourlyWeights: Record<number, number> = {
    6: 2,
    7: 3,
    8: 5,
    9: 6,
    10: 3,
    11: 3,
    12: 7,
    13: 8,
    14: 4,
    15: 2,
    16: 4,
    17: 6,
    18: 7,
    19: 8,
    20: 6,
    21: 3,
  };
  const branchScale: Record<string, number> = {
    'br-anna': 1.15,
    'br-tnagar': 1.28,
    'br-velachery': 0.95,
    'br-pondy': 0.78,
  };

  let invSeq = 1001;
  for (let dayOffset = -6; dayOffset <= 0; dayOffset++) {
    for (const branch of branches) {
      // Operating expenses per day per branch
      expenses.push(
        {
          id: `exp-${branch.code}-${dayOffset}-rent`,
          branchId: branch.id,
          category: 'Rent',
          description: `${branch.name} Daily Lease Allocation`,
          amount: branch.dailyRent,
          dayOffset,
          isSimulated: true,
          createdAtLabel: dayOffset === 0 ? 'Today 06:00 AM' : `Day ${dayOffset}`,
        },
        {
          id: `exp-${branch.code}-${dayOffset}-sal`,
          branchId: branch.id,
          category: 'Salaries',
          description: `${branch.name} Kitchen & Counter Staff Payroll`,
          amount: branch.dailySalaries,
          dayOffset,
          isSimulated: true,
          createdAtLabel: dayOffset === 0 ? 'Today 06:00 AM' : `Day ${dayOffset}`,
        },
        {
          id: `exp-${branch.code}-${dayOffset}-elec`,
          branchId: branch.id,
          category: 'Electricity',
          description: `${branch.name} Cold Storage & Kitchen Power`,
          amount: branch.dailyElectricity,
          dayOffset,
          isSimulated: true,
          createdAtLabel: dayOffset === 0 ? 'Today 06:00 AM' : `Day ${dayOffset}`,
        },
        {
          id: `exp-${branch.code}-${dayOffset}-maint`,
          branchId: branch.id,
          category: 'Maintenance',
          description: `${branch.name} Equipment & Hygiene`,
          amount: branch.dailyMaintenance,
          dayOffset,
          isSimulated: true,
          createdAtLabel: dayOffset === 0 ? 'Today 06:00 AM' : `Day ${dayOffset}`,
        }
      );

      const scale = branchScale[branch.id] ?? 1;
      const maxHour = dayOffset === 0 ? 12 : 21;

      for (let hour = 6; hour <= maxHour; hour++) {
        const count = Math.max(1, Math.round((hourlyWeights[hour] ?? 2) * scale * (dayOffset === 0 ? 0.9 : 0.7)));
        for (let k = 0; k < count; k++) {
          const isSweet = (k + hour) % 3 === 0;
          const seqNum = invSeq++;
          const simMinute = (hour - 6) * 60 + ((k * 11) % 55);
          const paymentMethods = ['UPI', 'CASH', 'CARD'] as const;
          const paymentMethod = paymentMethods[(seqNum + k) % 3];

          if (isSweet) {
            const sweet = sweets[(seqNum + k) % sweets.length];
            const weightKg = ((k % 4) + 1) * 0.25;
            const subtotal = roundMoney(weightKg * sweet.ratePerKg);
            const costAmount = roundMoney(weightKg * sweet.costPerKg);
            const taxAmount = roundMoney(subtotal * 0.05);
            const totalAmount = roundMoney(subtotal + taxAmount);

            invoices.push({
              id: `inv-${seqNum}`,
              invoiceNumber: `A2B-${branch.code}-${2026000 + seqNum}`,
              branchId: branch.id,
              type: 'SWEET_COUNTER',
              customerName: `Guest #${seqNum}`,
              items: [
                {
                  name: sweet.name,
                  detail: `${weightKg.toFixed(3)} kg @ ₹${sweet.ratePerKg}/kg`,
                  quantityLabel: `${Math.round(weightKg * 1000)}g`,
                  amount: subtotal,
                  costAmount,
                },
              ],
              subtotal,
              discountPercent: 0,
              discountAmount: 0,
              taxPercent: 5,
              taxAmount,
              totalAmount,
              totalCost: costAmount,
              paymentMethod,
              createdAtSimMinute: simMinute,
              createdAtLabel: formatSimTime(simMinute),
              dayOffset,
              hourOfDay: hour,
              isSimulated: true,
            });
          } else {
            const itemA = menuItems[(seqNum + k) % menuItems.length];
            const itemB = menuItems[(seqNum + k + 3) % menuItems.length];
            const qtyA = 1 + (k % 2);
            const qtyB = 1 + ((k + 1) % 2);
            const subtotal = roundMoney(itemA.price * qtyA + itemB.price * qtyB);
            const costAmount = roundMoney(itemA.costPrice * qtyA + itemB.costPrice * qtyB);
            const taxAmount = roundMoney(subtotal * 0.05);
            const totalAmount = roundMoney(subtotal + taxAmount);

            invoices.push({
              id: `inv-${seqNum}`,
              invoiceNumber: `A2B-${branch.code}-${2026000 + seqNum}`,
              branchId: branch.id,
              type: 'RESTAURANT',
              customerName: `Diner #${seqNum}`,
              items: [
                {
                  name: itemA.name,
                  detail: `${qtyA} × ₹${itemA.price}`,
                  quantityLabel: `${qtyA} nos`,
                  amount: roundMoney(itemA.price * qtyA),
                  costAmount: roundMoney(itemA.costPrice * qtyA),
                },
                {
                  name: itemB.name,
                  detail: `${qtyB} × ₹${itemB.price}`,
                  quantityLabel: `${qtyB} nos`,
                  amount: roundMoney(itemB.price * qtyB),
                  costAmount: roundMoney(itemB.costPrice * qtyB),
                },
              ],
              subtotal,
              discountPercent: 0,
              discountAmount: 0,
              taxPercent: 5,
              taxAmount,
              totalAmount,
              totalCost: costAmount,
              paymentMethod,
              createdAtSimMinute: simMinute,
              createdAtLabel: formatSimTime(simMinute),
              dayOffset,
              hourOfDay: hour,
              isSimulated: true,
            });

            if (dayOffset === 0) {
              const prepStart = simMinute + 1;
              const prepEnd = prepStart + Math.max(4, itemA.prepTargetMinutes - (k % 2));
              const plateEnd = prepEnd + 2;
              const servedAt = plateEnd + 2;
              kitchenOrders.push({
                id: `ko-hist-${seqNum}`,
                orderNumber: `ORD-${branch.code}-${seqNum}`,
                branchId: branch.id,
                tableNumber: `T${(k % 6) + 1}`,
                customerName: `Diner #${seqNum}`,
                channel: 'DINE_IN',
                items: [
                  {
                    menuItemId: itemA.id,
                    name: itemA.name,
                    quantity: qtyA,
                    price: itemA.price,
                    costPrice: itemA.costPrice,
                    prepTargetMinutes: itemA.prepTargetMinutes,
                  },
                ],
                totalAmount,
                totalCost: costAmount,
                stage: 'COMPLETED',
                assignedStaffName: staffRoster[k % 2].name,
                placedAtSimMinute: simMinute,
                acceptedAtSimMinute: simMinute + 1,
                prepStartedAtSimMinute: prepStart,
                prepCompletedAtSimMinute: prepEnd,
                platingStartedAtSimMinute: prepEnd,
                platingCompletedAtSimMinute: plateEnd,
                servedAtSimMinute: servedAt,
                completedAtSimMinute: servedAt + 15,
                targetPrepMinutes: itemA.prepTargetMinutes,
                isSimulated: true,
                dayOffset: 0,
                hourOfDay: hour,
              });
            }
          }
        }
      }
    }
  }

  const inventory: InventoryItem[] = [];
  const baseIngredients = [
    { name: 'Pure Cow Ghee', unit: 'kg' as const, stock: 42, reorder: 15, cost: 580 },
    { name: 'Cashew Nuts (W240)', unit: 'kg' as const, stock: 26, reorder: 10, cost: 780 },
    { name: 'Besan (Gram Flour)', unit: 'kg' as const, stock: 68, reorder: 20, cost: 92 },
    { name: 'Refined Sugar', unit: 'kg' as const, stock: 110, reorder: 35, cost: 46 },
    { name: 'Idli / Dosa Batter', unit: 'litre' as const, stock: 85, reorder: 30, cost: 55 },
    { name: 'Sona Masoori Rice', unit: 'kg' as const, stock: 120, reorder: 40, cost: 64 },
    { name: 'Aavin Full Cream Milk', unit: 'litre' as const, stock: 74, reorder: 25, cost: 62 },
    { name: 'Filter Coffee Powder', unit: 'kg' as const, stock: 14, reorder: 8, cost: 540 },
  ];

  branches.forEach((b, bIdx) => {
    baseIngredients.forEach((ing, iIdx) => {
      const variance = ((bIdx + iIdx) % 3) * 4;
      inventory.push({
        id: `inv-${b.code}-${iIdx + 1}`,
        branchId: b.id,
        name: ing.name,
        unit: ing.unit,
        currentStock: Math.max(6, ing.stock - variance - (iIdx === 7 && bIdx === 0 ? 7 : 0)),
        reorderLevel: ing.reorder,
        unitCost: ing.cost,
        lastUpdatedLabel: 'Today 12:30 PM',
      });
    });
  });

  return {
    branches,
    sweets,
    menuItems,
    tables,
    waitingQueue,
    kitchenOrders,
    kitchenStaff,
    invoices,
    inventory,
    expenses,
    activityFeed: [
      {
        id: 'act-1',
        branchId: 'br-anna',
        category: 'TABLE',
        message: 'Best-Fit Algorithm queued Nandini & Family (4) — Est. wait 3m (T4 cleaning)',
        timeLabel: formatSimTime(currentSimMinute - 8),
        isSimulated: true,
      },
      {
        id: 'act-2',
        branchId: 'br-anna',
        category: 'KITCHEN',
        message: 'ORD-ANN-402 (Full Meals ×3) moved to Ready for Plating by Chef Balasubramanian',
        timeLabel: formatSimTime(currentSimMinute - 1),
        isSimulated: true,
      },
      {
        id: 'act-3',
        branchId: 'br-tnagar',
        category: 'KITCHEN',
        message: 'ORD-TNG-401 plated in 2 mins — awaiting server pickup for Table T4',
        timeLabel: formatSimTime(currentSimMinute - 1),
        isSimulated: true,
      },
    ],
    simulation: {
      running: false,
      paused: false,
      speed: 2,
      simMinute: currentSimMinute,
      simDay: 1,
      arrivalRatePerHour: 18,
      peakIntensity: 1.4,
      avgDiningMinutes: 32,
      cleaningMinutes: 5,
      kitchenStaffPerBranch: 4,
      counterStaffPerBranch: 2,
      taxPercent: 5,
    },
  };
}
