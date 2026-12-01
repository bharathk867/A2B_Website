import React, { useMemo } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, SkipForward, Square } from 'lucide-react';
import { AppState, NavSection, SimulationConfig } from '../types/a2b';
import { formatSimTime, runBusinessFormulaTests } from '../utils/calculations';

interface SimulationAndGuideViewProps {
  section: Extract<NavSection, 'simulation' | 'settings'>;
  state: AppState;
  onSimControl: (payload: {
    action: 'START' | 'PAUSE' | 'RESUME' | 'STOP' | 'STEP' | 'RESET' | 'UPDATE_CONFIG';
    speed?: 1 | 2 | 5 | 10;
    config?: Partial<SimulationConfig>;
  }) => Promise<void>;
}

const SCHEMA_TABLES = [
  '1. users',
  '2. branches',
  '3. employees',
  '4. customers',
  '5. products',
  '6. product_categories',
  '7. sweet_items',
  '8. invoices',
  '9. invoice_items',
  '10. restaurant_orders',
  '11. restaurant_order_items',
  '12. dining_tables',
  '13. table_sessions',
  '14. waiting_queue',
  '15. kitchen_tasks',
  '16. kitchen_staff',
  '17. inventory',
  '18. inventory_transactions',
  '19. expenses',
  '20. payments',
  '21. simulation_sessions',
  '22. simulation_events',
];

