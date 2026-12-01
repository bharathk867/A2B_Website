import React from 'react';
import { Menu, Pause, Play, SkipForward } from 'lucide-react';
import { NavSection, SimulationConfig } from '../types/a2b';
import { formatSimTime } from '../utils/calculations';

interface TopBarProps {
  activeNav: NavSection;
  branchLabel: string;
  simulation: SimulationConfig;
  onToggleMobileMenu: () => void;
  onSimAction: (action: 'START' | 'PAUSE' | 'RESUME' | 'STEP') => void;
}

const NAV_TITLES: Record<NavSection, string> = {
  dashboard: 'Executive Dashboard & System Model',
  'sweet-billing': 'Smart Sweet Billing Counter',
  'restaurant-pos': 'Restaurant Dining & Takeaway POS',
  'table-management': 'Intelligent Table Management',
  'kitchen-ops': 'Kitchen Operations & KDS',
  branches: 'Multi-Branch Management',
  inventory: 'Inventory Management',
  'sales-analytics': 'Sales Analytics',
  'profit-loss': 'Financial Profit & Loss',
  'peak-hours': 'Peak Hour Traffic Analysis',
  simulation: 'Simulation Engine & Verification',
  settings: 'Settings & Architecture Guide',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeNav,
  branchLabel,
  simulation,
  onToggleMobileMenu,
  onSimAction,
}) => {
  const isRunning = simulation.running && !simulation.paused;

  return (
    <header className="no-print flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E7E2DC] bg-white px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="rounded-md border border-[#E7E2DC] p-2 text-[#4E392C] hover:bg-[#FAF8F5] lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate font-display text-base font-semibold text-[#24160E] lg:text-lg">
            {NAV_TITLES[activeNav]}
          </h1>
          <div className="flex items-center gap-2 text-xs text-[#7A6658]">
            <span className="truncate">{branchLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular whitespace-nowrap">
              Day {simulation.simDay} · {formatSimTime(simulation.simMinute)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular whitespace-nowrap">
              {simulation.speed}x speed
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onSimAction('STEP')}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-[#E7E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#3B2314] hover:bg-[#FAF8F5] transition-colors whitespace-nowrap shrink-0"
        >
          <SkipForward className="h-3.5 w-3.5" />
          Step +3m
        </button>
        <button
          type="button"
          onClick={() => onSimAction(isRunning ? 'PAUSE' : simulation.paused ? 'RESUME' : 'START')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 ${
            isRunning
              ? 'bg-[#3B2314] hover:bg-[#24160E]'
              : 'bg-[#D95D14] hover:bg-[#B84708]'
          }`}
        >
          {isRunning ? (
            <>
              <Pause className="h-3.5 w-3.5" />
              Pause Simulation
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              {simulation.paused ? 'Resume Simulation' : 'Start Simulation'}
            </>
          )}
        </button>
      </div>
    </header>
  );
};
