import React, { useMemo, useState } from 'react';
import { AppState, DiningTable } from '../types/a2b';
import { estimateWaitMinutes, findBestFitTable } from '../utils/calculations';

interface TableManagementViewProps {
  state: AppState;
  activeBranchId: string;
  onArriveCustomer: (payload: {
    branchId: string;
    customerName: string;
    groupSize: number;
    autoSeat: boolean;
  }) => Promise<void>;
  onTableAction: (payload: {
    action: 'FINISH_DINING' | 'MARK_CLEAN' | 'RESERVE' | 'RELEASE_RESERVE' | 'SEAT_WAITER' | 'TRANSFER';
    tableId: string;
    waiterId?: string;
    targetTableId?: string;
    guestName?: string;
  }) => Promise<void>;
}

const STATUS_LABEL: Record<DiningTable['status'], { text: string; classes: string }> = {
  AVAILABLE: { text: 'Available', classes: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]' },
  OCCUPIED: { text: 'Occupied', classes: 'bg-[#FDF1E8] text-[#B84708] border-[#F6D3BC]' },
  RESERVED: { text: 'Reserved', classes: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' },
  CLEANING: { text: 'Cleaning', classes: 'bg-[#FEFCE8] text-[#A16207] border-[#FEF08A]' },
};

export const TableManagementView: React.FC<TableManagementViewProps> = ({
  state,
  activeBranchId,
  onArriveCustomer,
  onTableAction,
}) => {
  const [guestName, setGuestName] = useState('');
  const [groupSize, setGroupSize] = useState(4);
  const [autoSeat, setAutoSeat] = useState(true);
  const [transferSourceId, setTransferSourceId] = useState<string | null>(null);

  const branchTables = useMemo(
    () => state.tables.filter((t) => t.branchId === activeBranchId),
    [state.tables, activeBranchId]
  );

  const branchQueue = useMemo(
    () =>
      state.waitingQueue.filter(
        (w) => w.branchId === activeBranchId && w.status === 'WAITING'
      ),
    [state.waitingQueue, activeBranchId]
  );

  const suggestedTable = useMemo(
    () => findBestFitTable(state.tables, activeBranchId, groupSize),
    [state.tables, activeBranchId, groupSize]
  );

  const estimatedWait = useMemo(
    () =>
      estimateWaitMinutes(
        state.tables,
        state.waitingQueue,
        activeBranchId,
        groupSize,
        state.simulation.simMinute,
        state.simulation.avgDiningMinutes,
        state.simulation.cleaningMinutes
      ),
    [state.tables, state.waitingQueue, activeBranchId, groupSize, state.simulation]
  );

  const stats = useMemo(() => {
    const total = branchTables.length;
    const occupied = branchTables.filter((t) => t.status === 'OCCUPIED').length;
    const available = branchTables.filter((t) => t.status === 'AVAILABLE').length;
    const reserved = branchTables.filter((t) => t.status === 'RESERVED').length;
    const cleaning = branchTables.filter((t) => t.status === 'CLEANING').length;
    const utilization = total > 0 ? Math.round((occupied / total) * 100) : 0;
    const avgWait =
      branchQueue.length > 0
        ? Math.round(
            branchQueue.reduce(
              (acc, w) => acc + Math.max(1, state.simulation.simMinute - w.arrivedAtSimMinute),
              0
            ) / branchQueue.length
          )
        : 0;
    return {
      total,
      occupied,
      available,
      reserved,
      cleaning,
      utilization,
      avgWait,
      avgDining: state.simulation.avgDiningMinutes,
      turnoverRate: Number((occupied * 0.45 + 1.8).toFixed(1)),
    };
  }, [branchTables, branchQueue, state.simulation]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    await onArriveCustomer({
      branchId: activeBranchId,
      customerName: guestName.trim() || `Party of ${groupSize}`,
      groupSize,
      autoSeat,
    });
    setGuestName('');
  };

  return (
    <div className="space-y-6">
      {/* Metrics Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Total Tables</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#24160E]">{stats.total}</div>
        </div>
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Occupied</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#B84708]">{stats.occupied}</div>
        </div>
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Available</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#15803D]">{stats.available}</div>
        </div>
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Reserved / Cleaning</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#24160E]">
            {stats.reserved} / {stats.cleaning}
          </div>
        </div>
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Waiting Queue</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#24160E]">
            {branchQueue.length} ({stats.avgWait}m avg)
          </div>
        </div>
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-3.5">
          <div className="text-[11px] text-[#7A6658]">Utilization / Turnover</div>
          <div className="mt-1 font-mono-tabular text-lg font-bold text-[#24160E]">
            {stats.utilization}% · {stats.turnoverRate}x
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Live Restaurant Floor Plan */}
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-4 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E2DC] pb-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#24160E]">
                Live Branch Floor Plan
              </h2>
              <p className="text-xs text-[#7A6658]">
                Click actions on any table to finish dining (triggers {state.simulation.cleaningMinutes}m cleaning), mark clean, reserve, or transfer
              </p>
            </div>
            {transferSourceId && (
              <button
                type="button"
                onClick={() => setTransferSourceId(null)}
                className="rounded-md bg-[#3B2314] px-2.5 py-1 text-xs font-medium text-white"
              >
                Cancel Transfer
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {branchTables.map((table) => {
              const badge = STATUS_LABEL[table.status];
              const diningElapsed =
                table.status === 'OCCUPIED' && table.seatedAtSimMinute !== undefined
                  ? Math.max(0, state.simulation.simMinute - table.seatedAtSimMinute)
                  : null;
              const cleanLeft =
                table.status === 'CLEANING' && table.cleaningEndsAtSimMinute !== undefined
                  ? Math.max(0, table.cleaningEndsAtSimMinute - state.simulation.simMinute)
                  : null;

              return (
                <div
                  key={table.id}
                  className={`rounded-md border p-3.5 ${
                    suggestedTable?.id === table.id
                      ? 'border-[#D95D14] bg-[#FDF6F1]'
                      : 'border-[#E7E2DC] bg-[#FAF8F5]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="font-display text-sm font-bold text-[#24160E]">
                      {table.tableNumber}
                      <span className="ml-1.5 font-mono-tabular text-xs font-normal text-[#7A6658]">
                        Cap {table.capacity}
                      </span>
                    </div>
                    <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${badge.classes}`}>
                      {badge.text}
                    </span>
                  </div>

                  <div className="mt-2 min-h-[38px] text-xs text-[#5C4738]">
                    {table.status === 'OCCUPIED' && (
                      <>
                        <div className="font-medium text-[#24160E]">
                          {table.currentPartyName} ({table.currentGroupSize}p)
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#7A6658]">
                          Dining: {diningElapsed}m / {table.expectedDiningMinutes ?? 32}m
                        </div>
                      </>
                    )}
                    {table.status === 'CLEANING' && (
                      <div className="font-mono-tabular text-[11px] text-[#A16207]">
                        Sanitizing · {cleanLeft}m remaining
                      </div>
                    )}
                    {table.status === 'RESERVED' && (
                      <div className="text-[11px] text-[#1D4ED8]">
                        Reserved for {table.reservedForName || 'VIP Guest'}
                      </div>
                    )}
                    {table.status === 'AVAILABLE' && (
                      <div className="text-[11px] text-[#15803D]">
                        {suggestedTable?.id === table.id
                          ? `Best-fit recommendation for ${groupSize} guests`
                          : 'Ready for seating'}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {table.status === 'OCCUPIED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onTableAction({ action: 'FINISH_DINING', tableId: table.id })}
                          className="rounded border border-[#E7E2DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#24160E] hover:border-[#D95D14]"
                        >
                          Finish Dining
                        </button>
                        <button
                          type="button"
                          onClick={() => setTransferSourceId(table.id)}
                          className="rounded border border-[#E7E2DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5C4738] hover:border-[#3B2314]"
                        >
                          Transfer
                        </button>
                      </>
                    )}
                    {table.status === 'CLEANING' && (
                      <button
                        type="button"
                        onClick={() => onTableAction({ action: 'MARK_CLEAN', tableId: table.id })}
                        className="rounded bg-[#15803D] px-2.5 py-1 text-[11px] font-medium text-white"
                      >
                        Mark Clean Now
                      </button>
                    )}
                    {table.status === 'AVAILABLE' && (
                      <>
                        {transferSourceId ? (
                          <button
                            type="button"
                            onClick={() => {
                              onTableAction({
                                action: 'TRANSFER',
                                tableId: transferSourceId,
                                targetTableId: table.id,
                              });
                              setTransferSourceId(null);
                            }}
                            className="rounded bg-[#D95D14] px-2.5 py-1 text-[11px] font-medium text-white"
                          >
                            Move Here
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onTableAction({
                                action: 'RESERVE',
                                tableId: table.id,
                                guestName: guestName || 'VIP Reservation',
                              })
                            }
                            className="rounded border border-[#E7E2DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5C4738] hover:border-[#1D4ED8]"
                          >
                            Reserve
                          </button>
                        )}
                      </>
                    )}
                    {table.status === 'RESERVED' && (
                      <button
                        type="button"
                        onClick={() => onTableAction({ action: 'RELEASE_RESERVE', tableId: table.id })}
                        className="rounded border border-[#E7E2DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5C4738]"
                      >
                        Release Hold
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Arrival Form + Best-Fit Explainer + FIFO Queue */}
        <div className="space-y-4 xl:col-span-5">
          <form onSubmit={handleRegister} className="rounded-lg border border-[#E7E2DC] bg-white p-4 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#24160E]">
              Register Arriving Customer Party
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-[#7A6658] mb-1">Party Name</label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Anand Family"
                  className="w-full rounded-md border border-[#E7E2DC] px-2.5 py-1.5 text-xs text-[#24160E]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#7A6658] mb-1">Group Size</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={groupSize}
                  onChange={(e) => setGroupSize(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                  className="w-full rounded-md border border-[#E7E2DC] px-2.5 py-1.5 font-mono-tabular text-xs text-[#24160E]"
                />
              </div>
            </div>

            {/* Algorithm Explainer */}
            <div className="rounded-md border border-[#E7E2DC] bg-[#FAF8F5] p-3 text-xs space-y-1">
              <div className="font-medium text-[#24160E]">
                Best-Fit Queue Algorithm Decision
              </div>
              <div className="text-[#5C4738]">
                {suggestedTable ? (
                  <>
                    Recommended:{' '}
                    <span className="font-mono-tabular font-semibold text-[#15803D]">
                      {suggestedTable.tableNumber} (Capacity {suggestedTable.capacity})
                    </span>{' '}
                    — smallest available table fitting {groupSize} guests.
                  </>
                ) : (
                  <>
                    No suitable table free now. Estimated wait:{' '}
                    <span className="font-mono-tabular font-semibold text-[#B84708]">
                      ~{estimatedWait} min
                    </span>
                  </>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#4E392C]">
              <input
                type="checkbox"
                checked={autoSeat}
                onChange={(e) => setAutoSeat(e.target.checked)}
                className="rounded border-[#E7E2DC]"
              />
              Auto-seat immediately if best-fit table is available
            </label>

            <button
              type="submit"
              className="w-full rounded-md bg-[#D95D14] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B84708]"
            >
              {autoSeat && suggestedTable ? `Seat Now at ${suggestedTable.tableNumber}` : 'Add to FIFO Waiting Queue'}
            </button>
          </form>

          <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#24160E]">
                FIFO Waiting Queue
              </h3>
              <span className="font-mono-tabular text-xs text-[#7A6658]">
                {branchQueue.length} waiting
              </span>
            </div>

            {branchQueue.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#7A6658]">
                No parties waiting at this branch.
              </p>
            ) : (
              <div className="divide-y divide-[#EFEAE4]">
                {branchQueue.map((w, idx) => {
                  const fit = findBestFitTable(state.tables, activeBranchId, w.groupSize);
                  const waitMins = estimateWaitMinutes(
                    state.tables,
                    state.waitingQueue,
                    activeBranchId,
                    w.groupSize,
                    state.simulation.simMinute,
                    state.simulation.avgDiningMinutes,
                    state.simulation.cleaningMinutes
                  );
                  return (
                    <div key={w.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                      <div>
                        <div className="font-medium text-[#24160E]">
                          #{idx + 1} {w.customerName}{' '}
                          <span className="font-mono-tabular text-[#7A6658]">({w.groupSize}p)</span>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#7A6658]">
                          Arrived {w.arrivedAtLabel} · Est. wait {waitMins}m
                        </div>
                      </div>
                      {fit ? (
                        <button
                          type="button"
                          onClick={() =>
                            onTableAction({
                              action: 'SEAT_WAITER',
                              tableId: fit.id,
                              waiterId: w.id,
                            })
                          }
                          className="rounded bg-[#15803D] px-2.5 py-1 text-[11px] font-medium text-white whitespace-nowrap"
                        >
                          Seat at {fit.tableNumber}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#B84708] whitespace-nowrap">
                          Awaiting Table
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