export const SimulationAndGuideView: React.FC<SimulationAndGuideViewProps> = ({
  section,
  state,
  onSimControl,
}) => {
  const sim = state.simulation;
  const verificationResults = useMemo(() => runBusinessFormulaTests(state), [state]);

  if (section === 'simulation') {
    const isRunning = sim.running && !sim.paused;

    return (
      <div className="space-y-6">
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-5">
          <div className="flex flex-col gap-4 border-b border-[#E7E2DC] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[#24160E]">
                Controlled Simulation Engine
              </h2>
              <p className="text-xs text-[#7A6658]">
                Generates synchronized arrivals, FIFO seating, sweet bills, kitchen 7-stage progress, table departures, and stock deduction.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSimControl({ action: isRunning ? 'PAUSE' : sim.paused ? 'RESUME' : 'START' })}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#D95D14] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#B84708]"
              >
                {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isRunning ? 'Pause' : sim.paused ? 'Resume' : 'Start Simulation'}
              </button>
              <button
                type="button"
                onClick={() => onSimControl({ action: 'STEP' })}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E7E2DC] bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#24160E]"
              >
                <SkipForward className="h-3.5 w-3.5" />
                Step +3m
              </button>
              <button
                type="button"
                onClick={() => onSimControl({ action: 'STOP' })}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E7E2DC] bg-white px-3 py-2 text-xs font-medium text-[#5C4738]"
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </button>
              <button
                type="button"
                onClick={() => onSimControl({ action: 'RESET' })}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Seed Data
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex justify-between text-xs font-medium text-[#24160E]">
                  <span>Simulation Clock Speed</span>
                  <span className="font-mono-tabular text-[#D95D14]">{sim.speed}x</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {([1, 2, 5, 10] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onSimControl({ action: 'UPDATE_CONFIG', speed: spd })}
                      className={`rounded-md border py-1.5 font-mono-tabular text-xs font-medium ${
                        sim.speed === spd
                          ? 'border-[#3B2314] bg-[#3B2314] text-white'
                          : 'border-[#E7E2DC] bg-[#FAF8F5] text-[#4E392C]'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#5C4738]">Customer Arrival Rate (parties/hr)</span>
                  <span className="font-mono-tabular font-semibold">{sim.arrivalRatePerHour}/hr</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={40}
                  value={sim.arrivalRatePerHour}
                  onChange={(e) =>
                    onSimControl({
                      action: 'UPDATE_CONFIG',
                      config: { arrivalRatePerHour: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-[#D95D14]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#5C4738]">Peak-Hour Demand Multiplier</span>
                  <span className="font-mono-tabular font-semibold">{sim.peakIntensity}x</span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={2.5}
                  step={0.1}
                  value={sim.peakIntensity}
                  onChange={(e) =>
                    onSimControl({
                      action: 'UPDATE_CONFIG',
                      config: { peakIntensity: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-[#D95D14]"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#5C4738]">Average Dining Duration</span>
                  <span className="font-mono-tabular font-semibold">{sim.avgDiningMinutes} min</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={60}
                  value={sim.avgDiningMinutes}
                  onChange={(e) =>
                    onSimControl({
                      action: 'UPDATE_CONFIG',
                      config: { avgDiningMinutes: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-[#15803D]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#5C4738]">Table Cleaning Turnaround Time</span>
                  <span className="font-mono-tabular font-semibold">{sim.cleaningMinutes} min</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={15}
                  value={sim.cleaningMinutes}
                  onChange={(e) =>
                    onSimControl({
                      action: 'UPDATE_CONFIG',
                      config: { cleaningMinutes: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-[#15803D]"
                />
              </div>

              <div className="rounded-md border border-[#E7E2DC] bg-[#FAF8F5] p-3 text-xs space-y-1">
                <div className="font-semibold text-[#24160E]">
                  Current Clock State: Day {sim.simDay} · {formatSimTime(sim.simMinute)}
                </div>
                <div className="text-[#5C4738]">
                  Status: {isRunning ? 'Running continuously' : sim.paused ? 'Paused' : 'Stopped (Manual Step Ready)'} ·{' '}
                  {state.invoices.length} persisted invoices · {state.kitchenOrders.length} kitchen tickets
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Business Logic Test Suite */}
        <div className="rounded-lg border border-[#E7E2DC] bg-white p-5">
          <div className="mb-3">
            <h3 className="font-display text-sm font-semibold text-[#24160E]">
              Live Business Formula &amp; Acceptance Test Suite
            </h3>
            <p className="text-xs text-[#7A6658]">
              Automated verification running directly against live application calculation functions
            </p>
          </div>
          <div className="divide-y divide-[#EFEAE4]">
            {verificationResults.map((res) => (
              <div
                key={res.id}
                className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      res.passed ? 'text-[#15803D]' : 'text-[#DC2626]'
                    }`}
                  />
                  <span className="font-medium text-[#24160E]">{res.name}</span>
                </div>
                <div className="font-mono-tabular text-[11px] text-[#5C4738]">
                  Expected: {res.expected} · Actual: <span className="font-semibold">{res.actual}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Settings & Architecture Guide
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-[#E7E2DC] bg-white p-5 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#24160E]">
          System Architecture &amp; Interview Explanation Guide
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
          <div className="rounded-md border border-[#E7E2DC] bg-[#FAF8F5] p-4 space-y-1.5">
            <div className="font-semibold text-[#24160E]">1. Multi-Branch Isolation</div>
            <p className="text-[#5C4738] leading-relaxed">
              Every invoice, dining table, waiting queue entry, kitchen order, inventory item, and expense record carries an explicit branch foreign key (br-anna, br-tnagar, br-velachery, br-pondy).
            </p>
          </div>
          <div className="rounded-md border border-[#E7E2DC] bg-[#FAF8F5] p-4 space-y-1.5">
            <div className="font-semibold text-[#24160E]">2. Atomic Billing &amp; Stock Sync</div>
            <p className="text-[#5C4738] leading-relaxed">
              Sweet Billing supports piece-to-gram conversion and kilogram weights in one cart using decimal-safe paise rounding, deducting sweet stock and generating unique branch invoice numbers on checkout.
            </p>
          </div>
          <div className="rounded-md border border-[#E7E2DC] bg-[#FAF8F5] p-4 space-y-1.5">
            <div className="font-semibold text-[#24160E]">3. Role-Based Access (JWT Demo)</div>
            <p className="text-[#5C4738] leading-relaxed">
              Use the sidebar Role Switcher to demonstrate Admin (all branches + P&amp;L + simulation), Branch Manager (assigned branch reports + inventory), and Staff (POS, tables, KDS).
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-[#E7E2DC] bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#24160E]">
              Configurable Tax &amp; Operational Defaults
            </h3>
            <p className="text-xs text-[#7A6658]">Updates apply immediately to new POS &amp; Sweet Counter bills</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
          <div>
            <label className="block text-[#5C4738] mb-1">GST Tax Rate (%)</label>
            <input
              type="number"
              min={0}
              max={28}
              value={sim.taxPercent}
              onChange={(e) =>
                onSimControl({
                  action: 'UPDATE_CONFIG',
                  config: { taxPercent: Math.max(0, Math.min(28, Number(e.target.value) || 0)) },
                })
              }
              className="w-full rounded-md border border-[#E7E2DC] px-3 py-1.5 font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-[#5C4738] mb-1">Kitchen Staff / Branch</label>
            <input
              type="number"
              min={1}
              max={15}
              value={sim.kitchenStaffPerBranch}
              onChange={(e) =>
                onSimControl({
                  action: 'UPDATE_CONFIG',
                  config: { kitchenStaffPerBranch: Math.max(1, Number(e.target.value) || 4) },
                })
              }
              className="w-full rounded-md border border-[#E7E2DC] px-3 py-1.5 font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-[#5C4738] mb-1">Counter Staff / Branch</label>
            <input
              type="number"
              min={1}
              max={10}
              value={sim.counterStaffPerBranch}
              onChange={(e) =>
                onSimControl({
                  action: 'UPDATE_CONFIG',
                  config: { counterStaffPerBranch: Math.max(1, Number(e.target.value) || 2) },
                })
              }
              className="w-full rounded-md border border-[#E7E2DC] px-3 py-1.5 font-mono-tabular"
            />
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-[#E7E2DC] bg-white p-5">
        <h3 className="mb-3 font-display text-sm font-semibold text-[#24160E]">
          Normalized Relational Database Blueprint (22 Entities)
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {SCHEMA_TABLES.map((tbl) => (
            <div
              key={tbl}
              className="rounded border border-[#E7E2DC] bg-[#FAF8F5] px-2.5 py-2 font-mono-tabular text-[11px] text-[#3B2314]"
            >
              {tbl}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
