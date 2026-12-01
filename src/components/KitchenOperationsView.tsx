import React, { useMemo, useState } from 'react';
import { AppState, KitchenStage } from '../types/a2b';
import { calculateKitchenDurations, formatSimTime } from '../utils/calculations';

interface KitchenOperationsViewProps {
  state: AppState;
  activeBranchId: string;
  onAdvanceOrder: (orderId: string, targetStage?: KitchenStage, staffId?: string) => Promise<void>;
}

const STAGES: { key: KitchenStage; label: string; nextAction?: string }[] = [
  { key: 'ORDER_PLACED', label: 'Order Placed', nextAction: 'Accept Order' },
  { key: 'ACCEPTED', label: 'Accepted', nextAction: 'Start Prep' },
  { key: 'PREPARING', label: 'Preparing', nextAction: 'Ready for Plating' },
  { key: 'READY_FOR_PLATING', label: 'Ready for Plating', nextAction: 'Mark Plated' },
  { key: 'PLATED', label: 'Plated', nextAction: 'Serve Order' },
  { key: 'SERVED', label: 'Served', nextAction: 'Complete' },
  { key: 'COMPLETED', label: 'Completed' },
];

export const KitchenOperationsView: React.FC<KitchenOperationsViewProps> = ({
  state,
  activeBranchId,
  onAdvanceOrder,
}) => {
  const [stageFilter, setStageFilter] = useState<'ACTIVE' | 'ALL'>('ACTIVE');

  const branchOrders = useMemo(
    () =>
      state.kitchenOrders.filter(
        (o) =>
          o.branchId === activeBranchId &&
          o.dayOffset === 0 &&
          (stageFilter === 'ALL' || o.stage !== 'COMPLETED')
      ),
    [state.kitchenOrders, activeBranchId, stageFilter]
  );

  const branchStaff = useMemo(
    () => state.kitchenStaff.filter((s) => s.branchId === activeBranchId),
    [state.kitchenStaff, activeBranchId]
  );

  const metrics = useMemo(() => {
    const todayOrders = state.kitchenOrders.filter(
      (o) => o.branchId === activeBranchId && o.dayOffset === 0
    );
    const pending = todayOrders.filter((o) => o.stage === 'ORDER_PLACED' || o.stage === 'ACCEPTED').length;
    const preparing = todayOrders.filter((o) => o.stage === 'PREPARING').length;
    const awaitingPlating = todayOrders.filter((o) => o.stage === 'READY_FOR_PLATING').length;
    const ready = todayOrders.filter((o) => o.stage === 'PLATED').length;
    const completed = todayOrders.filter((o) => o.stage === 'COMPLETED' || o.stage === 'SERVED').length;

    const durations = todayOrders.map((o) => calculateKitchenDurations(o, state.simulation.simMinute));
    const delayed = durations.filter((d) => d.isDelayed).length;
    const preps = durations.map((d) => d.prepTime).filter((x): x is number => x !== null);
    const plates = durations.map((d) => d.platingTime).filter((x): x is number => x !== null);
    const serves = durations.map((d) => d.servingTime).filter((x): x is number => x !== null);
    const fulfils = todayOrders
      .filter((o) => o.servedAtSimMinute !== undefined)
      .map((o) => (o.servedAtSimMinute ?? o.placedAtSimMinute) - o.placedAtSimMinute);

    const avg = (arr: number[]) =>
      arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : 0;

    return {
      pending,
      preparing,
      awaitingPlating,
      ready,
      completed,
      delayed,
      avgPrep: avg(preps),
      avgPlate: avg(plates),
      avgServe: avg(serves),
      avgFulfil: avg(fulfils),
      ordersPerHour: Math.max(1, Math.round(completed / Math.max(1, state.simulation.simMinute / 60))),
    };
  }, [state.kitchenOrders, activeBranchId, state.simulation.simMinute]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Pending / Preparing</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#24160E]">
            {metrics.pending} / {metrics.preparing}
          </div>
        </div>
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Plating / Ready</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#D95D14]">
            {metrics.awaitingPlating} / {metrics.ready}
          </div>
        </div>
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Completed / Delayed</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#24160E]">
            <span className="text-[#15803D]">{metrics.completed}</span> /{' '}
            <span className={metrics.delayed > 0 ? 'text-[#DC2626]' : 'text-[#7A6658]'}>
              {metrics.delayed}
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Avg Prep / Plating</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#24160E]">
            {metrics.avgPrep}m / {metrics.avgPlate}m
          </div>
        </div>
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Avg Serve / Fulfil</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#24160E]">
            {metrics.avgServe}m / {metrics.avgFulfil}m
          </div>
        </div>
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Throughput</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#15803D]">
            {metrics.ordersPerHour} / hr
          </div>
        </div>
      </section>

      {/* Kitchen Display System (KDS) */}
      <section className="rounded-lg border border-[#E7E2DC] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E2DC] pb-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#24160E]">
              Kitchen Order Display System (7-Stage Lifecycle)
            </h2>
            <p className="text-xs text-[#7A6658]">
              ORDER PLACED → ACCEPTED → PREPARING → READY FOR PLATING → PLATED → SERVED → COMPLETED
            </p>
          </div>
          <div className="flex gap-1 rounded-md bg-[#FAF8F5] p-1 border border-[#E7E2DC]">
            <button
              type="button"
              onClick={() => setStageFilter('ACTIVE')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                stageFilter === 'ACTIVE' ? 'bg-[#3B2314] text-white' : 'text-[#5C4738]'
              }`}
            >
              Active Tickets
            </button>
            <button
              type="button"
              onClick={() => setStageFilter('ALL')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                stageFilter === 'ALL' ? 'bg-[#3B2314] text-white' : 'text-[#5C4738]'
              }`}
            >
              Include Completed
            </button>
          </div>
        </div>

        {branchOrders.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#7A6658]">
            No active kitchen orders. Place an order in Restaurant POS or step the simulation.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {branchOrders.slice(0, 12).map((order) => {
              const dur = calculateKitchenDurations(order, state.simulation.simMinute);
              const stageInfo = STAGES.find((s) => s.key === order.stage);
              return (
                <div
                  key={order.id}
                  className={`rounded-md border p-3.5 ${
                    dur.isDelayed
                      ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                      : 'border-[#E7E2DC] bg-[#FAF8F5]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-tabular text-xs font-bold text-[#24160E]">
                        {order.orderNumber} · {order.tableNumber}
                      </div>
                      <div className="text-[11px] text-[#7A6658]">
                        {order.customerName} · Placed {formatSimTime(order.placedAtSimMinute)}
                      </div>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                        dur.isDelayed
                          ? 'bg-[#DC2626] text-white'
                          : order.stage === 'COMPLETED' || order.stage === 'SERVED'
                          ? 'bg-[#F0FDF4] text-[#15803D]'
                          : 'bg-[#FDF1E8] text-[#B84708]'
                      }`}
                    >
                      {dur.isDelayed ? 'Delayed · ' : ''}
                      {stageInfo?.label}
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1 border-t border-[#E7E2DC] pt-2 text-xs">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span className="text-[#24160E]">
                          {it.quantity}× {it.name}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#7A6658]">
                          Target {it.prepTargetMinutes}m
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-2.5 grid grid-cols-4 gap-1 border-t border-[#E7E2DC] pt-2 font-mono-tabular text-[11px] text-[#6B5749]">
                    <div>Prep: {dur.prepTime ?? '-'}m</div>
                    <div>Plate: {dur.platingTime ?? '-'}m</div>
                    <div>Serve: {dur.servingTime ?? '-'}m</div>
                    <div>Total: {dur.totalFulfilmentTime}m</div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <select
                      value={order.assignedStaffId || ''}
                      onChange={(e) => onAdvanceOrder(order.id, order.stage, e.target.value)}
                      className="rounded border border-[#E7E2DC] bg-white px-2 py-1 text-[11px] text-[#24160E]"
                    >
                      <option value="">Assign Chef...</option>
                      {branchStaff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.station})
                        </option>
                      ))}
                    </select>

                    {stageInfo?.nextAction && (
                      <button
                        type="button"
                        onClick={() => onAdvanceOrder(order.id)}
                        className="rounded bg-[#D95D14] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#B84708] whitespace-nowrap"
                      >
                        {stageInfo.nextAction}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Staff Workload & Item Prep Targets */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <h3 className="mb-3 font-display text-sm font-semibold text-[#24160E]">
            Kitchen Staff Allocation &amp; Productivity
          </h3>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E2DC] text-[#7A6658]">
                <th className="py-2 font-medium">Staff Member</th>
                <th className="py-2 font-medium">Station</th>
                <th className="py-2 font-medium text-right">Active</th>
                <th className="py-2 font-medium text-right">Completed Today</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE4]">
              {branchStaff.map((st) => (
                <tr key={st.id}>
                  <td className="py-2 font-medium text-[#24160E]">{st.name}</td>
                  <td className="py-2 text-[#6B5749]">{st.station}</td>
                  <td className="py-2 text-right font-mono-tabular">{st.activeOrders}</td>
                  <td className="py-2 text-right font-mono-tabular font-semibold text-[#15803D]">
                    {st.completedToday}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
          <h3 className="mb-3 font-display text-sm font-semibold text-[#24160E]">
            Configured Preparation Time Targets (SLA)
          </h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {state.menuItems.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded border border-[#E7E2DC] bg-[#FAF8F5] px-3 py-2"
              >
                <span className="truncate text-[#24160E]">{item.name}</span>
                <span className="font-mono-tabular font-semibold text-[#B84708] shrink-0 ml-2">
                  {item.prepTargetMinutes} min
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
