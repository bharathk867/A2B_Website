import React from 'react';
import {
  BarChart3,
  Building2,
  ChefHat,
  Clock,
  IndianRupee,
  LayoutDashboard,
  Package,
  PlayCircle,
  Scale,
  Settings,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { Branch, NavSection, UserRole } from '../types/a2b';

interface SidebarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  role: UserRole;
  onChangeRole: (role: UserRole) => void;
  branches: Branch[];
  selectedBranchId: string | 'ALL';
  onChangeBranch: (branchId: string | 'ALL') => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_GROUPS: {
  group: string;
  items: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }>; roles: UserRole[] }[];
}[] = [
  {
    group: 'Working Model',
    items: [
      { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'BRANCH_MANAGER', 'STAFF'] },
    ],
  },
  {
    group: 'Live Operations',
    items: [
      { id: 'sweet-billing', label: 'Sweet Billing Counter', icon: Scale, roles: ['ADMIN', 'BRANCH_MANAGER', 'STAFF'] },
      { id: 'restaurant-pos', label: 'Restaurant POS', icon: UtensilsCrossed, roles: ['ADMIN', 'BRANCH_MANAGER', 'STAFF'] },
      { id: 'table-management', label: 'Table Management', icon: Users, roles: ['ADMIN', 'BRANCH_MANAGER', 'STAFF'] },
      { id: 'kitchen-ops', label: 'Kitchen Operations', icon: ChefHat, roles: ['ADMIN', 'BRANCH_MANAGER', 'STAFF'] },
    ],
  },
  {
    group: 'Multi-Branch & Finance',
    items: [
      { id: 'branches', label: 'Branch Management', icon: Building2, roles: ['ADMIN', 'BRANCH_MANAGER'] },
      { id: 'inventory', label: 'Inventory Management', icon: Package, roles: ['ADMIN', 'BRANCH_MANAGER'] },
      { id: 'sales-analytics', label: 'Sales Analytics', icon: BarChart3, roles: ['ADMIN', 'BRANCH_MANAGER'] },
      { id: 'profit-loss', label: 'Profit & Loss', icon: IndianRupee, roles: ['ADMIN', 'BRANCH_MANAGER'] },
      { id: 'peak-hours', label: 'Peak Hour Analysis', icon: Clock, roles: ['ADMIN', 'BRANCH_MANAGER'] },
    ],
  },
  {
    group: 'Engine & Architecture',
    items: [
      { id: 'simulation', label: 'Simulation Control', icon: PlayCircle, roles: ['ADMIN', 'BRANCH_MANAGER'] },
      { id: 'settings', label: 'Settings & Model Guide', icon: Settings, roles: ['ADMIN', 'BRANCH_MANAGER', 'STAFF'] },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  role,
  onChangeRole,
  branches,
  selectedBranchId,
  onChangeBranch,
  mobileOpen,
  onCloseMobile,
}) => {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#24160E]/30 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[#E7E2DC] bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#E7E2DC] px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D95D14] text-sm font-bold text-white">
              A2B
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold text-[#24160E]">
                A2B Operations
              </div>
              <div className="truncate text-[11px] text-[#7A6658]">
                Restaurant &amp; Sweets Model
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1.5 text-[#7A6658] hover:bg-[#FAF8F5] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[#E7E2DC] px-4 py-3 space-y-2.5">
          <div>
            <label className="block text-[11px] font-medium text-[#7A6658] mb-1">
              Active Role (RBAC)
            </label>
            <select
              value={role}
              onChange={(e) => onChangeRole(e.target.value as UserRole)}
              className="w-full rounded-md border border-[#E7E2DC] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#24160E] focus:border-[#D95D14] focus:outline-none"
            >
              <option value="ADMIN">Admin · All Branches</option>
              <option value="BRANCH_MANAGER">Branch Manager</option>
              <option value="STAFF">Cashier / Kitchen Staff</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#7A6658] mb-1">
              Branch Scope
            </label>
            <select
              value={role === 'ADMIN' ? selectedBranchId : selectedBranchId === 'ALL' ? branches[0]?.id : selectedBranchId}
              onChange={(e) => onChangeBranch(e.target.value)}
              className="w-full rounded-md border border-[#E7E2DC] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#24160E] focus:border-[#D95D14] focus:outline-none"
            >
              {role === 'ADMIN' && <option value="ALL">All 4 Branches</option>}
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {NAV_GROUPS.map((grp) => {
            const visibleItems = grp.items.filter((it) => it.roles.includes(role));
            if (visibleItems.length === 0) return null;
            return (
              <div key={grp.group}>
                <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[#8C7768]">
                  {grp.group}
                </div>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeNav === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectNav(item.id);
                          onCloseMobile();
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-[#FDF1E8] text-[#B84708]'
                            : 'text-[#4E392C] hover:bg-[#FAF8F5] hover:text-[#24160E]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-[#D95D14]' : 'text-[#8C7768]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-[#E7E2DC] px-4 py-3 text-[11px] text-[#7A6658]">
          Simulated Demonstration Data · Multi-Branch Model
        </div>
      </aside>
    </>
  );
};
