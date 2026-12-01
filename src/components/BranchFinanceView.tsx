import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppState, NavSection } from '../types/a2b';
import {
  computeBranchFinancials,
  computeHourlyAnalytics,
  formatINR,
  roundMoney,
} from '../utils/calculations';

interface BranchFinanceViewProps {
  section: Extract<
    NavSection,
    'branches' | 'inventory' | 'sales-analytics' | 'profit-loss' | 'peak-hours'
  >;
  state: AppState;
  selectedBranchId: string | 'ALL';
  activeBranchId: string;
  onRestock: (inventoryId: string, addQuantity: number) => Promise<void>;
  onAddExpense: (payload: {
    branchId: string;
    category: 'Rent' | 'Salaries' | 'Electricity' | 'Maintenance' | 'Ingredients' | 'Other';
    description: string;
    amount: number;
  }) => Promise<void>;
}

export const BranchFinanceView: React.FC<BranchFinanceViewProps> = ({
  section,
  state,
  selectedBranchId,
  activeBranchId,
  onRestock,
  onAddExpense,
}) => {
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('today');
  const [restockQty, setRestockQty] = useState<Record<string, number>>({});
  const [expCategory, setExpCategory] = useState<'Rent' | 'Salaries' | 'Electricity' | 'Maintenance' | 'Ingredients' | 'Other'>('Ingredients');
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState('');

  const allBranchStats = useMemo(
    () =>
      state.branches.map((b) =>
        computeBranchFinancials(b, state.invoices, state.kitchenOrders, state.expenses, period)
      ),
    [state.branches, state.invoices, state.kitchenOrders, state.expenses, period]
  );

  const scopedBranchStats = useMemo(
    () =>
      selectedBranchId === 'ALL'
        ? allBranchStats
        : allBranchStats.filter((s) => s.branchId === selectedBranchId),
    [allBranchStats, selectedBranchId]
  );

  const branchHighlights = useMemo(() => {
    const byRev = [...allBranchStats].sort((a, b) => b.revenue - a.revenue);
    const byProfit = [...allBranchStats].sort((a, b) => b.netProfit - a.netProfit);
    const byTraffic = [...allBranchStats].sort((a, b) => b.customerFootfall - a.customerFootfall);
    const bySpeed = [...allBranchStats].sort((a, b) => a.avgServiceTime - b.avgServiceTime);
    const byExp = [...allBranchStats].sort((a, b) => b.operatingExpenses - a.operatingExpenses);
    return {
      highestRevenue: byRev[0],
      highestProfit: byProfit[0],
      highestTraffic: byTraffic[0],
      fastestService: bySpeed[0],
      highestExpense: byExp[0],
    };
  }, [allBranchStats]);

  if (section === 'branches') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#24160E]">
              Multi-Branch Performance Comparison
            </h2>
            <p className="text-xs text-[#7A6658]">
              Each branch maintains isolated billing, tables, kitchen KDS, inventory, and expenses
            </p>
          </div>
          <div className="flex gap-1 rounded-md border border-[#E7E2DC] bg-white p-1">
            {(['today', 'week', 'month'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded px-3 py-1 text-xs font-medium capitalize ${
                  period === p ? 'bg-[#3B2314] text-white' : 'text-[#5C4738]'
                }`}
              >
                {p === 'today' ? 'Today' : p === 'week' ? '7 Days' : '30 Days'}
              </button>
            ))}
          </div>
        </div>

        {/* Standout Callouts */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
            <div className="text-[11px] text-[#7A6658]">Highest Revenue</div>
            <div className="mt-1 text-xs font-semibold text-[#24160E]">
              {branchHighlights.highestRevenue?.branchName}
            </div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#D95D14]">
              {formatINR(branchHighlights.highestRevenue?.revenue ?? 0)}
            </div>
          </div>
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
            <div className="text-[11px] text-[#7A6658]">Highest Net Profit</div>
            <div className="mt-1 text-xs font-semibold text-[#24160E]">
              {branchHighlights.highestProfit?.branchName}
            </div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#15803D]">
              {formatINR(branchHighlights.highestProfit?.netProfit ?? 0)}
            </div>
          </div>
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
            <div className="text-[11px] text-[#7A6658]">Highest Footfall</div>
            <div className="mt-1 text-xs font-semibold text-[#24160E]">
              {branchHighlights.highestTraffic?.branchName}
            </div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#24160E]">
              {branchHighlights.highestTraffic?.customerFootfall ?? 0} guests
            </div>
          </div>
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
            <div className="text-[11px] text-[#7A6658]">Lowest Service Time</div>
            <div className="mt-1 text-xs font-semibold text-[#24160E]">
              {branchHighlights.fastestService?.branchName}
            </div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#15803D]">
              {branchHighlights.fastestService?.avgServiceTime ?? 0} min
            </div>
          </div>
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
            <div className="text-[11px] text-[#7A6658]">Highest Expenses</div>
            <div className="mt-1 text-xs font-semibold text-[#24160E]">
              {branchHighlights.highestExpense?.branchName}
            </div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#DC2626]">
              {formatINR(branchHighlights.highestExpense?.operatingExpenses ?? 0)}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E2DC] text-[#7A6658]">
                <th className="py-2 pr-3 font-medium">Branch</th>
                <th className="py-2 pr-3 font-medium text-right">Sweet Sales</th>
                <th className="py-2 pr-3 font-medium text-right">Dining Sales</th>
                <th className="py-2 pr-3 font-medium text-right">Total Revenue</th>
                <th className="py-2 pr-3 font-medium text-right">Orders</th>
                <th className="py-2 pr-3 font-medium text-right">AOV</th>
                <th className="py-2 pr-3 font-medium text-right">COGS</th>
                <th className="py-2 pr-3 font-medium text-right">OpEx</th>
                <th className="py-2 pr-3 font-medium text-right">Gross Profit</th>
                <th className="py-2 font-medium text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE4]">
              {allBranchStats.map((b) => (
                <tr key={b.branchId} className="hover:bg-[#FAF8F5]">
                  <td className="py-2.5 pr-3 font-medium text-[#24160E] whitespace-nowrap">
                    {b.branchName}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular">
                    {formatINR(b.sweetRevenue)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular">
                    {formatINR(b.restaurantRevenue)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular font-semibold">
                    {formatINR(b.revenue)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular">{b.ordersCount}</td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular">
                    {formatINR(b.avgOrderValue)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular text-[#6B5749]">
                    {formatINR(b.cogs)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular text-[#6B5749]">
                    {formatINR(b.operatingExpenses)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular text-[#15803D]">
                    {formatINR(b.grossProfit)}
                  </td>
                  <td
                    className={`py-2.5 text-right font-mono-tabular font-semibold ${
                      b.netProfit >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                    }`}
                  >
                    {formatINR(b.netProfit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (section === 'inventory') {
    const items = state.inventory.filter(
      (i) => selectedBranchId === 'ALL' || i.branchId === selectedBranchId
    );
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#24160E]">
                Branch Ingredient &amp; Raw Material Inventory
              </h2>
              <p className="text-xs text-[#7A6658]">
                Automatically decrements on POS / Simulation activity; restock any low-stock ingredient below
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E2DC] text-[#7A6658]">
                  <th className="py-2 pr-3 font-medium">Branch</th>
                  <th className="py-2 pr-3 font-medium">Ingredient</th>
                  <th className="py-2 pr-3 font-medium text-right">Current Stock</th>
                  <th className="py-2 pr-3 font-medium text-right">Reorder Level</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Quick Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE4]">
                {items.map((item) => {
                  const branch = state.branches.find((b) => b.id === item.branchId);
                  const isLow = item.currentStock <= item.reorderLevel;
                  const qty = restockQty[item.id] ?? 10;
                  return (
                    <tr key={item.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-2 pr-3 font-medium text-[#4E392C]">
                        {branch?.code}
                      </td>
                      <td className="py-2 pr-3 font-medium text-[#24160E]">{item.name}</td>
                      <td className="py-2 pr-3 text-right font-mono-tabular font-semibold">
                        {item.currentStock.toFixed(1)} {item.unit}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono-tabular text-[#7A6658]">
                        {item.reorderLevel} {item.unit}
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className={`text-[11px] font-medium ${
                            isLow ? 'text-[#DC2626]' : 'text-[#15803D]'
                          }`}
                        >
                          {isLow ? 'Low Stock Alert' : 'Nominal'}
                        </span>
                      </td>
                      <td className="py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            value={qty}
                            onChange={(e) =>
                              setRestockQty((prev) => ({
                                ...prev,
                                [item.id]: Math.max(1, Number(e.target.value) || 1),
                              }))
                            }
                            className="w-16 rounded border border-[#E7E2DC] px-2 py-1 font-mono-tabular text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => onRestock(item.id, qty)}
                            className="rounded bg-[#3B2314] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#24160E]"
                          >
                            + Add
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'profit-loss') {
    const totals = scopedBranchStats.reduce(
      (acc, b) => ({
        revenue: roundMoney(acc.revenue + b.revenue),
        sweetRevenue: roundMoney(acc.sweetRevenue + b.sweetRevenue),
        restaurantRevenue: roundMoney(acc.restaurantRevenue + b.restaurantRevenue),
        cogs: roundMoney(acc.cogs + b.cogs),
        grossProfit: roundMoney(acc.grossProfit + b.grossProfit),
        actualExpenses: roundMoney(acc.actualExpenses + b.actualExpenses),
        simulatedExpenses: roundMoney(acc.simulatedExpenses + b.simulatedExpenses),
        operatingExpenses: roundMoney(acc.operatingExpenses + b.operatingExpenses),
        netProfit: roundMoney(acc.netProfit + b.netProfit),
      }),
      {
        revenue: 0,
        sweetRevenue: 0,
        restaurantRevenue: 0,
        cogs: 0,
        grossProfit: 0,
        actualExpenses: 0,
        simulatedExpenses: 0,
        operatingExpenses: 0,
        netProfit: 0,
      }
    );
    const margin = totals.revenue > 0 ? roundMoney((totals.netProfit / totals.revenue) * 100) : 0;

    const handleLogExpense = async (e: React.FormEvent) => {
      e.preventDefault();
      const amt = Number(expAmt);
      if (!expDesc.trim() || !Number.isFinite(amt) || amt <= 0) return;
      await onAddExpense({
        branchId: activeBranchId,
        category: expCategory,
        description: expDesc.trim(),
        amount: amt,
      });
      setExpDesc('');
      setExpAmt('');
    };

    const scopedExpenses = state.expenses
      .filter(
        (e) =>
          (selectedBranchId === 'ALL' || e.branchId === selectedBranchId) &&
          e.dayOffset >= (period === 'today' ? 0 : period === 'week' ? -6 : -29)
      )
      .slice(0, 14);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#24160E]">
              Profit &amp; Loss Income Statement
            </h2>
            <p className="text-xs text-[#7A6658]">
              Calculates Gross Profit (Revenue − COGS) and Net Profit (Gross Profit − Operating Expenses) separately
            </p>
          </div>
          <div className="flex gap-1 rounded-md border border-[#E7E2DC] bg-white p-1">
            {(['today', 'week', 'month'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded px-3 py-1 text-xs font-medium ${
                  period === p ? 'bg-[#3B2314] text-white' : 'text-[#5C4738]'
                }`}
              >
                {p === 'today' ? 'Daily P&L' : p === 'week' ? 'Weekly P&L' : 'Monthly P&L'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-5 lg:col-span-6 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#24160E]">
              Structured Income Statement
            </h3>
            <div className="divide-y divide-[#EFEAE4] text-xs">
              <div className="flex justify-between py-2">
                <span className="text-[#5C4738]">Sweet Counter Revenue</span>
                <span className="font-mono-tabular">{formatINR(totals.sweetRevenue)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#5C4738]">Restaurant Dining Revenue</span>
                <span className="font-mono-tabular">{formatINR(totals.restaurantRevenue)}</span>
              </div>
              <div className="flex justify-between py-2 font-semibold text-[#24160E]">
                <span>Total Completed Sales (Revenue)</span>
                <span className="font-mono-tabular">{formatINR(totals.revenue)}</span>
              </div>
              <div className="flex justify-between py-2 text-[#DC2626]">
                <span>Less: Cost of Goods Sold (COGS)</span>
                <span className="font-mono-tabular">-{formatINR(totals.cogs)}</span>
              </div>
              <div className="flex justify-between py-2.5 font-semibold text-[#15803D]">
                <span>Gross Profit (Revenue − COGS)</span>
                <span className="font-mono-tabular">{formatINR(totals.grossProfit)}</span>
              </div>
              <div className="flex justify-between py-2 text-[#6B5749]">
                <span>Less: Simulated Operating Expenses</span>
                <span className="font-mono-tabular">-{formatINR(totals.simulatedExpenses)}</span>
              </div>
              <div className="flex justify-between py-2 text-[#B84708]">
                <span>Less: Actual Logged Operating Expenses</span>
                <span className="font-mono-tabular">-{formatINR(totals.actualExpenses)}</span>
              </div>
              <div className="flex justify-between py-3 text-sm font-bold text-[#24160E]">
                <span>Net Profit (Margin {margin}%)</span>
                <span
                  className={`font-mono-tabular ${
                    totals.netProfit >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                  }`}
                >
                  {formatINR(totals.netProfit)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#E7E2DC] bg-white p-4 lg:col-span-6">
            <h3 className="mb-3 font-display text-sm font-semibold text-[#24160E]">
              Revenue vs Expenses by Branch
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={allBranchStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE4" />
                  <XAxis dataKey="branchName" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="revenue" name="Revenue" fill="#3B2314" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="cogs" name="COGS" fill="#D95D14" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="operatingExpenses" name="Operating Expenses" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Log Actual Expense + Actual vs Simulated Expense Ledger */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleLogExpense} className="rounded-lg border border-[#E7E2DC] bg-white p-4 space-y-3 lg:col-span-4">
            <h3 className="font-display text-sm font-semibold text-[#24160E]">
              Record Actual Branch Expense
            </h3>
            <div>
              <label className="block text-[11px] text-[#7A6658] mb-1">Category</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as typeof expCategory)}
                className="w-full rounded-md border border-[#E7E2DC] bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
              >
                <option value="Ingredients">Ingredients</option>
                <option value="Electricity">Electricity</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Salaries">Salaries</option>
                <option value="Rent">Rent</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#7A6658] mb-1">Description</label>
              <input
                type="text"
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="e.g. Emergency Generator Diesel"
                className="w-full rounded-md border border-[#E7E2DC] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#7A6658] mb-1">Amount (₹)</label>
              <input
                type="number"
                min={1}
                value={expAmt}
                onChange={(e) => setExpAmt(e.target.value)}
                placeholder="2500"
                className="w-full rounded-md border border-[#E7E2DC] px-2.5 py-1.5 font-mono-tabular text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-md bg-[#D95D14] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B84708]"
            >
              Add Actual Expense
            </button>
          </form>

          <div className="rounded-lg border border-[#E7E2DC] bg-white p-4 lg:col-span-8 overflow-x-auto">
            <h3 className="mb-3 font-display text-sm font-semibold text-[#24160E]">
              Expense Ledger (Actual vs Simulated)
            </h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E2DC] text-[#7A6658]">
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 pr-3 font-medium">Description</th>
                  <th className="py-2 pr-3 font-medium">Classification</th>
                  <th className="py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE4]">
                {scopedExpenses.map((ex) => (
                  <tr key={ex.id}>
                    <td className="py-2 pr-3 font-medium text-[#24160E]">{ex.category}</td>
                    <td className="py-2 pr-3 text-[#5C4738]">{ex.description}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={`text-[11px] font-medium ${
                          ex.isSimulated ? 'text-[#7A6658]' : 'text-[#15803D]'
                        }`}
                      >
                        {ex.isSimulated ? 'Simulated Baseline' : 'Actual Logged'}
                      </span>
                    </td>
                    <td className="py-2 text-right font-mono-tabular font-semibold">
                      {formatINR(ex.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'peak-hours') {
    const hourly = computeHourlyAnalytics(state.invoices, selectedBranchId);
    const byRev = [...hourly].sort((a, b) => b.revenue - a.revenue);
    const byFootfall = [...hourly].sort((a, b) => b.footfall - a.footfall);
    const peakHour = byRev[0];
    const peakTraffic = byFootfall[0];
    const lowestPeriod = byRev[byRev.length - 1];
    const avgHourlyRev = roundMoney(
      hourly.reduce((a, b) => a + b.revenue, 0) / Math.max(1, hourly.length)
    );

    const recommendations = [
      `Schedule additional dosa & tiffin cooks during ${peakHour?.label} (peak revenue ${formatINR(peakHour?.revenue ?? 0)}).`,
      `Pre-batch batter, sambar, and chutney 30 minutes ahead of ${peakTraffic?.label} (${peakTraffic?.footfall} guests).`,
      `Keep 4-seater dining tables prioritized for family groups during 12 PM–2 PM lunch surge.`,
      `Add dedicated sweet-counter packing staff during 6 PM–8 PM evening box purchases.`,
    ];

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
            <div className="text-[11px] text-[#7A6658]">Peak Sales Window</div>
            <div className="mt-1 font-mono-tabular text-base font-bold text-[#D95D14]">
              {peakHour?.label}
            </div>
            <div className="text-[11px] text-[#6B5749]">{formatINR(peakHour?.revenue ?? 0)}</div>
          </div>
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
            <div className="text-[11px] text-[#7A6658]">Peak Customer Footfall</div>
            <div className="mt-1 font-mono-tabular text-base font-bold text-[#24160E]">
              {peakTraffic?.label}
            </div>
            <div className="text-[11px] text-[#6B5749]">{peakTraffic?.footfall} guests</div>
          </div>
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
            <div className="text-[11px] text-[#7A6658]">Avg 2-Hour Revenue</div>
            <div className="mt-1 font-mono-tabular text-base font-bold text-[#15803D]">
              {formatINR(avgHourlyRev)}
            </div>
            <div className="text-[11px] text-[#6B5749]">Historical simulated mean</div>
          </div>
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
            <div className="text-[11px] text-[#7A6658]">Lowest Sales Period</div>
            <div className="mt-1 font-mono-tabular text-base font-bold text-[#24160E]">
              {lowestPeriod?.label}
            </div>
            <div className="text-[11px] text-[#6B5749]">Ideal for prep &amp; restocking</div>
          </div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <h3 className="mb-3 font-display text-sm font-semibold text-[#24160E]">
            Hourly Revenue &amp; Order Volume (6 AM–10 PM)
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE4" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="revenue" name="Revenue (₹)" fill="#D95D14" radius={[4, 4, 0, 0]} />
                <Bar dataKey="footfall" name="Footfall (Guests)" fill="#15803D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <h3 className="mb-2 font-display text-sm font-semibold text-[#24160E]">
            Statistical Operations Recommendations (Derived from Historical Transactions)
          </h3>
          <ul className="space-y-2 text-xs text-[#4E392C]">
            {recommendations.map((rec, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="font-mono-tabular font-semibold text-[#D95D14]">0{i + 1}.</span>
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  // Sales Analytics
  const productProfit = useMemo(() => {
    const map = new Map<string, { name: string; revenue: number; cost: number; orders: number }>();
    state.invoices
      .filter((i) => selectedBranchId === 'ALL' || i.branchId === selectedBranchId)
      .forEach((inv) => {
        inv.items.forEach((it) => {
          const prev = map.get(it.name) ?? { name: it.name, revenue: 0, cost: 0, orders: 0 };
          prev.revenue = roundMoney(prev.revenue + it.amount);
          prev.cost = roundMoney(prev.cost + it.costAmount);
          prev.orders += 1;
          map.set(it.name, prev);
        });
      });
    return Array.from(map.values())
      .map((p) => ({
        ...p,
        grossProfit: roundMoney(p.revenue - p.cost),
        margin: p.revenue > 0 ? roundMoney(((p.revenue - p.cost) / p.revenue) * 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 12);
  }, [state.invoices, selectedBranchId]);

  return (
    <div className="rounded-lg border border-[#E7E2DC] bg-white p-4 overflow-x-auto">
      <div className="mb-3">
        <h2 className="font-display text-sm font-semibold text-[#24160E]">
          Product-Wise Sales &amp; Gross Margin Ranking
        </h2>
        <p className="text-xs text-[#7A6658]">
          7-day aggregated product profitability across sweets and vegetarian dining dishes
        </p>
      </div>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-[#E7E2DC] text-[#7A6658]">
            <th className="py-2 pr-3 font-medium">Product</th>
            <th className="py-2 pr-3 font-medium text-right">Line Orders</th>
            <th className="py-2 pr-3 font-medium text-right">Revenue</th>
            <th className="py-2 pr-3 font-medium text-right">COGS</th>
            <th className="py-2 pr-3 font-medium text-right">Gross Profit</th>
            <th className="py-2 text-right font-medium">Margin %</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EFEAE4]">
          {productProfit.map((p) => (
            <tr key={p.name} className="hover:bg-[#FAF8F5]">
              <td className="py-2 pr-3 font-medium text-[#24160E]">{p.name}</td>
              <td className="py-2 pr-3 text-right font-mono-tabular">{p.orders}</td>
              <td className="py-2 pr-3 text-right font-mono-tabular font-semibold">
                {formatINR(p.revenue)}
              </td>
              <td className="py-2 pr-3 text-right font-mono-tabular text-[#6B5749]">
                {formatINR(p.cost)}
              </td>
              <td className="py-2 pr-3 text-right font-mono-tabular text-[#15803D]">
                {formatINR(p.grossProfit)}
              </td>
              <td className="py-2 text-right font-mono-tabular">{p.margin}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
