import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { BranchFinanceView } from './components/BranchFinanceView';
import { KitchenOperationsView } from './components/KitchenOperationsView';
import { OverviewModelView } from './components/OverviewModelView';
import { RestaurantPosView } from './components/RestaurantPosView';
import { Sidebar } from './components/Sidebar';
import { SimulationAndGuideView } from './components/SimulationAndGuideView';
import { SweetBillingView } from './components/SweetBillingView';
import { TableManagementView } from './components/TableManagementView';
import { TopBar } from './components/TopBar';
import {
  AppState,
  Invoice,
  KitchenStage,
  NavSection,
  PaymentMethod,
  SimulationConfig,
  UserRole,
} from './types/a2b';

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [role, setRole] = useState<UserRole>('ADMIN');
  const [selectedBranchId, setSelectedBranchId] = useState<string | 'ALL'>('ALL');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const res = await axios.get<AppState>('/api/state');
      setState(res.data);
      setError(null);
    } catch {
      setError('Unable to reach A2B Operations API. Ensure the backend server is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const handleRoleChange = async (nextRole: UserRole) => {
    setRole(nextRole);
    const branchScope =
      nextRole === 'ADMIN'
        ? selectedBranchId
        : selectedBranchId === 'ALL'
        ? state?.branches[0]?.id || 'br-anna'
        : selectedBranchId;

    if (nextRole !== 'ADMIN' && selectedBranchId === 'ALL') {
      setSelectedBranchId(state?.branches[0]?.id || 'br-anna');
    }

    if (nextRole === 'STAFF' && ['branches', 'inventory', 'sales-analytics', 'profit-loss', 'peak-hours', 'simulation'].includes(activeNav)) {
      setActiveNav('sweet-billing');
    }

    try {
      const res = await axios.post<{ token: string }>('/api/auth/session', {
        role: nextRole,
        branchId: branchScope,
      });
      axios.defaults.headers.common.Authorization = `Bearer ${res.data.token}`;
      showToast(`Switched RBAC session to ${nextRole.replace('_', ' ')}`);
    } catch {
      // Ignore optional token error
    }
  };

  // Controlled simulation clock loop
  useEffect(() => {
    if (!state?.simulation.running || state.simulation.paused) return;
    const intervalMs = Math.max(450, Math.round(2400 / state.simulation.speed));
    const timer = setInterval(async () => {
      try {
        const res = await axios.post<{ state: AppState }>('/api/simulation/control', {
          action: 'STEP',
        });
        setState(res.data.state);
      } catch {
        // Keep running gracefully
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [state?.simulation.running, state?.simulation.paused, state?.simulation.speed]);

  const activeBranchId = useMemo(() => {
    if (!state) return 'br-anna';
    if (selectedBranchId !== 'ALL') return selectedBranchId;
    return state.branches[0]?.id || 'br-anna';
  }, [state, selectedBranchId]);

  const branchLabel = useMemo(() => {
    if (!state) return 'All Branches';
    if (selectedBranchId === 'ALL') return 'All 4 Branches';
    return state.branches.find((b) => b.id === selectedBranchId)?.name ?? 'Branch';
  }, [state, selectedBranchId]);

  const handleSimControl = async (payload: {
    action: 'START' | 'PAUSE' | 'RESUME' | 'STOP' | 'STEP' | 'RESET' | 'UPDATE_CONFIG';
    speed?: 1 | 2 | 5 | 10;
    config?: Partial<SimulationConfig>;
  }) => {
    const res = await axios.post<{ state: AppState }>('/api/simulation/control', payload);
    setState(res.data.state);
    if (payload.action === 'RESET') {
      showToast('Simulation reset to initial 7-day demonstration dataset.');
    } else if (payload.action === 'STEP') {
      showToast('Simulated +3 minutes of multi-branch activity.');
    }
  };

  const handleSweetCheckout = async (payload: {
    branchId: string;
    customerName: string;
    customerPhone: string;
    lines: {
      sweetId: string;
      billingMode: 'PIECE' | 'WEIGHT';
      pieces?: number;
      weightInput?: number;
      unit?: 'KG' | 'GRAMS';
    }[];
    discountPercent: number;
    paymentMethod: PaymentMethod;
  }): Promise<Invoice | null> => {
    try {
      const res = await axios.post<{ invoice: Invoice; state: AppState }>(
        '/api/billing/sweet',
        payload
      );
      setState(res.data.state);
      showToast(`Invoice ${res.data.invoice.invoiceNumber} generated`);
      return res.data.invoice;
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.error : 'Billing failed';
      showToast(msg || 'Billing failed');
      return null;
    }
  };

  const handlePosOrder = async (payload: {
    branchId: string;
    tableId?: string;
    customerName: string;
    items: { menuItemId: string; quantity: number }[];
    paymentMethod: PaymentMethod;
  }) => {
    const res = await axios.post<{ state: AppState }>('/api/pos/order', payload);
    setState(res.data.state);
    showToast('Order transmitted to Kitchen KDS');
  };

  const handleArriveCustomer = async (payload: {
    branchId: string;
    customerName: string;
    groupSize: number;
    autoSeat: boolean;
  }) => {
    const res = await axios.post<{ queued: boolean; state: AppState }>('/api/tables/arrive', payload);
    setState(res.data.state);
    showToast(
      res.data.queued
        ? 'Party added to FIFO waiting queue'
        : 'Party seated at best-fit table'
    );
  };

  const handleTableAction = async (payload: {
    action: 'FINISH_DINING' | 'MARK_CLEAN' | 'RESERVE' | 'RELEASE_RESERVE' | 'SEAT_WAITER' | 'TRANSFER';
    tableId: string;
    waiterId?: string;
    targetTableId?: string;
    guestName?: string;
  }) => {
    const res = await axios.post<{ state: AppState }>('/api/tables/action', payload);
    setState(res.data.state);
    showToast('Table status updated');
  };

  const handleAdvanceOrder = async (
    orderId: string,
    targetStage?: KitchenStage,
    staffId?: string
  ) => {
    const res = await axios.post<{ state: AppState }>('/api/kitchen/advance', {
      orderId,
      targetStage,
      staffId,
    });
    setState(res.data.state);
  };

  const handleRestock = async (inventoryId: string, addQuantity: number) => {
    const res = await axios.post<{ state: AppState }>('/api/inventory/restock', {
      inventoryId,
      addQuantity,
    });
    setState(res.data.state);
    showToast(`Restocked +${addQuantity} units`);
  };

  const handleAddExpense = async (payload: {
    branchId: string;
    category: 'Rent' | 'Salaries' | 'Electricity' | 'Maintenance' | 'Ingredients' | 'Other';
    description: string;
    amount: number;
  }) => {
    const res = await axios.post<{ state: AppState }>('/api/expenses', payload);
    setState(res.data.state);
    showToast('Actual branch expense recorded');
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#FAF8F5] text-sm text-[#5C4738]">
        Loading A2B Smart Restaurant &amp; Sweets Simulation Model...
      </div>
    );
  }

  if (error || !state) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-[#FAF8F5] p-6 text-center">
        <div className="text-sm font-semibold text-[#DC2626]">{error || 'Failed to load state'}</div>
        <button
          type="button"
          onClick={fetchState}
          className="rounded-md bg-[#D95D14] px-4 py-2 text-xs font-medium text-white"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#FAF8F5] text-[#24160E]">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        role={role}
        onChangeRole={handleRoleChange}
        branches={state.branches}
        selectedBranchId={selectedBranchId}
        onChangeBranch={setSelectedBranchId}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeNav={activeNav}
          branchLabel={branchLabel}
          simulation={state.simulation}
          onToggleMobileMenu={() => setMobileOpen(true)}
          onSimAction={(action) => handleSimControl({ action })}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {activeNav === 'dashboard' && (
            <OverviewModelView
              state={state}
              selectedBranchId={selectedBranchId}
              onNavigate={setActiveNav}
              onStepSimulation={() => handleSimControl({ action: 'STEP' })}
            />
          )}

          {activeNav === 'sweet-billing' && (
            <SweetBillingView
              state={state}
              activeBranchId={activeBranchId}
              onCheckout={handleSweetCheckout}
            />
          )}

          {activeNav === 'restaurant-pos' && (
            <RestaurantPosView
              state={state}
              activeBranchId={activeBranchId}
              onPlaceOrder={handlePosOrder}
            />
          )}

          {activeNav === 'table-management' && (
            <TableManagementView
              state={state}
              activeBranchId={activeBranchId}
              onArriveCustomer={handleArriveCustomer}
              onTableAction={handleTableAction}
            />
          )}

          {activeNav === 'kitchen-ops' && (
            <KitchenOperationsView
              state={state}
              activeBranchId={activeBranchId}
              onAdvanceOrder={handleAdvanceOrder}
            />
          )}

          {(activeNav === 'branches' ||
            activeNav === 'inventory' ||
            activeNav === 'sales-analytics' ||
            activeNav === 'profit-loss' ||
            activeNav === 'peak-hours') && (
            <BranchFinanceView
              section={activeNav}
              state={state}
              selectedBranchId={selectedBranchId}
              activeBranchId={activeBranchId}
              onRestock={handleRestock}
              onAddExpense={handleAddExpense}
            />
          )}

          {(activeNav === 'simulation' || activeNav === 'settings') && (
            <SimulationAndGuideView
              section={activeNav}
              state={state}
              onSimControl={handleSimControl}
            />
          )}
        </main>
      </div>

      {toast && (
        <div className="no-print fixed bottom-4 right-4 z-50 rounded-md border border-[#E7E2DC] bg-[#24160E] px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
