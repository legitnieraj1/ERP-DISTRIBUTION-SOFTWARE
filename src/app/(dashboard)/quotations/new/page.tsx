'use client';
import { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, Trash2, Search, Package } from 'lucide-react';
import { useStore, getNextQuotationNumber, getStockLevel } from '@/lib/store';
import { applyPricingEngine, buildInvoiceItem, calcInvoiceTotals, isInterState } from '@/lib/pricing';
import { Button } from '@/components/ui/button';
import { Input, SelectInput } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, formatDate, generateId, today, daysFromNow } from '@/lib/utils';
import type { InvoiceItem, InvoiceType } from '@/types';

export default function NewQuotationPage() {
  const { state, dispatch } = useStore();
  const router = useRouter();
  const toast = useToast();

  const [dealerId, setDealerId] = useState('');
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('gst');
  const [quoteDate, setQuoteDate] = useState(today());
  const [validUntil, setValidUntil] = useState(daysFromNow(15));
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [notes, setNotes] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [saving, setSaving] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const dealer = state.dealers.find(d => d.id === dealerId);
  const interstate = dealer ? isInterState(dealer.state_code, state.settings.state_code) : false;

  useEffect(() => {
    if (dealer) setInvoiceType(dealer.gst_number ? 'gst' : 'non_gst');
  }, [dealer]);

  const filteredProducts = useMemo(() => {
    if (!productSearch) return state.products.filter(p => p.active).slice(0, 8);
    const q = productSearch.toLowerCase();
    return state.products.filter(p => p.active && (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))).slice(0, 10);
  }, [state.products, productSearch]);

  function addProduct(productId: string) {
    if (!dealer) return;
    const product = state.products.find(p => p.id === productId);
    if (!product) return;

    const existingIdx = items.findIndex(i => i.product_id === productId);
    if (existingIdx >= 0) {
      updateItemQty(existingIdx, items[existingIdx].qty + 1);
      setProductSearch('');
      setShowDropdown(false);
      return;
    }

    const batch = state.batches
      .filter(b => b.product_id === productId && b.qty_remaining > 0)
      .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))[0];

    const priceResult = applyPricingEngine(state, product, dealer, 1);
    const item = buildInvoiceItem(productId, batch?.id || '', 1, priceResult);
    setItems(prev => [...prev, item]);
    setProductSearch('');
    setShowDropdown(false);
  }

  function updateItemQty(idx: number, qty: number) {
    if (!dealer) return;
    if (qty <= 0) { setItems(prev => prev.filter((_, i) => i !== idx)); return; }
    setItems(prev => {
      const updated = [...prev];
      const product = state.products.find(p => p.id === updated[idx].product_id);
      if (!product) return prev;
      const priceResult = applyPricingEngine(state, product, dealer, qty);
      updated[idx] = buildInvoiceItem(updated[idx].product_id, updated[idx].batch_id, qty, priceResult);
      return updated;
    });
  }

  const totals = useMemo(() => calcInvoiceTotals(items), [items]);

  async function saveQuotation() {
    if (!dealer || items.length === 0) return;
    setSaving(true);

    const qNumber = getNextQuotationNumber(state);
    const quotation = {
      id: generateId(),
      dealer_id: dealerId,
      quotation_number: qNumber,
      date: quoteDate,
      valid_until: validUntil,
      type: invoiceType,
      is_interstate: interstate,
      status: 'draft' as const,
      items,
      subtotal: totals.subtotal,
      tax_amount: totals.tax_amount,
      total: totals.total,
      notes,
      salesman_id: state.currentUser?.id || '',
      converted_invoice_id: '',
    };

    dispatch({ type: 'ADD_QUOTATION', payload: quotation });
    toast(`Quotation ${qNumber} created!`, 'success');
    router.push(`/quotations/${quotation.id}`);
    setSaving(false);
  }

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()}><ArrowLeft size={16} /></Button>
        <div>
          <h1 className="text-xl font-bold">New Quotation</h1>
          <p className="text-xs text-[#64748B]">{getNextQuotationNumber(state)}</p>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Quotation Details</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <SelectInput
              label="Dealer *"
              value={dealerId}
              onChange={e => setDealerId(e.target.value)}
              options={state.dealers.filter(d => d.active).map(d => ({ value: d.id, label: `${d.name} — ${d.phone}` }))}
              placeholder="Select dealer"
            />
            <SelectInput
              label="Type"
              value={invoiceType}
              onChange={e => setInvoiceType(e.target.value as InvoiceType)}
              options={[{ value: 'gst', label: 'GST Quotation' }, { value: 'non_gst', label: 'Non-GST' }]}
            />
            <Input label="Quotation Date" type="date" value={quoteDate} onChange={e => setQuoteDate(e.target.value)} />
            <Input label="Valid Until *" type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} />
          </div>

          {dealer && (
            <div className="bg-[#F8FAFC] rounded-xl p-4 grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              <div><p className="text-xs text-[#64748B]">Phone</p><p className="font-medium">{dealer.phone}</p></div>
              <div><p className="text-xs text-[#64748B]">Region</p><p className="font-medium">{dealer.region}</p></div>
              <div><p className="text-xs text-[#64748B]">Discount</p><p className="font-medium">{dealer.discount_pct}%</p></div>
            </div>
          )}

          {interstate && dealer && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-800 text-sm">
              Inter-State Supply — IGST will apply
            </div>
          )}
        </CardContent>
      </Card>

      {/* Products */}
      <Card>
        <CardHeader><CardTitle>Products</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Input
              ref={searchRef}
              placeholder="Search product by name or SKU…"
              value={productSearch}
              onChange={e => { setProductSearch(e.target.value); setShowDropdown(true); }}
              onFocus={() => setShowDropdown(true)}
              onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
              leftIcon={<Search size={14} />}
              disabled={!dealerId}
            />
            {showDropdown && filteredProducts.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-[#E2E8F0] rounded-lg shadow-lg z-20 overflow-hidden">
                {filteredProducts.map(p => {
                  const stock = getStockLevel(state, p.id);
                  const priceResult = dealer ? applyPricingEngine(state, p, dealer, 1) : null;
                  return (
                    <button key={p.id} onMouseDown={() => addProduct(p.id)} className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#F8FAFC] text-left">
                      <div>
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-[#64748B]">{p.sku} · Stock: {stock}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold">{priceResult ? formatCurrency(priceResult.unit_price) : formatCurrency(p.selling_price)}</p>
                        {priceResult?.applied_rule && priceResult.applied_rule !== 'Standard Price' && (
                          <p className="text-xs text-[#F59E0B]">{priceResult.applied_rule}</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {!dealerId && <p className="text-sm text-[#64748B] text-center py-4">Select a dealer first to see pricing</p>}

          {items.length > 0 && (
            <Table>
              <Thead>
                <Tr>
                  <Th>Product</Th><Th>Qty</Th><Th>Unit Price</Th><Th>Disc%</Th>
                  <Th>Rule</Th><Th>Subtotal</Th><Th>{interstate ? 'IGST' : 'GST'}</Th><Th>Total</Th><Th></Th>
                </Tr>
              </Thead>
              <Tbody>
                {items.map((item, idx) => {
                  const prod = state.products.find(p => p.id === item.product_id);
                  return (
                    <Tr key={item.id}>
                      <Td>
                        <p className="font-medium text-sm">{prod?.name}</p>
                        <p className="text-xs text-[#64748B]">{prod?.unit}</p>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-1">
                          <button onClick={() => updateItemQty(idx, item.qty - 1)} className="w-7 h-7 rounded border border-[#E2E8F0] hover:bg-[#F8FAFC] flex items-center justify-center text-sm font-bold">-</button>
                          <input type="number" value={item.qty} onChange={e => updateItemQty(idx, +e.target.value)} className="w-14 text-center h-7 border border-[#E2E8F0] rounded text-sm focus:outline-none focus:ring-1 focus:ring-[#0F172A]" />
                          <button onClick={() => updateItemQty(idx, item.qty + 1)} className="w-7 h-7 rounded border border-[#E2E8F0] hover:bg-[#F8FAFC] flex items-center justify-center text-sm font-bold">+</button>
                        </div>
                      </Td>
                      <Td className="font-bold">{formatCurrency(item.unit_price)}</Td>
                      <Td>{item.discount_pct > 0 ? `${item.discount_pct.toFixed(1)}%` : '—'}</Td>
                      <Td><span className="text-xs text-[#F59E0B] font-medium">{item.applied_rule}</span></Td>
                      <Td>{formatCurrency(item.line_subtotal)}</Td>
                      <Td>{item.gst_rate > 0 ? `${formatCurrency(item.line_tax)} (${item.gst_rate}%)` : '—'}</Td>
                      <Td className="font-bold">{formatCurrency(item.line_total)}</Td>
                      <Td>
                        <Button size="icon-sm" variant="ghost" onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))}>
                          <Trash2 size={13} className="text-red-500" />
                        </Button>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          )}

          {items.length === 0 && dealerId && (
            <div className="text-center py-8 text-[#64748B]">
              <Package size={32} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">Search and add products above</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary & Save */}
      {items.length > 0 && (
        <Card>
          <CardContent>
            <div className="mb-4">
              <Input label="Notes (optional)" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Terms, delivery conditions, etc." />
            </div>
            <div className="bg-[#0F172A] text-white rounded-xl p-5 mb-4">
              <div className="space-y-1.5 text-sm mb-3">
                <div className="flex justify-between"><span>Dealer</span><span className="font-semibold">{dealer?.name}</span></div>
                <div className="flex justify-between"><span>Valid until</span><span>{formatDate(validUntil)}</span></div>
                <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(totals.subtotal)}</span></div>
                <div className="flex justify-between"><span>{interstate ? 'IGST' : 'GST'}</span><span>{formatCurrency(totals.tax_amount)}</span></div>
                <div className="flex justify-between text-lg font-bold pt-2 border-t border-white/20">
                  <span>TOTAL</span><span>{formatCurrency(totals.total)}</span>
                </div>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => router.back()}>Cancel</Button>
              <Button variant="accent" size="lg" loading={saving} onClick={saveQuotation} disabled={!dealerId || items.length === 0}>
                Save Quotation
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
