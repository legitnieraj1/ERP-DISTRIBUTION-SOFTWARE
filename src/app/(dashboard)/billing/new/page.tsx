'use client';
import { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Plus, Trash2, Search, Package, MessageCircle, UserPlus, Users, User, ChevronRight, Phone, MapPin } from 'lucide-react';
import { useStore, getDealerOutstanding, getStockLevel, getNextInvoiceNumber } from '@/lib/store';
import { applyPricingEngine, buildInvoiceItem, calcInvoiceTotals, isInterState, detectCombo } from '@/lib/pricing';
import { Button } from '@/components/ui/button';
import { Input, SelectInput } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td } from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, generateId, today } from '@/lib/utils';
import type { InvoiceItem, InvoicePayment, PaymentMode, Dealer, PaymentTerms } from '@/types';
import { generateInvoicePDF, shareInvoiceWhatsApp } from '@/lib/export';

interface PaymentRow {
  mode: PaymentMode;
  amount: string;
  reference: string;
}

interface QuickDealerForm {
  name: string;
  phone: string;
  address: string;
  gst_number: string;
  state_code: string;
  payment_terms: PaymentTerms;
  credit_limit: number;
  discount_pct: number;
}

export default function NewInvoicePage() {
  const { state, dispatch } = useStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const prefillDealer = searchParams.get('dealer') || '';

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [customerMode, setCustomerMode] = useState<'dealer' | 'walkin'>('dealer');
  const [dealerId, setDealerId] = useState(prefillDealer);
  const [dealerSearch, setDealerSearch] = useState('');
  const [showDealerDropdown, setShowDealerDropdown] = useState(false);
  const [invoiceType, setInvoiceType] = useState<'gst' | 'non_gst'>('gst');
  const [invoiceDate, setInvoiceDate] = useState(today());
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([{ mode: 'cash', amount: '', reference: '' }]);
  const [notes, setNotes] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createdInvoice, setCreatedInvoice] = useState<null | Parameters<typeof shareInvoiceWhatsApp>[1]>(null);

  // Walk-in customer
  const [walkinName, setWalkinName] = useState('');
  const [walkinPhone, setWalkinPhone] = useState('');

  // Add new dealer dialog
  const [showAddDealer, setShowAddDealer] = useState(false);
  const [quickDealer, setQuickDealer] = useState<QuickDealerForm>({
    name: '', phone: '', address: '', gst_number: '', state_code: state.settings.state_code,
    payment_terms: 'cash', credit_limit: 0, discount_pct: 0,
  });

  const searchRef = useRef<HTMLInputElement>(null);
  const dealerSearchRef = useRef<HTMLInputElement>(null);

  const dealer = state.dealers.find(d => d.id === dealerId);
  const outstanding = dealer ? getDealerOutstanding(state, dealer.id) : 0;
  const creditBlocked = dealer && state.settings.credit_block === 'hard' && outstanding >= dealer.credit_limit;
  const interstate = dealer ? isInterState(dealer.state_code, state.settings.state_code) : false;

  // Dealer search filter
  const filteredDealers = useMemo(() => {
    const q = dealerSearch.toLowerCase().trim();
    return state.dealers
      .filter(d => d.active && (!q || d.name.toLowerCase().includes(q) || d.phone.includes(q)))
      .slice(0, 8);
  }, [state.dealers, dealerSearch]);

  useEffect(() => {
    if (dealer) {
      setInvoiceType(dealer.gst_number ? 'gst' : 'non_gst');
      setDealerSearch(dealer.name);
    }
  }, [dealer]);

  // Set dealer search text from prefill
  useEffect(() => {
    if (prefillDealer) {
      const d = state.dealers.find(d => d.id === prefillDealer);
      if (d) setDealerSearch(d.name);
    }
  }, []);

  const filteredProducts = useMemo(() => {
    if (!productSearch) return state.products.filter(p => p.active).slice(0, 8);
    const q = productSearch.toLowerCase();
    return state.products.filter(p => p.active && (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))).slice(0, 10);
  }, [state.products, productSearch]);

  const comboMatch = useMemo(() => {
    if (items.length === 0) return null;
    return detectCombo(state, items.map(i => ({ product_id: i.product_id, qty: i.qty })));
  }, [state, items]);

  function selectDealer(d: Dealer) {
    setDealerId(d.id);
    setDealerSearch(d.name);
    setShowDealerDropdown(false);
  }

  function addNewDealerFromDialog() {
    if (!quickDealer.name) return;
    const newDealer: Dealer = {
      id: generateId(),
      name: quickDealer.name,
      phone: quickDealer.phone,
      address: quickDealer.address,
      region: '',
      gst_number: quickDealer.gst_number,
      state_code: quickDealer.state_code || state.settings.state_code,
      payment_terms: quickDealer.payment_terms,
      credit_limit: quickDealer.credit_limit,
      discount_pct: quickDealer.discount_pct,
      salesman_id: state.currentUser?.id || '',
      active: true,
      created_at: today(),
    };
    dispatch({ type: 'ADD_DEALER', payload: newDealer });
    selectDealer(newDealer);
    setShowAddDealer(false);
    setQuickDealer({ name: '', phone: '', address: '', gst_number: '', state_code: state.settings.state_code, payment_terms: 'cash', credit_limit: 0, discount_pct: 0 });
    toast(`Dealer "${newDealer.name}" added!`, 'success');
  }

  function getOrCreateWalkinDealer(): Dealer {
    const phone = walkinPhone.trim();
    const name = walkinName.trim();
    // Reuse existing walk-in dealer with same phone if exists
    if (phone) {
      const existing = state.dealers.find(d => d.phone === phone && d.name.startsWith('Walk-in'));
      if (existing) return existing;
    }
    const newDealer: Dealer = {
      id: generateId(),
      name: `Walk-in - ${name || 'Customer'}`,
      phone: phone || '',
      address: '',
      region: '',
      gst_number: '',
      state_code: state.settings.state_code,
      payment_terms: 'cash',
      credit_limit: 0,
      discount_pct: 0,
      salesman_id: state.currentUser?.id || '',
      active: true,
      created_at: today(),
    };
    dispatch({ type: 'ADD_DEALER', payload: newDealer });
    return newDealer;
  }

  const effectiveDealer = useMemo(() => {
    if (customerMode === 'dealer') return dealer || null;
    if (walkinName.trim()) {
      // Return a virtual dealer for pricing calculations
      return {
        id: '__walkin__',
        name: walkinName,
        phone: walkinPhone,
        address: '',
        region: '',
        gst_number: '',
        state_code: state.settings.state_code,
        payment_terms: 'cash' as PaymentTerms,
        credit_limit: 0,
        discount_pct: 0,
        salesman_id: '',
        active: true,
        created_at: today(),
      } as Dealer;
    }
    return null;
  }, [customerMode, dealer, walkinName, walkinPhone, state.settings.state_code]);

  function addProduct(productId: string) {
    if (!effectiveDealer) return;
    const product = state.products.find(p => p.id === productId);
    if (!product) return;

    const existingIdx = items.findIndex(i => i.product_id === productId);
    if (existingIdx >= 0) {
      updateItemQty(existingIdx, items[existingIdx].qty + 1);
      setProductSearch('');
      setShowProductDropdown(false);
      return;
    }

    const batch = state.batches
      .filter(b => b.product_id === productId && b.qty_remaining > 0)
      .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))[0];

    const priceResult = applyPricingEngine(state, product, effectiveDealer, 1);
    const item = buildInvoiceItem(productId, batch?.id || '', 1, priceResult);
    setItems(prev => [...prev, item]);
    setProductSearch('');
    setShowProductDropdown(false);
  }

  function updateItemQty(idx: number, qty: number) {
    if (!effectiveDealer) return;
    if (qty <= 0) { removeItem(idx); return; }
    setItems(prev => {
      const updated = [...prev];
      const product = state.products.find(p => p.id === updated[idx].product_id);
      if (!product) return prev;
      const priceResult = applyPricingEngine(state, product, effectiveDealer, qty);
      updated[idx] = buildInvoiceItem(updated[idx].product_id, updated[idx].batch_id, qty, priceResult);
      return updated;
    });
  }

  function removeItem(idx: number) {
    setItems(prev => prev.filter((_, i) => i !== idx));
  }

  const totals = useMemo(() => calcInvoiceTotals(items), [items]);

  const paymentTotal = useMemo(() =>
    payments.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0),
    [payments]
  );

  const remaining = totals.total - paymentTotal;

  function addPaymentRow() {
    setPayments(prev => [...prev, { mode: 'cash', amount: '', reference: '' }]);
  }

  function removePaymentRow(idx: number) {
    setPayments(prev => prev.filter((_, i) => i !== idx));
  }

  function updatePayment(idx: number, field: keyof PaymentRow, value: string) {
    setPayments(prev => prev.map((p, i) => i === idx ? { ...p, [field]: value } : p));
  }

  function setFullAmountOnMode(idx: number) {
    const alreadyAllocated = payments.reduce((s, p, i) => i !== idx ? s + (parseFloat(p.amount) || 0) : s, 0);
    const rem = Math.max(0, totals.total - alreadyAllocated);
    updatePayment(idx, 'amount', rem.toFixed(2));
  }

  function canProceedStep1() {
    if (customerMode === 'dealer') return !!dealerId;
    return !!walkinName.trim();
  }

  async function confirmInvoice() {
    setSaving(true);

    let activeDealerId = dealerId;
    if (customerMode === 'walkin') {
      const wd = getOrCreateWalkinDealer();
      activeDealerId = wd.id;
    }

    if (!activeDealerId || items.length === 0) { setSaving(false); return; }

    const invoiceNumber = getNextInvoiceNumber(state);
    const invoicePayments: InvoicePayment[] = payments
      .filter(p => parseFloat(p.amount) > 0)
      .map(p => ({ mode: p.mode, amount: parseFloat(p.amount), reference: p.reference }));

    if (invoicePayments.length === 0) {
      invoicePayments.push({ mode: 'credit', amount: totals.total, reference: '' });
    }

    const invoice = {
      id: generateId(),
      dealer_id: activeDealerId,
      invoice_number: invoiceNumber,
      date: invoiceDate,
      type: customerMode === 'walkin' ? 'non_gst' as const : invoiceType,
      is_interstate: interstate,
      status: 'confirmed' as const,
      items,
      payments: invoicePayments,
      subtotal: totals.subtotal,
      tax_amount: totals.tax_amount,
      total: totals.total,
      cancel_reason: '',
      notes,
      salesman_id: state.currentUser?.id || '',
    };

    dispatch({ type: 'ADD_INVOICE', payload: invoice });

    items.forEach(item => {
      if (item.batch_id) {
        const batch = state.batches.find(b => b.id === item.batch_id);
        if (batch) {
          dispatch({ type: 'UPDATE_BATCH', payload: { ...batch, qty_remaining: Math.max(0, batch.qty_remaining - item.qty) } });
        }
      }
      const warehouseId = state.batches.find(b => b.id === item.batch_id)?.warehouse_id || '';
      dispatch({
        type: 'ADD_STOCK_ENTRY',
        payload: {
          id: generateId(), product_id: item.product_id, batch_id: item.batch_id,
          warehouse_id: warehouseId, type: 'sale', qty: item.qty,
          reference_id: invoice.id, date: invoiceDate, notes: ''
        }
      });
    });

    invoicePayments.forEach(p => {
      if (p.mode !== 'credit') {
        dispatch({
          type: 'ADD_PAYMENT',
          payload: { id: generateId(), invoice_id: invoice.id, dealer_id: activeDealerId, date: invoiceDate, amount: p.amount, mode: p.mode, reference: p.reference }
        });
      }
    });

    toast(`Invoice ${invoiceNumber} created!`, 'success');
    setCreatedInvoice(invoice);

    try {
      await generateInvoicePDF(state, invoice);
    } catch {
      // PDF may fail in some environments
    }

    setSaving(false);
  }

  const steps = [
    { n: 1, label: 'Customer' },
    { n: 2, label: 'Products' },
    { n: 3, label: 'Payment' },
  ];

  if (createdInvoice) {
    return (
      <div className="max-w-lg mx-auto space-y-5 pt-10">
        <div className="bg-green-50 border-2 border-green-300 rounded-2xl p-8 text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-4xl">✅</span>
          </div>
          <h2 className="text-2xl font-bold text-green-800 mb-1">Bill Ready!</h2>
          <p className="text-green-700 font-mono text-sm">{createdInvoice.invoice_number}</p>
          <p className="text-green-600 text-3xl font-bold mt-2">{formatCurrency(createdInvoice.total)}</p>
        </div>
        <div className="flex flex-col gap-3">
          <Button
            className="w-full text-base py-4 h-auto"
            onClick={() => shareInvoiceWhatsApp(state, createdInvoice)}
          >
            <MessageCircle size={20} /> 📱 Send on WhatsApp
          </Button>
          <Button variant="outline" className="w-full text-base py-4 h-auto" onClick={() => router.push(`/billing/${createdInvoice.id}`)}>
            👁️ View Bill
          </Button>
          <Button variant="ghost" className="w-full text-base py-3 h-auto" onClick={() => router.push('/billing/new')}>
            ➕ Make Another Bill
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()}><ArrowLeft size={16} /></Button>
        <div>
          <h1 className="text-xl font-bold">New Bill / Invoice</h1>
          <p className="text-xs text-[#64748B]">{getNextInvoiceNumber(state)}</p>
        </div>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-0">
        {steps.map((s, i) => (
          <div key={s.n} className="flex items-center">
            <div
              className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer ${step === s.n ? 'bg-[#0F172A] text-white' : step > s.n ? 'text-green-600' : 'text-[#64748B]'}`}
              onClick={() => step > s.n && setStep(s.n as 1 | 2 | 3)}
            >
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${step === s.n ? 'bg-white text-[#0F172A]' : step > s.n ? 'bg-green-500 text-white' : 'bg-[#E2E8F0] text-[#64748B]'}`}>
                {step > s.n ? '✓' : s.n}
              </span>
              <span className="text-sm font-semibold hidden sm:block">{s.label}</span>
            </div>
            {i < steps.length - 1 && <div className="w-8 h-px bg-[#E2E8F0] mx-1" />}
          </div>
        ))}
      </div>

      {/* ── Step 1: Customer Selection ── */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Step 1 — Who are you selling to?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Customer type selector — big buttons */}
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => { setCustomerMode('dealer'); setItems([]); }}
                className={`relative flex flex-col items-center gap-3 p-5 rounded-2xl border-2 text-center transition-all ${customerMode === 'dealer' ? 'border-[#0F172A] bg-[#0F172A] text-white shadow-lg' : 'border-[#E2E8F0] hover:border-[#94A3B8] bg-white text-[#0F172A]'}`}
              >
                <Users size={32} className={customerMode === 'dealer' ? 'text-white' : 'text-[#475569]'} />
                <div>
                  <p className="text-base font-bold">Regular Dealer</p>
                  <p className={`text-xs mt-0.5 ${customerMode === 'dealer' ? 'text-white/70' : 'text-[#64748B]'}`}>Shop, Hotel, Wholesaler</p>
                </div>
                {customerMode === 'dealer' && <span className="absolute top-3 right-3 text-green-400 text-lg">✓</span>}
              </button>

              <button
                onClick={() => { setCustomerMode('walkin'); setDealerId(''); setItems([]); }}
                className={`relative flex flex-col items-center gap-3 p-5 rounded-2xl border-2 text-center transition-all ${customerMode === 'walkin' ? 'border-amber-500 bg-amber-500 text-white shadow-lg' : 'border-[#E2E8F0] hover:border-[#94A3B8] bg-white text-[#0F172A]'}`}
              >
                <User size={32} className={customerMode === 'walkin' ? 'text-white' : 'text-[#475569]'} />
                <div>
                  <p className="text-base font-bold">Small / Walk-in Customer</p>
                  <p className={`text-xs mt-0.5 ${customerMode === 'walkin' ? 'text-white/70' : 'text-[#64748B]'}`}>Cash sale, no account needed</p>
                </div>
                {customerMode === 'walkin' && <span className="absolute top-3 right-3 text-white text-lg">✓</span>}
              </button>
            </div>

            {/* Regular Dealer search */}
            {customerMode === 'dealer' && (
              <div className="space-y-4">
                <div className="relative">
                  <label className="block text-sm font-semibold text-[#0F172A] mb-1.5">🔍 Search Dealer by Name or Phone</label>
                  <div className="relative">
                    <input
                      ref={dealerSearchRef}
                      type="text"
                      className="w-full px-4 py-3 pl-10 text-base border-2 border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0F172A] bg-white"
                      placeholder="Type dealer name or phone number..."
                      value={dealerSearch}
                      onChange={e => { setDealerSearch(e.target.value); setDealerId(''); setShowDealerDropdown(true); }}
                      onFocus={() => setShowDealerDropdown(true)}
                      onBlur={() => setTimeout(() => setShowDealerDropdown(false), 200)}
                    />
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                    {dealerId && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500 text-lg">✓</span>}
                  </div>

                  {showDealerDropdown && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border-2 border-[#E2E8F0] rounded-xl shadow-xl z-30 overflow-hidden">
                      {filteredDealers.map(d => (
                        <button
                          key={d.id}
                          onMouseDown={() => selectDealer(d)}
                          className={`w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#F1F5F9] text-left border-b border-[#F1F5F9] last:border-0 ${dealerId === d.id ? 'bg-green-50' : ''}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-[#0F172A] flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                              {d.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-[#0F172A]">{d.name}</p>
                              <p className="text-xs text-[#64748B] flex items-center gap-1"><Phone size={10} /> {d.phone} {d.region && `· ${d.region}`}</p>
                            </div>
                          </div>
                          <div className="text-right text-xs text-[#64748B]">
                            {d.payment_terms.replace('_', ' ')}
                          </div>
                        </button>
                      ))}

                      {filteredDealers.length === 0 && (
                        <div className="px-4 py-4 text-sm text-[#64748B] text-center">
                          No dealers found for &ldquo;{dealerSearch}&rdquo;
                        </div>
                      )}

                      {/* Add new dealer option */}
                      <button
                        onMouseDown={() => {
                          setShowDealerDropdown(false);
                          setQuickDealer(f => ({ ...f, name: dealerSearch, phone: '' }));
                          setShowAddDealer(true);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3.5 bg-[#F8FAFC] hover:bg-[#EFF6FF] border-t-2 border-[#E2E8F0] text-[#0F172A] font-semibold"
                      >
                        <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center">
                          <UserPlus size={16} className="text-blue-600" />
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-bold text-blue-700">➕ Add New Dealer</p>
                          <p className="text-xs text-[#64748B]">Register a new dealer account</p>
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* Selected dealer info */}
                {dealer && (
                  <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-green-700 uppercase tracking-wide mb-2">✓ Selected Dealer</p>
                    <p className="text-base font-bold text-[#0F172A]">{dealer.name}</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
                      <div className="bg-white rounded-lg p-2.5 text-center">
                        <p className="text-xs text-[#64748B]">Phone</p>
                        <p className="text-sm font-semibold">{dealer.phone || '—'}</p>
                      </div>
                      <div className="bg-white rounded-lg p-2.5 text-center">
                        <p className="text-xs text-[#64748B]">Payment</p>
                        <p className="text-sm font-semibold">{dealer.payment_terms.replace('_', ' ')}</p>
                      </div>
                      <div className="bg-white rounded-lg p-2.5 text-center">
                        <p className="text-xs text-[#64748B]">Discount</p>
                        <p className="text-sm font-semibold text-green-700">{dealer.discount_pct}% off</p>
                      </div>
                      <div className="bg-white rounded-lg p-2.5 text-center">
                        <p className="text-xs text-[#64748B]">Due Amount</p>
                        <p className={`text-sm font-bold ${outstanding > 0 ? 'text-red-600' : 'text-green-600'}`}>{formatCurrency(outstanding)}</p>
                      </div>
                    </div>
                  </div>
                )}

                {interstate && dealer && (
                  <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-3 text-amber-800 text-sm font-semibold flex items-center gap-2">
                    ⚠️ Inter-State Sale — IGST applies
                  </div>
                )}

                {creditBlocked && (
                  <div className="bg-red-50 border-2 border-red-300 rounded-xl p-3 text-red-700 text-sm font-bold flex items-center gap-2">
                    🚫 Credit limit crossed — Cannot sell on credit
                  </div>
                )}

                {/* Invoice settings row */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <SelectInput
                    label="Bill Type"
                    value={invoiceType}
                    onChange={e => setInvoiceType(e.target.value as 'gst' | 'non_gst')}
                    options={[{ value: 'gst', label: '📋 GST Invoice (with Tax)' }, { value: 'non_gst', label: '📄 Simple Bill (no GST)' }]}
                  />
                  <Input label="Bill Date" type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} />
                </div>
              </div>
            )}

            {/* Walk-in customer */}
            {customerMode === 'walkin' && (
              <div className="space-y-4">
                <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4">
                  <p className="text-sm font-semibold text-amber-800 mb-3">👤 Customer Details (Cash Sale)</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-[#0F172A] mb-1.5">Customer Name *</label>
                      <input
                        type="text"
                        className="w-full px-4 py-3 text-base border-2 border-[#E2E8F0] rounded-xl focus:outline-none focus:border-amber-500 bg-white"
                        placeholder="Enter customer name..."
                        value={walkinName}
                        onChange={e => setWalkinName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-[#0F172A] mb-1.5">Phone (optional)</label>
                      <input
                        type="tel"
                        className="w-full px-4 py-3 text-base border-2 border-[#E2E8F0] rounded-xl focus:outline-none focus:border-amber-500 bg-white"
                        placeholder="Mobile number..."
                        value={walkinPhone}
                        onChange={e => setWalkinPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input label="Bill Date" type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} />
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-blue-800 text-sm">
                  💡 Cash sale — payment collected upfront. No GST invoice.
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button
                variant="accent"
                className="text-base px-8 py-3 h-auto font-bold"
                onClick={() => setStep(2)}
                disabled={!canProceedStep1()}
              >
                Next: Add Products <ChevronRight size={18} />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Step 2: Products ── */}
      {step === 2 && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Step 2 — Add Products</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {comboMatch && (
                <div className="bg-green-50 border-2 border-green-200 rounded-xl p-3 text-green-800 text-sm font-bold">
                  🎉 Combo offer active: <strong>{comboMatch.rule_name}</strong> — {comboMatch.discount_pct}% off!
                </div>
              )}

              {/* Product search */}
              <div className="relative">
                <label className="block text-sm font-semibold text-[#0F172A] mb-1.5">🔍 Search & Add Products</label>
                <input
                  ref={searchRef}
                  type="text"
                  className="w-full px-4 py-3 pl-10 text-base border-2 border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0F172A] bg-white"
                  placeholder="Search product name or code..."
                  value={productSearch}
                  onChange={e => { setProductSearch(e.target.value); setShowProductDropdown(true); }}
                  onFocus={() => setShowProductDropdown(true)}
                  onBlur={() => setTimeout(() => setShowProductDropdown(false), 200)}
                  autoFocus
                />
                <Search size={16} className="absolute left-3 top-[calc(50%+0.75rem)] -translate-y-1/2 text-[#94A3B8]" />
                {showProductDropdown && filteredProducts.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border-2 border-[#E2E8F0] rounded-xl shadow-xl z-20 overflow-hidden">
                    {filteredProducts.map(p => {
                      const stock = getStockLevel(state, p.id);
                      const priceResult = effectiveDealer ? applyPricingEngine(state, p, effectiveDealer, 1) : null;
                      return (
                        <button
                          key={p.id}
                          onMouseDown={() => addProduct(p.id)}
                          className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#F1F5F9] text-left border-b border-[#F1F5F9] last:border-0"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-[#F1F5F9] flex items-center justify-center">
                              <Package size={16} className="text-[#475569]" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-[#0F172A]">{p.name}</p>
                              <p className="text-xs text-[#64748B]">{p.sku} · {p.unit} · Stock: {stock} {stock === 0 ? '⚠️ OUT' : ''}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-base font-bold text-[#0F172A]">{priceResult ? formatCurrency(priceResult.unit_price) : formatCurrency(p.selling_price)}</p>
                            {priceResult?.applied_rule && priceResult.applied_rule !== 'Standard Price' && (
                              <p className="text-xs text-[#F59E0B] font-medium">{priceResult.applied_rule}</p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Items */}
              {items.length > 0 && (
                <div className="space-y-2">
                  {items.map((item, idx) => {
                    const prod = state.products.find(p => p.id === item.product_id);
                    const stock = getStockLevel(state, item.product_id);
                    return (
                      <div key={item.id} className="flex flex-wrap items-center gap-3 bg-[#F8FAFC] rounded-xl p-3 border border-[#E2E8F0]">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm truncate">{prod?.name}</p>
                          <p className="text-xs text-[#64748B]">{formatCurrency(item.unit_price)} each {item.discount_pct > 0 && `· ${item.discount_pct.toFixed(1)}% off`}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateItemQty(idx, item.qty - 1)}
                            className="w-9 h-9 rounded-xl border-2 border-[#E2E8F0] hover:bg-white flex items-center justify-center text-base font-bold bg-white"
                          >-</button>
                          <span className="w-10 text-center font-bold text-base">{item.qty}</span>
                          <button
                            onClick={() => updateItemQty(idx, item.qty + 1)}
                            className="w-9 h-9 rounded-xl border-2 border-[#E2E8F0] hover:bg-white flex items-center justify-center text-base font-bold bg-white"
                          >+</button>
                        </div>
                        <div className="text-right min-w-[80px]">
                          <p className="font-bold text-base text-[#0F172A]">{formatCurrency(item.line_total)}</p>
                          {item.qty > stock && <p className="text-xs text-red-500">Low stock!</p>}
                        </div>
                        <Button size="icon-sm" variant="ghost" onClick={() => removeItem(idx)}>
                          <Trash2 size={14} className="text-red-500" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}

              {items.length === 0 && (
                <div className="text-center py-12 text-[#94A3B8] bg-[#F8FAFC] rounded-xl border-2 border-dashed border-[#E2E8F0]">
                  <Package size={40} className="mx-auto mb-3 opacity-40" />
                  <p className="text-base font-medium">Search and tap a product to add it</p>
                </div>
              )}
            </CardContent>
          </Card>

          {items.length > 0 && (
            <Card>
              <CardContent className="flex flex-wrap gap-6 items-center justify-between py-4">
                <div className="flex gap-6 text-sm">
                  <div className="text-center">
                    <p className="text-[#64748B] text-xs">Subtotal</p>
                    <p className="font-semibold text-base">{formatCurrency(totals.subtotal)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-[#64748B] text-xs">Tax (GST)</p>
                    <p className="font-semibold text-base">{formatCurrency(totals.tax_amount)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-[#64748B] text-xs font-bold">TOTAL</p>
                    <p className="text-2xl font-bold text-[#0F172A]">{formatCurrency(totals.total)}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => setStep(1)} className="h-auto py-3 px-5">← Back</Button>
                  <Button variant="accent" onClick={() => setStep(3)} disabled={items.length === 0} className="h-auto py-3 px-6 text-base font-bold">
                    Next: Payment <ChevronRight size={16} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ── Step 3: Payment ── */}
      {step === 3 && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-lg">Step 3 — How will they pay?</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {/* Total summary */}
              <div className="bg-[#0F172A] rounded-2xl p-5 grid grid-cols-3 gap-4 text-center text-white">
                <div>
                  <p className="text-white/60 text-xs">Bill Total</p>
                  <p className="text-xl font-bold">{formatCurrency(totals.total)}</p>
                </div>
                <div>
                  <p className="text-white/60 text-xs">Paid</p>
                  <p className="text-xl font-bold text-green-400">{formatCurrency(paymentTotal)}</p>
                </div>
                <div>
                  <p className="text-white/60 text-xs">Balance</p>
                  <p className={`text-xl font-bold ${remaining > 0 ? 'text-amber-400' : 'text-green-400'}`}>{formatCurrency(remaining)}</p>
                </div>
              </div>

              {/* Payment mode big buttons */}
              <div className="space-y-3">
                {payments.map((p, idx) => (
                  <div key={idx} className="bg-[#F8FAFC] rounded-xl p-4 border border-[#E2E8F0] space-y-3">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {(['cash', 'gpay', 'bank', 'credit'] as PaymentMode[]).map(mode => (
                        <button
                          key={mode}
                          onClick={() => updatePayment(idx, 'mode', mode)}
                          className={`py-3 px-2 rounded-xl text-sm font-bold border-2 transition-all ${p.mode === mode ? 'border-[#0F172A] bg-[#0F172A] text-white' : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#94A3B8]'}`}
                        >
                          {mode === 'cash' && '💵 Cash'}
                          {mode === 'gpay' && '📱 GPay/UPI'}
                          {mode === 'bank' && '🏦 Bank'}
                          {mode === 'credit' && '📒 Credit'}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-end gap-3 flex-wrap">
                      <div className="flex-1 min-w-[140px]">
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Amount (₹)</label>
                        <input
                          type="number"
                          className="w-full px-3 py-2.5 text-base border-2 border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0F172A] bg-white font-bold"
                          value={p.amount}
                          onChange={e => updatePayment(idx, 'amount', e.target.value)}
                          placeholder="0.00"
                        />
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => setFullAmountOnMode(idx)} className="text-xs text-blue-600 font-bold mb-0.5 whitespace-nowrap">
                        Full Amount
                      </Button>
                      {(p.mode === 'gpay' || p.mode === 'bank') && (
                        <div className="flex-1 min-w-[160px]">
                          <label className="block text-xs font-semibold text-[#64748B] mb-1">Reference / UTR No.</label>
                          <input
                            type="text"
                            className="w-full px-3 py-2.5 text-sm border-2 border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0F172A] bg-white"
                            value={p.reference}
                            onChange={e => updatePayment(idx, 'reference', e.target.value)}
                            placeholder="Transaction ID"
                          />
                        </div>
                      )}
                      {p.mode === 'gpay' && state.settings.upi_id && (
                        <div className="text-xs text-[#64748B] pb-2 font-medium">UPI: {state.settings.upi_id}</div>
                      )}
                      {payments.length > 1 && (
                        <Button size="icon-sm" variant="ghost" onClick={() => removePaymentRow(idx)} className="mb-0.5">
                          <Trash2 size={14} className="text-red-500" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}

                <Button variant="outline" size="sm" onClick={addPaymentRow} className="font-semibold">
                  <Plus size={14} /> Split Payment (2 modes)
                </Button>
              </div>

              {remaining > 0.01 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-800 text-sm font-semibold">
                  ⚠️ {formatCurrency(remaining)} not paid — will go to credit (customer owes you)
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4 py-4">
              <Input label="Notes (optional)" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Special instructions, remarks..." />

              {/* Final summary */}
              <div className="bg-[#0F172A] text-white rounded-2xl p-5">
                <p className="text-white/60 text-xs font-semibold uppercase tracking-wide mb-3">Bill Summary</p>
                <div className="space-y-2 text-sm mb-3">
                  <div className="flex justify-between">
                    <span className="text-white/70">Customer</span>
                    <span className="font-bold">{customerMode === 'walkin' ? (walkinName || 'Walk-in Customer') : dealer?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/70">Products</span>
                    <span>{items.length} items</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/70">Subtotal</span>
                    <span>{formatCurrency(totals.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/70">GST Tax</span>
                    <span>{formatCurrency(totals.tax_amount)}</span>
                  </div>
                  <div className="flex justify-between text-xl font-bold pt-2 border-t border-white/20">
                    <span>TOTAL</span>
                    <span>{formatCurrency(totals.total)}</span>
                  </div>
                </div>
                <div className="space-y-1 text-xs text-white/60 border-t border-white/10 pt-2">
                  {payments.filter(p => parseFloat(p.amount) > 0).map((p, i) => (
                    <div key={i} className="flex justify-between">
                      <span>{p.mode === 'cash' ? '💵 Cash' : p.mode === 'gpay' ? '📱 GPay' : p.mode === 'bank' ? '🏦 Bank' : '📒 Credit'}</span>
                      <span className="font-medium">{formatCurrency(parseFloat(p.amount))}</span>
                    </div>
                  ))}
                  {remaining > 0.01 && <div className="flex justify-between"><span>📒 Credit</span><span>{formatCurrency(remaining)}</span></div>}
                </div>
              </div>

              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setStep(2)} className="py-3 px-5 h-auto">← Back</Button>
                <Button
                  variant="accent"
                  className="text-base px-8 py-4 h-auto font-bold"
                  loading={saving}
                  onClick={confirmInvoice}
                  disabled={items.length === 0}
                >
                  ✅ Confirm & Generate Bill
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Add New Dealer Dialog ── */}
      <Dialog open={showAddDealer} onClose={() => setShowAddDealer(false)} title="➕ Add New Dealer" size="md">
        <div className="p-6 space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-blue-800 text-xs font-medium">
            Fill in the dealer details below. Only Name and Phone are required.
          </div>
          <Input
            label="Dealer / Shop Name *"
            value={quickDealer.name}
            onChange={e => setQuickDealer(f => ({ ...f, name: e.target.value }))}
            placeholder="e.g. Ramesh General Store"
          />
          <Input
            label="Phone Number *"
            type="tel"
            value={quickDealer.phone}
            onChange={e => setQuickDealer(f => ({ ...f, phone: e.target.value }))}
            placeholder="10-digit mobile number"
          />
          <Input
            label="Address"
            value={quickDealer.address}
            onChange={e => setQuickDealer(f => ({ ...f, address: e.target.value }))}
            placeholder="Shop address"
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="GST Number (if any)"
              value={quickDealer.gst_number}
              onChange={e => setQuickDealer(f => ({ ...f, gst_number: e.target.value }))}
              placeholder="15-digit GSTIN"
            />
            <SelectInput
              label="Payment Terms"
              value={quickDealer.payment_terms}
              onChange={e => setQuickDealer(f => ({ ...f, payment_terms: e.target.value as PaymentTerms }))}
              options={[
                { value: 'cash', label: '💵 Cash on Delivery' },
                { value: 'credit_7', label: '📒 7-day Credit' },
                { value: 'credit_15', label: '📒 15-day Credit' },
                { value: 'credit_30', label: '📒 30-day Credit' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Credit Limit (₹)"
              type="number"
              value={quickDealer.credit_limit || ''}
              onChange={e => setQuickDealer(f => ({ ...f, credit_limit: +e.target.value }))}
              placeholder="0"
            />
            <Input
              label="Discount %"
              type="number"
              value={quickDealer.discount_pct || ''}
              onChange={e => setQuickDealer(f => ({ ...f, discount_pct: +e.target.value }))}
              placeholder="0"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setShowAddDealer(false)}>Cancel</Button>
          <Button
            size="sm"
            variant="accent"
            onClick={addNewDealerFromDialog}
            disabled={!quickDealer.name}
            className="font-bold"
          >
            <UserPlus size={14} /> Add Dealer & Select
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
