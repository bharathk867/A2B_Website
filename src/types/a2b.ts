export type UserRole = 'ADMIN' | 'BRANCH_MANAGER' | 'STAFF';

export type NavSection =
  | 'dashboard'
  | 'sweet-billing'
  | 'restaurant-pos'
  | 'table-management'
  | 'kitchen-ops'
  | 'branches'
  | 'inventory'
  | 'sales-analytics'
  | 'profit-loss'
  | 'peak-hours'
  | 'simulation'
  | 'settings';

export type TableStatus = 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'CLEANING';

export type KitchenStage =
  | 'ORDER_PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY_FOR_PLATING'
  | 'PLATED'
  | 'SERVED'
  | 'COMPLETED';

export type PaymentMethod = 'CASH' | 'UPI' | 'CARD';

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  managerName: string;
  seatingCapacity: number;
  dailyRent: number;
  dailySalaries: number;
  dailyElectricity: number;
  dailyMaintenance: number;
}

export interface SweetItem {
  id: string;
  name: string;
  category: string;
  ratePerKg: number;
  costPerKg: number;
  pieceWeightGrams: number;
  defaultMode: 'PIECE' | 'WEIGHT';
  stockKg: number;
}

export interface MenuItem {
  id: string;
  name: string;
  category: 'Tiffin' | 'Meals' | 'Chaat & Snacks' | 'Beverages';
  price: number;
  costPrice: number;
  prepTargetMinutes: number;
}

export interface SweetCartLine {
  lineId: string;
  sweetId: string;
  sweetName: string;
  billingMode: 'PIECE' | 'WEIGHT';
  ratePerKg: number;
  costPerKg: number;
  pieceWeightGrams: number;
  pieces?: number;
  weightGrams: number;
  weightKg: number;
  amount: number;
  costAmount: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  branchId: string;
  type: 'SWEET_COUNTER' | 'RESTAURANT';
  customerName: string;
  customerPhone?: string;
  items: {
    name: string;
    detail: string;
    quantityLabel: string;
    amount: number;
    costAmount: number;
  }[];
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
  totalCost: number;
  paymentMethod: PaymentMethod;
  createdAtSimMinute: number;
  createdAtLabel: string;
  dayOffset: number; // 0 = today, -1..-6 = historical 7 days
  hourOfDay: number; // 6..21
  isSimulated: boolean;
}

export interface DiningTable {
  id: string;
  branchId: string;
  tableNumber: string;
  capacity: number;
  status: TableStatus;
  currentPartyName?: string;
  currentGroupSize?: number;
  seatedAtSimMinute?: number;
  expectedDiningMinutes?: number;
  cleaningEndsAtSimMinute?: number;
  reservedForName?: string;
}

export interface WaitingParty {
  id: string;
  branchId: string;
  customerName: string;
  groupSize: number;
  arrivedAtSimMinute: number;
  arrivedAtLabel: string;
  status: 'WAITING' | 'SEATED' | 'CANCELLED';
}

export interface KitchenStaffMember {
  id: string;
  branchId: string;
  name: string;
  station: 'Dosa & Tiffin' | 'Meals & Curry' | 'Plating & Expo' | 'Sweet Counter';
  activeOrders: number;
  completedToday: number;
}

export interface KitchenOrder {
  id: string;
  orderNumber: string;
  branchId: string;
  tableId?: string;
  tableNumber: string;
  customerName: string;
  channel: 'DINE_IN' | 'TAKEAWAY';
  items: {
    menuItemId: string;
    name: string;
    quantity: number;
    price: number;
    costPrice: number;
    prepTargetMinutes: number;
  }[];
  totalAmount: number;
  totalCost: number;
  stage: KitchenStage;
  assignedStaffId?: string;
  assignedStaffName?: string;
  placedAtSimMinute: number;
  acceptedAtSimMinute?: number;
  prepStartedAtSimMinute?: number;
  prepCompletedAtSimMinute?: number;
  platingStartedAtSimMinute?: number;
  platingCompletedAtSimMinute?: number;
  servedAtSimMinute?: number;
  completedAtSimMinute?: number;
  targetPrepMinutes: number;
  isSimulated: boolean;
  dayOffset: number;
  hourOfDay: number;
}

export interface InventoryItem {
  id: string;
  branchId: string;
  name: string;
  unit: 'kg' | 'litre' | 'pcs';
  currentStock: number;
  reorderLevel: number;
  unitCost: number;
  lastUpdatedLabel: string;
}

export interface ExpenseRecord {
  id: string;
  branchId: string;
  category: 'Rent' | 'Salaries' | 'Electricity' | 'Maintenance' | 'Ingredients' | 'Other';
  description: string;
  amount: number;
  dayOffset: number;
  isSimulated: boolean;
  createdAtLabel: string;
}

export interface ActivityEvent {
  id: string;
  branchId: string;
  category: 'BILLING' | 'TABLE' | 'KITCHEN' | 'INVENTORY' | 'SIMULATION';
  message: string;
  timeLabel: string;
  isSimulated: boolean;
}

export interface SimulationConfig {
  running: boolean;
  paused: boolean;
  speed: 1 | 2 | 5 | 10;
  simMinute: number; // minutes from 06:00 AM (0 = 06:00, 960 = 22:00)
  simDay: number;
  arrivalRatePerHour: number;
  peakIntensity: number; // 1.0 - 2.5
  avgDiningMinutes: number;
  cleaningMinutes: number;
  kitchenStaffPerBranch: number;
  counterStaffPerBranch: number;
  taxPercent: number;
}

export interface AppState {
  branches: Branch[];
  sweets: SweetItem[];
  menuItems: MenuItem[];
  tables: DiningTable[];
  waitingQueue: WaitingParty[];
  kitchenOrders: KitchenOrder[];
  kitchenStaff: KitchenStaffMember[];
  invoices: Invoice[];
  inventory: InventoryItem[];
  expenses: ExpenseRecord[];
  activityFeed: ActivityEvent[];
  simulation: SimulationConfig;
}
