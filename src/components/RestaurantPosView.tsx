import React, { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { AppState, PaymentMethod } from '../types/a2b';
import { calculateCartTotals, formatINR } from '../utils/calculations';

interface RestaurantPosViewProps {
  state: AppState;
  activeBranchId: string;
  onPlaceOrder: (payload: {
    branchId: string;
    tableId?: string;
    customerName: string;
    items: { menuItemId: string; quantity: number }[];
    paymentMethod: PaymentMethod;
  }) => Promise<void>;
}

export const RestaurantPosView: React.FC<RestaurantPosViewProps> = ({
  state,
  activeBranchId,
  onPlaceOrder,
}) => {
  const [category, setCategory] = useState<string>('ALL');
  const [cart, setCart] = useState<{ menuItemId: string; name: string; price: number; quantity: number }[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const branchTables = useMemo(
    () => state.tables.filter((t) => t.branchId === activeBranchId && (t.status === 'AVAILABLE' || t.status === 'OCCUPIED')),
    [state.tables, activeBranchId]
  );

  const categories = ['ALL', 'Tiffin', 'Meals', 'Chaat & Snacks', 'Beverages'];

  const visibleMenu = useMemo(
    () =>
      category === 'ALL'
        ? state.menuItems
        : state.menuItems.filter((m) => m.category === category),
    [state.menuItems, category]
  );

  const addItem = (item: typeof state.menuItems[number]) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { menuItemId: item.id, name: item.name, price: item.price, quantity: 1 }];
    });
  };

  const subtotal = useMemo(
    () => cart.reduce((acc, c) => acc + c.price * c.quantity, 0),
    [cart]
  );
  const totals = useMemo(
    () => calculateCartTotals(subtotal, 0, state.simulation.taxPercent),
    [subtotal, state.simulation.taxPercent]
  );

  const handleSubmit = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setStatusMessage(null);
    try {
      await onPlaceOrder({
        branchId: activeBranchId,
        tableId: selectedTableId || undefined,
        customerName: customerName || 'Walk-in Diner',
        items: cart.map((c) => ({ menuItemId: c.menuItemId, quantity: c.quantity })),
        paymentMethod,
      });
      setCart([]);
      setCustomerName('');
      setStatusMessage('Order transmitted to Kitchen Operations (KDS) and invoice recorded.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <div className="rounded-lg border border-[#E7E2DC] bg-white p-4 xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E2DC] pb-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#24160E]">
              Vegetarian Restaurant Menu
            </h2>
            <p className="text-xs text-[#7A6658]">
              Each item carries a kitchen preparation target time for KDS SLA tracking
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-[#3B2314] text-white'
                    : 'bg-[#FAF8F5] text-[#5C4738] hover:text-[#24160E]'
                }`}
              >
                {cat === 'ALL' ? 'All Items' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
          {visibleMenu.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => addItem(item)}
              className="rounded-md border border-[#E7E2DC] bg-[#FAF8F5] p-3 text-left hover:border-[#D95D14] transition-colors"
            >
              <div className="text-xs font-semibold text-[#24160E]">{item.name}</div>
              <div className="mt-1 flex items-center justify-between text-xs">
                <span className="font-mono-tabular font-semibold text-[#B84708]">
                  {formatINR(item.price)}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#7A6658]">
                  Target {item.prepTargetMinutes}m
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-[#E7E2DC] bg-white p-4 space-y-4 xl:col-span-5">
        <h2 className="font-display text-sm font-semibold text-[#24160E] border-b border-[#E7E2DC] pb-3">
          Order Ticket &amp; Kitchen Dispatch
        </h2>

        {statusMessage && (
          <div className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs text-[#15803D]">
            {statusMessage}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] text-[#7A6658] mb-1">Table / Channel</label>
            <select
              value={selectedTableId}
              onChange={(e) => setSelectedTableId(e.target.value)}
              className="w-full rounded-md border border-[#E7E2DC] bg-[#FAF8F5] px-2.5 py-1.5 text-xs text-[#24160E]"
            >
              <option value="">Takeaway / Parcel</option>
              {branchTables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tableNumber} ({t.status} · Cap {t.capacity})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#7A6658] mb-1">Guest Name</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Walk-in Diner"
              className="w-full rounded-md border border-[#E7E2DC] px-2.5 py-1.5 text-xs text-[#24160E]"
            />
          </div>
        </div>

        {cart.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#E7E2DC] py-8 text-center text-xs text-[#7A6658]">
            Click menu items on the left to build a restaurant order.
          </div>
        ) : (
          <div className="divide-y divide-[#EFEAE4] max-h-60 overflow-y-auto">
            {cart.map((line) => (
              <div key={line.menuItemId} className="flex items-center justify-between py-2 text-xs">
                <div>
                  <div className="font-medium text-[#24160E]">{line.name}</div>
                  <div className="font-mono-tabular text-[11px] text-[#7A6658]">
                    {formatINR(line.price)} × {line.quantity}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular font-semibold">
                    {formatINR(line.price * line.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCart((prev) => prev.filter((x) => x.menuItemId !== line.menuItemId))
                    }
                    className="text-[#8C7768] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5">
          {(['UPI', 'CASH', 'CARD'] as PaymentMethod[]).map((method) => (
            <button
              key={method}
              type="button"
              onClick={() => setPaymentMethod(method)}
              className={`rounded-md border py-1.5 text-xs font-medium ${
                paymentMethod === method
                  ? 'border-[#3B2314] bg-[#3B2314] text-white'
                  : 'border-[#E7E2DC] bg-[#FAF8F5] text-[#4E392C]'
              }`}
            >
              {method}
            </button>
          ))}
        </div>

        <div className="space-y-1 border-t border-[#E7E2DC] pt-3 text-xs">
          <div className="flex justify-between text-[#6B5749]">
            <span>Subtotal</span>
            <span className="font-mono-tabular">{formatINR(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between text-[#6B5749]">
            <span>GST ({totals.taxPercent}%)</span>
            <span className="font-mono-tabular">{formatINR(totals.taxAmount)}</span>
          </div>
          <div className="flex justify-between text-sm font-bold text-[#24160E]">
            <span>Total Bill</span>
            <span className="font-mono-tabular">{formatINR(totals.totalAmount)}</span>
          </div>
        </div>

        <button
          type="button"
          disabled={submitting || cart.length === 0}
          onClick={handleSubmit}
          className="w-full rounded-md bg-[#D95D14] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#B84708] disabled:opacity-50"
        >
          {submitting ? 'Sending to Kitchen...' : 'Send Order to Kitchen & Bill'}
        </button>
      </div>
    </div>
  );
};
