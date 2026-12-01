import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChefHat,
  IndianRupee,
  Package,
  Scale,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppState, NavSection } from '../types/a2b';
import {
  calculateKitchenDurations,
  computeBranchFinancials,
  computeHourlyAnalytics,
  estimateWaitMinutes,
  formatINR,
  roundMoney,
} from '../utils/calculations';

interface OverviewModelViewProps {
  state: AppState;
  selectedBranchId: string | 'ALL';
  onNavigate: (nav: NavSection) => void;
  onStepSimulation: () => void;
}

export const OverviewModelView: React.FC<OverviewModelViewProps> = ({
  state,
  selectedBranchId,
  onNavigate,
  onStepSimulation,
}) => {
  const [selectedStageIdx, setSelectedStageIdx] = useState(0);

  const visibleBranches = useMemo(
    () =>
      selectedBranchId === 'ALL'
        ? state.branches
        : state.branches.filter((b) => b.id === selectedBranchId),
    [state.branches, selectedBranchId]
  );

  const branchSummaries = useMemo(
    () =>
      visibleBranches.map((b) =>
        computeBranchFinancials(b, state.invoices, state.kitchenOrders, state.expenses, 'today')
      ),
    [visibleBranches, state.invoices, state.kitchenOrders, state.expenses]
  );

  const kpis = useMemo(() => {
    const revenue = roundMoney(branchSummaries.reduce((a, b) => a + b.revenue, 0));
    const grossProfit = roundMoney(branchSummaries.reduce((a, b) => a + b.grossProfit, 0));
    const netProfit = roundMoney(branchSummaries.reduce((a, b) => a + b.netProfit, 0));
    const orders = branchSummaries.reduce((a, b) => a + b.ordersCount, 0);
    const footfall = branchSummaries.reduce((a, b) => a + b.customerFootfall, 0);
    const avgOrderValue = orders > 0 ? roundMoney(revenue / orders) : 0;

    const scopedTables =
      selectedBranchId === 'ALL'
        ? state.tables
        : state.tables.filter((t) => t.branchId === selectedBranchId);
    const scopedQueue = state.waitingQueue.filter(
      (w) =>
        w.status === 'WAITING' &&
        (selectedBranchId === 'ALL' || w.branchId === selectedBranchId)
    );
    const avgWait =
      scopedQueue.length > 0
        ? Math.round(
            scopedQueue.reduce(
              (acc, w) =>
                acc +
                estimateWaitMinutes(
                  state.tables,
                  state.waitingQueue,
                  w.branchId,
                  w.groupSize,
                  state.simulation.simMinute,
                  state.simulation.avgDiningMinutes,
                  state.simulation.cleaningMinutes
                ),
              0
            ) / scopedQueue.length
          )
        : 0;

    const scopedOrders = state.kitchenOrders.filter(
      (o) =>
        o.dayOffset === 0 &&
        (selectedBranchId === 'ALL' || o.branchId === selectedBranchId)
    );
    const preppedOrders = scopedOrders.filter(
      (o) => o.prepStartedAtSimMinute !== undefined && o.prepCompletedAtSimMinute !== undefined
    );
    const avgPrepTime =
      preppedOrders.length > 0
        ? roundMoney(
            preppedOrders.reduce(
              (acc, o) =>
                acc + (calculateKitchenDurations(o, state.simulation.simMinute).prepTime ?? 0),
              0
            ) / preppedOrders.length
          )
        : 0;

    const occupiedCount = scopedTables.filter((t) => t.status === 'OCCUPIED').length;
    const activeKitchenCount = scopedOrders.filter(
      (o) => o.stage !== 'COMPLETED' && o.stage !== 'SERVED'
    ).length;
    const lowStockCount = state.inventory.filter(
      (i) =>
        (selectedBranchId === 'ALL' || i.branchId === selectedBranchId) &&
        i.currentStock <= i.reorderLevel
    ).length;

    return {
      revenue,
      grossProfit,
      netProfit,
      orders,
      footfall,
      avgOrderValue,
      avgWait,
      avgPrepTime,
      waitingCount: scopedQueue.length,
      occupiedCount,
      totalTables: scopedTables.length,
      activeKitchenCount,
      lowStockCount,
    };
  }, [branchSummaries, selectedBranchId, state]);

  const hourlyData = useMemo(
    () =>
      computeHourlyAnalytics(
        state.invoices.filter((i) => i.dayOffset === 0),
        selectedBranchId
      ),
    [state.invoices, selectedBranchId]
  );

  const dailyTrendData = useMemo(() => {
    const days = [-6, -5, -4, -3, -2, -1, 0];
    return days.map((d) => {
      const dayInvoices = state.invoices.filter(
        (i) =>
          i.dayOffset === d &&
          (selectedBranchId === 'ALL' || i.branchId === selectedBranchId)
      );
      const dayExpenses = state.expenses.filter(
        (e) =>
          e.dayOffset === d &&
          (selectedBranchId === 'ALL' || e.branchId === selectedBranchId)
      );
      const rev = roundMoney(dayInvoices.reduce((a, i) => a + i.totalAmount, 0));
      const cogs = roundMoney(dayInvoices.reduce((a, i) => a + i.totalCost, 0));
      const opex = roundMoney(dayExpenses.reduce((a, e) => a + e.amount, 0));
      return {
        day: d === 0 ? 'Today' : `Day ${d}`,
        Revenue: rev,
        GrossProfit: roundMoney(rev - cogs),
        NetProfit: roundMoney(rev - cogs - opex),
      };
    });
  }, [state.invoices, state.expenses, selectedBranchId]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; revenue: number; count: number }>();
    state.invoices
      .filter(
        (inv) =>
          inv.dayOffset === 0 &&
          (selectedBranchId === 'ALL' || inv.branchId === selectedBranchId)
      )
      .forEach((inv) => {
        inv.items.forEach((it) => {
          const prev = map.get(it.name) ?? { name: it.name, revenue: 0, count: 0 };
          prev.revenue = roundMoney(prev.revenue + it.amount);
          prev.count += 1;
          map.set(it.name, prev);
        });
      });
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [state.invoices, selectedBranchId]);

  const modelStages: {
    title: string;
    metric: string;
    formula: string;
    explanation: string;
    targetNav: NavSection;
    ctaLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      title: '1. Arrival & Best-Fit Seating',
      metric: `${kpis.occupiedCount}/${kpis.totalTables} tables · ${kpis.waitingCount} waiting`,
      formula: 'Best-Fit = min(Table.capacity >= groupSize) in FIFO order',
      explanation:
        'Incoming dining parties enter a FIFO queue. The allocation engine selects the smallest available table that fits the party so large 6-seat or 8-seat tables are never wasted on pairs. Finished tables automatically enter a cleaning countdown before returning to Available.',
      targetNav: 'table-management',
      ctaLabel: 'Open Table Floor Plan',
      icon: Users,
    },
    {
      title: '2. Sweet & Restaurant Billing',
      metric: `${kpis.orders} invoices · Avg ${formatINR(kpis.avgOrderValue)}`,
      formula: 'Piece Mode: (Pieces × g/pc ÷ 1000) × Rate/kg · Weight Mode: KG × Rate/kg',
      explanation:
        'Supports mixed carts combining piece-count sweets (e.g., 4 Mysore Pak × 25g = 100g) and kilogram-weighed boxes (e.g., 0.750 kg Laddu), plus Restaurant POS dining tickets. Every checkout uses decimal-safe rounding, assigns a unique branch invoice ID, and logs payment mode.',
      targetNav: 'sweet-billing',
      ctaLabel: 'Open Sweet Billing Counter',
      icon: Scale,
    },
    {
      title: '3. 7-Stage Kitchen KDS',
      metric: `${kpis.activeKitchenCount} active · ${kpis.avgPrepTime}m avg prep`,
      formula: 'Fulfilment = Served Time − Order Placed Time',
      explanation:
        'Every POS ticket flows through 7 tracked timestamps: Order Placed → Accepted → Preparing → Ready for Plating → Plated → Served → Completed. Each food item compares actual duration against its target (Dosa 8m, Idli 4m, Meals 12m) to surface delays.',
      targetNav: 'kitchen-ops',
      ctaLabel: 'Open Kitchen KDS',
      icon: ChefHat,
    },
    {
      title: '4. Multi-Branch Stock Sync',
      metric: `${visibleBranches.length} branches · ${kpis.lowStockCount} low-stock alerts`,
      formula: 'Stock(t+1) = Stock(t) − Sold Weight/Ingredients',
      explanation:
        'Chennai (Anna Nagar, T. Nagar, Velachery) and Puducherry maintain isolated transactions, tables, kitchen queues, and ingredient ledgers. Billing a sweet box or seating a dine-in order deducts raw stock only from that branch.',
      targetNav: 'inventory',
      ctaLabel: 'Open Inventory & Branches',
      icon: Package,
    },
    {
      title: '5. Branch P&L & Peak Insights',
      metric: `Net ${formatINR(kpis.netProfit)}`,
      formula: 'Net Profit = (Revenue − COGS) − (Rent + Salaries + Utilities + Maint)',
      explanation:
        'Profit is never calculated from sales revenue alone. Each branch deducts exact ingredient Cost of Goods Sold (COGS) for Gross Profit, then deducts daily operating expenses for Net Profit, while grouping orders into 2-hour windows for staffing recommendations.',
      targetNav: 'profit-loss',
      ctaLabel: 'Open Profit & Loss',
      icon: IndianRupee,
    },
  ];

  const activeStage = modelStages[selectedStageIdx];
  const filteredActivities = state.activityFeed.filter(
    (a) => selectedBranchId === 'ALL' || a.branchId === selectedBranchId
  );

  return (
    <div className="space-y-6">
      {/* Interactive Working Model Flow Explainer */}
      <section className="rounded-lg border border-[#E7E2DC] bg-white p-5">
        <div className="flex flex-col gap-3 border-b border-[#E7E2DC] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#24160E]">
              Interactive Business Model Walkthrough
            </h2>
            <p className="mt-0.5 text-xs text-[#6B5749]">
              Click any operational stage to inspect its live data, business formula, and jump directly into the working module.
            </p>
          </div>
          <button
            type="button"
            onClick={onStepSimulation}
            className="inline-flex items-center gap-1.5 self-start rounded-md bg-[#3B2314] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#24160E] transition-colors whitespace-nowrap shrink-0"
          >
            Simulate Next Cycle (+3 min)
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-5">
          {modelStages.map((stage, idx) => {
            const Icon = stage.icon;
            const selected = idx === selectedStageIdx;
            return (
              <button
                key={stage.title}
                type="button"
                onClick={() => setSelectedStageIdx(idx)}
                className={`flex flex-col justify-between rounded-md border p-3 text-left transition-colors ${
                  selected
                    ? 'border-[#D95D14] bg-[#FDF6F1]'
                    : 'border-[#E7E2DC] bg-[#FAF8F5] hover:border-[#C9BDB2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className={`h-4 w-4 ${selected ? 'text-[#D95D14]' : 'text-[#6B5749]'}`} />
                  <span className="font-mono-tabular text-[11px] text-[#7A6658]">
                    Step {idx + 1}/5
                  </span>
                </div>
                <div className="mt-2.5 text-xs font-semibold text-[#24160E]">
                  {stage.title.replace(/^\d+\.\s*/, '')}
                </div>
                <div className="mt-1 font-mono-tabular text-[11px] text-[#6B5749] truncate">
                  {stage.metric}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col justify-between gap-4 rounded-md border border-[#E7E2DC] bg-[#FAF8F5] p-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5 max-w-3xl">
            <div className="text-xs font-semibold text-[#24160E]">{activeStage.title}</div>
            <div className="font-mono-tabular text-xs text-[#B84708]">{activeStage.formula}</div>
            <p className="text-xs leading-relaxed text-[#5C4738]">{activeStage.explanation}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(activeStage.targetNav)}
            className="inline-flex items-center gap-1.5 self-start rounded-md bg-[#D95D14] px-4 py-2 text-xs font-medium text-white hover:bg-[#B84708] transition-colors whitespace-nowrap shrink-0 lg:self-center"
          >
            {activeStage.ctaLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* 8 Live KPI Cards (all derived dynamically) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="text-xs text-[#7A6658]">Today&apos;s Revenue</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#24160E]">
            {formatINR(kpis.revenue)}
          </div>
          <div className="mt-1 text-[11px] text-[#6B5749]">Completed sales incl. GST</div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="text-xs text-[#7A6658]">Today&apos;s Orders</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#24160E]">
            {kpis.orders}
          </div>
          <div className="mt-1 text-[11px] text-[#6B5749]">Sweet + Restaurant bills</div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="text-xs text-[#7A6658]">Customer Footfall</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#24160E]">
            {kpis.footfall}
          </div>
          <div className="mt-1 text-[11px] text-[#6B5749]">Estimated guests served</div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="text-xs text-[#7A6658]">Average Order Value</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#24160E]">
            {formatINR(kpis.avgOrderValue)}
          </div>
          <div className="mt-1 text-[11px] text-[#6B5749]">Revenue ÷ total bills</div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="text-xs text-[#7A6658]">Gross Profit</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#15803D]">
            {formatINR(kpis.grossProfit)}
          </div>
          <div className="mt-1 text-[11px] text-[#6B5749]">Revenue − COGS</div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="text-xs text-[#7A6658]">Net Profit</div>
          <div
            className={`mt-1 font-mono-tabular text-xl font-bold ${
              kpis.netProfit >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
            }`}
          >
            {formatINR(kpis.netProfit)}
          </div>
          <div className="mt-1 text-[11px] text-[#6B5749]">Gross Profit − OpEx</div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="text-xs text-[#7A6658]">Avg Waiting Time</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#24160E]">
            {kpis.avgWait} min
          </div>
          <div className="mt-1 text-[11px] text-[#6B5749]">
            {kpis.waitingCount} parties in FIFO queue
          </div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="text-xs text-[#7A6658]">Kitchen Avg Prep</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#24160E]">
            {kpis.avgPrepTime} min
          </div>
          <div className="mt-1 text-[11px] text-[#6B5749]">
            {kpis.activeKitchenCount} active KDS tickets
          </div>
        </div>
      </section>

      {/* Charts Grid */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-[#24160E]">
              Hourly Sales Distribution (Today)
            </h3>
            <span className="text-[11px] text-[#7A6658]">Simulated + Actual INR</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE4" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B5749' }} />
                <YAxis tick={{ fontSize: 11, fill: '#6B5749' }} />
                <Tooltip />
                <Bar dataKey="revenue" name="Revenue (₹)" fill="#D95D14" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-[#24160E]">
              7-Day Revenue &amp; Profit Trend
            </h3>
            <span className="text-[11px] text-[#7A6658]">Gross vs Net Profit</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE4" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#6B5749' }} />
                <YAxis tick={{ fontSize: 11, fill: '#6B5749' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="Revenue" stroke="#3B2314" strokeWidth={2} />
                <Line type="monotone" dataKey="GrossProfit" name="Gross Profit" stroke="#D95D14" strokeWidth={2} />
                <Line type="monotone" dataKey="NetProfit" name="Net Profit" stroke="#15803D" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-[#24160E]">
              Branch Revenue &amp; Net Profit Comparison
            </h3>
            <span className="text-[11px] text-[#7A6658]">Today</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branchSummaries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE4" />
                <XAxis dataKey="branchName" tick={{ fontSize: 10, fill: '#6B5749' }} />
                <YAxis tick={{ fontSize: 11, fill: '#6B5749' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="revenue" name="Revenue" fill="#3B2314" radius={[4, 4, 0, 0]} />
                <Bar dataKey="netProfit" name="Net Profit" fill="#15803D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-[#24160E]">
              Top Selling Sweets &amp; Dishes (Today)
            </h3>
            <span className="text-[11px] text-[#7A6658]">Ranked by Revenue</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProducts} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE4" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#6B5749' }} />
                <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 11, fill: '#24160E' }} />
                <Tooltip />
                <Bar dataKey="revenue" name="Sales (₹)" fill="#15803D" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Live Operational Activity Feed */}
      <section className="rounded-lg border border-[#E7E2DC] bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-[#24160E]">
            Live Operational Activity Feed
          </h3>
          <span className="text-xs text-[#7A6658]">
            Actual transactions vs Simulated events clearly labeled
          </span>
        </div>
        {filteredActivities.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#7A6658]">
            No activity recorded yet for this branch. Place an order or step the simulation.
          </p>
        ) : (
          <div className="divide-y divide-[#EFEAE4]">
            {filteredActivities.slice(0, 8).map((ev) => {
              const branch = state.branches.find((b) => b.id === ev.branchId);
              return (
                <div
                  key={ev.id}
                  className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-tabular text-[11px] text-[#7A6658] shrink-0">
                      {ev.timeLabel}
                    </span>
                    <span aria-hidden="true" className="text-[#C9BDB2]">·</span>
                    <span className="font-medium text-[#3B2314] shrink-0">
                      {branch?.code ?? 'ALL'}
                    </span>
                    <span aria-hidden="true" className="text-[#C9BDB2]">·</span>
                    <span className="truncate text-[#24160E]">{ev.message}</span>
                  </div>
                  <span
                    className={`text-[11px] font-medium shrink-0 ${
                      ev.isSimulated ? 'text-[#7A6658]' : 'text-[#15803D]'
                    }`}
                  >
                    {ev.isSimulated ? 'Simulated' : 'Actual POS'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
