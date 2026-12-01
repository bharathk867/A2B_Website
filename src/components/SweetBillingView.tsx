import React, { useMemo, useState } from 'react';
import { Printer, Search, Trash2 } from 'lucide-react';
import {
  AppState,
  Invoice,
  PaymentMethod,
  SweetCartLine,
  SweetItem,
} from '../types/a2b';
import {
  calculateCartTotals,
  calculatePieceSweetLine,
  calculateWeightSweetLine,
  formatINR,
} from '../utils/calculations';

interface SweetBillingViewProps {
  state: AppState;
  activeBranchId: string;
  onCheckout: (payload: {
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
  }) => Promise<Invoice | null>;
}

export const SweetBillingView: React.FC<SweetBillingViewProps> = ({
  state,
  activeBranchId,
  onCheckout,
}) => {
  const [search, setSearch] = useState('');
  const [selectedSweet, setSelectedSweet] = useState<SweetItem>(state.sweets[1] || state.sweets[0]);
  const [billingMode, setBillingMode] = useState<'PIECE' | 'WEIGHT'>('PIECE');
  const [piecesInput, setPiecesInput] = useState<string>('4');
  const [weightInput, setWeightInput] = useState<string>('0.750');
  const [weightUnit, setWeightUnit] = useState<'KG' | 'GRAMS'>('KG');

  const [cart, setCart] = useState<
    (SweetCartLine & { rawUnit?: 'KG' | 'GRAMS'; rawWeightInput?: number })[]
  >([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);

  const filteredSweets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.sweets.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
    );
  }, [state.sweets, search]);

  const previewCalculation = useMemo(() => {
    try {
      if (billingMode === 'PIECE') {
        const pcs = Number(piecesInput);
        if (!Number.isInteger(pcs) || pcs <= 0) return { error: 'Enter a positive whole number of pieces' };
        return { line: calculatePieceSweetLine(selectedSweet, pcs, 'preview') };
      } else {
        const wt = Number(weightInput);
        if (!Number.isFinite(wt) || wt <= 0) return { error: 'Enter a positive weight' };
        return { line: calculateWeightSweetLine(selectedSweet, wt, weightUnit, 'preview') };
      }
    } catch (err) {
      return { error: (err as Error).message };
    }
  }, [selectedSweet, billingMode, piecesInput, weightInput, weightUnit]);

  const handleAddToCart = () => {
    setErrorMsg(null);
    if ('error' in previewCalculation || !previewCalculation.line) {
      setErrorMsg(previewCalculation.error || 'Invalid input');
      return;
    }
    const lineId = `cart-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setCart((prev) => [
      ...prev,
      {
        ...previewCalculation.line!,
        lineId,
        rawUnit: weightUnit,
        rawWeightInput: Number(weightInput),
      },
    ]);
  };

  const handleUpdatePieceCount = (lineId: string, newPieces: number) => {
    if (!Number.isInteger(newPieces) || newPieces <= 0) return;
    setCart((prev) =>
      prev.map((item) => {
        if (item.lineId !== lineId) return item;
        const sweet = state.sweets.find((s) => s.id === item.sweetId);
        if (!sweet) return item;
        return calculatePieceSweetLine(sweet, newPieces, lineId);
      })
    );
  };

  const handleRemoveLine = (lineId: string) => {
    setCart((prev) => prev.filter((l) => l.lineId !== lineId));
  };

  const subtotal = useMemo(
    () => cart.reduce((acc, l) => acc + l.amount, 0),
    [cart]
  );

  const totals = useMemo(
    () => calculateCartTotals(subtotal, discountPercent, state.simulation.taxPercent),
    [subtotal, discountPercent, state.simulation.taxPercent]
  );

  const handleCompleteBill = async () => {
    if (cart.length === 0) {
      setErrorMsg('Add at least one sweet item to generate an invoice.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const inv = await onCheckout({
        branchId: activeBranchId,
        customerName: customerName || 'Walk-in Guest',
        customerPhone,
        lines: cart.map((c) => ({
          sweetId: c.sweetId,
          billingMode: c.billingMode,
          pieces: c.pieces,
          weightInput: c.billingMode === 'WEIGHT' ? c.weightKg : undefined,
          unit: 'KG',
        })),
        discountPercent,
        paymentMethod,
      });
      if (inv) {
        setReceiptInvoice(inv);
        setCart([]);
        setCustomerName('');
        setCustomerPhone('');
        setDiscountPercent(0);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const branchSweetInvoices = useMemo(
    () =>
      state.invoices
        .filter(
          (i) =>
            i.type === 'SWEET_COUNTER' &&
            i.branchId === activeBranchId &&
            i.dayOffset === 0
        )
        .slice(0, 12),
    [state.invoices, activeBranchId]
  );

  const dailySweetTotal = useMemo(
    () =>
      state.invoices
        .filter(
          (i) =>
            i.type === 'SWEET_COUNTER' &&
            i.branchId === activeBranchId &&
            i.dayOffset === 0
        )
        .reduce((acc, i) => acc + i.totalAmount, 0),
    [state.invoices, activeBranchId]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Sweet Catalog + Live Piece/Weight Calculator */}
        <div className="space-y-4 xl:col-span-7">
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#24160E]">
                  Sweet Catalog (16 Varieties)
                </h2>
                <p className="text-xs text-[#7A6658]">
                  Select any sweet to configure piece-based or kilogram-based billing
                </p>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#8C7768]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter sweets..."
                  className="w-full rounded-md border border-[#E7E2DC] bg-[#FAF8F5] py-1.5 pl-8 pr-3 text-xs text-[#24160E] focus:border-[#D95D14] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {filteredSweets.map((sw) => {
                const isSelected = selectedSweet.id === sw.id;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => {
                      setSelectedSweet(sw);
                      setBillingMode(sw.defaultMode);
                    }}
                    className={`rounded-md border p-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#D95D14] bg-[#FDF6F1]'
                        : 'border-[#E7E2DC] bg-[#FAF8F5] hover:border-[#C9BDB2]'
                    }`}
                  >
                    <div className="truncate text-xs font-semibold text-[#24160E]">
                      {sw.name}
                    </div>
                    <div className="mt-1 font-mono-tabular text-[11px] text-[#B84708]">
                      ₹{sw.ratePerKg}/kg
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#7A6658]">
                      {sw.pieceWeightGrams}g/pc · {sw.stockKg.toFixed(1)}kg stock
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Formula & Quantity Entry */}
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E2DC] pb-3">
              <div>
                <div className="text-xs text-[#7A6658]">Selected Item</div>
                <div className="font-display text-sm font-semibold text-[#24160E]">
                  {selectedSweet.name} — ₹{selectedSweet.ratePerKg}/kg ({selectedSweet.pieceWeightGrams}g per piece)
                </div>
              </div>
              <div className="flex items-center gap-1 rounded-md bg-[#FAF8F5] p-1 border border-[#E7E2DC]">
                <button
                  type="button"
                  onClick={() => setBillingMode('PIECE')}
                  className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    billingMode === 'PIECE'
                      ? 'bg-[#D95D14] text-white'
                      : 'text-[#5C4738] hover:text-[#24160E]'
                  }`}
                >
                  Piece Mode
                </button>
                <button
                  type="button"
                  onClick={() => setBillingMode('WEIGHT')}
                  className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    billingMode === 'WEIGHT'
                      ? 'bg-[#D95D14] text-white'
                      : 'text-[#5C4738] hover:text-[#24160E]'
                  }`}
                >
                  Weight Mode (KG/g)
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {billingMode === 'PIECE' ? (
                <div>
                  <label className="block text-xs font-medium text-[#5C4738] mb-1">
                    Number of Pieces
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={piecesInput}
                    onChange={(e) => setPiecesInput(e.target.value)}
                    className="w-full rounded-md border border-[#E7E2DC] bg-white px-3 py-2 font-mono-tabular text-sm text-[#24160E] focus:border-[#D95D14] focus:outline-none"
                  />
                  <div className="mt-2 flex gap-1.5">
                    {[1, 2, 4, 6, 10].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPiecesInput(String(n))}
                        className="rounded border border-[#E7E2DC] bg-[#FAF8F5] px-2.5 py-1 font-mono-tabular text-xs text-[#3B2314] hover:border-[#D95D14]"
                      >
                        {n} pcs
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[#5C4738] mb-1">
                    Weight ({weightUnit})
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0.01}
                      step={weightUnit === 'KG' ? 0.05 : 25}
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      className="w-full rounded-md border border-[#E7E2DC] bg-white px-3 py-2 font-mono-tabular text-sm text-[#24160E] focus:border-[#D95D14] focus:outline-none"
                    />
                    <select
                      value={weightUnit}
                      onChange={(e) => {
                        const nextUnit = e.target.value as 'KG' | 'GRAMS';
                        setWeightUnit(nextUnit);
                        setWeightInput(nextUnit === 'KG' ? '0.500' : '250');
                      }}
                      className="rounded-md border border-[#E7E2DC] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#24160E]"
                    >
                      <option value="KG">KG</option>
                      <option value="GRAMS">Grams</option>
                    </select>
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    {(weightUnit === 'KG'
                      ? ['0.250', '0.500', '0.750', '1.000']
                      : ['100', '250', '500', '750']
                    ).map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setWeightInput(val)}
                        className="rounded border border-[#E7E2DC] bg-[#FAF8F5] px-2 py-1 font-mono-tabular text-xs text-[#3B2314] hover:border-[#D95D14]"
                      >
                        {val} {weightUnit === 'KG' ? 'kg' : 'g'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Formula Explainer Box */}
              <div className="rounded-md border border-[#E7E2DC] bg-[#FAF8F5] p-3">
                <div className="text-[11px] font-medium text-[#7A6658]">
                  Live Formula Verification
                </div>
                {'line' in previewCalculation && previewCalculation.line ? (
                  <div className="mt-1.5 space-y-1 font-mono-tabular text-xs text-[#24160E]">
                    {billingMode === 'PIECE' ? (
                      <>
                        <div>
                          Weight = {previewCalculation.line.pieces} × {selectedSweet.pieceWeightGrams}g ={' '}
                          <span className="font-semibold">{previewCalculation.line.weightGrams}g</span>
                        </div>
                        <div>
                          Price = ({previewCalculation.line.weightGrams} ÷ 1000) × ₹{selectedSweet.ratePerKg} ={' '}
                          <span className="font-semibold text-[#15803D]">
                            {formatINR(previewCalculation.line.amount)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          Weight = {previewCalculation.line.weightKg.toFixed(3)} kg ({previewCalculation.line.weightGrams}g)
                        </div>
                        <div>
                          Price = {previewCalculation.line.weightKg.toFixed(3)} × ₹{selectedSweet.ratePerKg} ={' '}
                          <span className="font-semibold text-[#15803D]">
                            {formatINR(previewCalculation.line.amount)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="mt-1.5 text-xs text-[#DC2626]">
                    {previewCalculation.error}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="mt-3 w-full rounded-md bg-[#D95D14] px-4 py-2 text-xs font-medium text-white hover:bg-[#B84708] transition-colors"
                >
                  Add to Mixed Cart
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Mixed Billing Cart & Checkout */}
        <div className="xl:col-span-5">
          <div className="rounded-lg border border-[#E7E2DC] bg-white p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E7E2DC] pb-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#24160E]">
                  Sweet Counter Cart
                </h2>
                <p className="text-xs text-[#7A6658]">
                  Supports mixed piece + kilogram items in one bill
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-medium text-[#7A6658]">
                {cart.length} lines
              </span>
            </div>

            {errorMsg && (
              <div className="rounded-md border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
                {errorMsg}
              </div>
            )}

            {cart.length === 0 ? (
              <div className="rounded-md border border-dashed border-[#E7E2DC] py-8 text-center text-xs text-[#7A6658]">
                Cart is empty. Select a sweet on the left and click Add to Mixed Cart.
              </div>
            ) : (
              <div className="divide-y divide-[#EFEAE4] max-h-60 overflow-y-auto">
                {cart.map((line) => (
                  <div key={line.lineId} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-[#24160E] truncate">{line.sweetName}</div>
                      <div className="font-mono-tabular text-[11px] text-[#7A6658]">
                        {line.billingMode === 'PIECE'
                          ? `${line.pieces} pcs × ${line.pieceWeightGrams}g (${line.weightGrams}g)`
                          : `${line.weightKg.toFixed(3)} kg`}{' '}
                        · ₹{line.ratePerKg}/kg
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {line.billingMode === 'PIECE' && line.pieces && (
                        <div className="flex items-center rounded border border-[#E7E2DC]">
                          <button
                            type="button"
                            onClick={() => handleUpdatePieceCount(line.lineId, line.pieces! - 1)}
                            className="px-1.5 py-0.5 text-xs hover:bg-[#FAF8F5]"
                          >
                            -
                          </button>
                          <span className="px-1.5 font-mono-tabular">{line.pieces}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdatePieceCount(line.lineId, line.pieces! + 1)}
                            className="px-1.5 py-0.5 text-xs hover:bg-[#FAF8F5]"
                          >
                            +
                          </button>
                        </div>
                      )}
                      <span className="w-16 text-right font-mono-tabular font-semibold text-[#24160E]">
                        {formatINR(line.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(line.lineId)}
                        className="p-1 text-[#8C7768] hover:text-[#DC2626]"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#E7E2DC]">
              <div>
                <label className="block text-[11px] text-[#7A6658] mb-1">Customer Name</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in Guest"
                  className="w-full rounded-md border border-[#E7E2DC] px-2.5 py-1.5 text-xs text-[#24160E] focus:border-[#D95D14] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#7A6658] mb-1">Discount %</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Math.max(0, Math.min(50, Number(e.target.value) || 0)))}
                  className="w-full rounded-md border border-[#E7E2DC] px-2.5 py-1.5 font-mono-tabular text-xs text-[#24160E] focus:border-[#D95D14] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#7A6658] mb-1">Payment Method</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['UPI', 'CASH', 'CARD'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`rounded-md border py-1.5 text-xs font-medium transition-colors ${
                      paymentMethod === method
                        ? 'border-[#3B2314] bg-[#3B2314] text-white'
                        : 'border-[#E7E2DC] bg-[#FAF8F5] text-[#4E392C]'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-[#E7E2DC] pt-3 text-xs">
              <div className="flex justify-between text-[#6B5749]">
                <span>Subtotal</span>
                <span className="font-mono-tabular">{formatINR(totals.subtotal)}</span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-[#15803D]">
                  <span>Discount ({totals.discountPercent}%)</span>
                  <span className="font-mono-tabular">-{formatINR(totals.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6B5749]">
                <span>GST ({totals.taxPercent}%)</span>
                <span className="font-mono-tabular">{formatINR(totals.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E7E2DC] pt-2 text-sm font-bold text-[#24160E]">
                <span>Net Payable</span>
                <span className="font-mono-tabular">{formatINR(totals.totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting || cart.length === 0}
              onClick={handleCompleteBill}
              className="w-full rounded-md bg-[#15803D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Generating Invoice...' : 'Generate Bill & Deduct Stock'}
            </button>
          </div>
        </div>
      </div>

      {/* Receipt Modal */}
      {receiptInvoice && (
        <div className="rounded-lg border border-[#15803D] bg-white p-5">
          <div className="flex items-start justify-between border-b border-[#E7E2DC] pb-3">
            <div>
              <div className="text-xs font-medium text-[#15803D]">Invoice Generated &amp; Saved</div>
              <h3 className="font-display text-base font-bold text-[#24160E]">
                {receiptInvoice.invoiceNumber} · {receiptInvoice.customerName}
              </h3>
              <div className="text-xs text-[#7A6658]">
                {receiptInvoice.createdAtLabel} · Paid via {receiptInvoice.paymentMethod}
              </div>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E7E2DC] px-3 py-1.5 text-xs font-medium text-[#24160E] hover:bg-[#FAF8F5]"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Receipt
              </button>
              <button
                type="button"
                onClick={() => setReceiptInvoice(null)}
                className="rounded-md bg-[#3B2314] px-3 py-1.5 text-xs font-medium text-white"
              >
                Close
              </button>
            </div>
          </div>
          <div className="mt-3 divide-y divide-[#EFEAE4] text-xs">
            {receiptInvoice.items.map((it, idx) => (
              <div key={idx} className="flex justify-between py-2">
                <div>
                  <span className="font-medium text-[#24160E]">{it.name}</span>
                  <span className="ml-2 text-[#7A6658]">({it.detail})</span>
                </div>
                <span className="font-mono-tabular font-semibold">{formatINR(it.amount)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-end gap-6 border-t border-[#E7E2DC] pt-3 font-mono-tabular text-xs">
            <span>Subtotal: {formatINR(receiptInvoice.subtotal)}</span>
            <span>GST: {formatINR(receiptInvoice.taxAmount)}</span>
            <span className="font-bold text-[#24160E]">Total: {formatINR(receiptInvoice.totalAmount)}</span>
          </div>
        </div>
      )}

      {/* Daily Sweet Billing History */}
      <div className="rounded-lg border border-[#E7E2DC] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-[#24160E]">
            Recent Sweet Counter Invoices (Today)
          </h3>
          <div className="font-mono-tabular text-xs font-semibold text-[#15803D]">
            Branch Sweet Sales Today: {formatINR(dailySweetTotal)}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E2DC] text-[#7A6658]">
                <th className="py-2 pr-3 font-medium">Invoice #</th>
                <th className="py-2 pr-3 font-medium">Time</th>
                <th className="py-2 pr-3 font-medium">Items</th>
                <th className="py-2 pr-3 font-medium">Mode</th>
                <th className="py-2 pr-3 font-medium text-right">Amount</th>
                <th className="py-2 font-medium text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE4]">
              {branchSweetInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#FAF8F5]">
                  <td className="py-2 pr-3 font-mono-tabular font-medium text-[#24160E]">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-2 pr-3 font-mono-tabular text-[#6B5749]">
                    {inv.createdAtLabel}
                  </td>
                  <td className="py-2 pr-3 text-[#24160E]">
                    {inv.items.map((x) => `${x.name} (${x.quantityLabel})`).join(', ')}
                  </td>
                  <td className="py-2 pr-3 text-[#6B5749]">{inv.paymentMethod}</td>
                  <td className="py-2 pr-3 text-right font-mono-tabular font-semibold text-[#24160E]">
                    {formatINR(inv.totalAmount)}
                  </td>
                  <td className="py-2 text-right text-[11px] text-[#7A6658]">
                    {inv.isSimulated ? 'Simulated' : 'Actual POS'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
