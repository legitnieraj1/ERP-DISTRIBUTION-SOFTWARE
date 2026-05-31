'use client';
import { useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Edit2, Save, X, AlertCircle, Receipt, Phone, MapPin, Building2 } from 'lucide-react';
import { useStore, getDealerOutstanding } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input, SelectInput } from '@/components/ui/input';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td, EmptyState } from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, formatDate, getPaymentTermsLabel, generateId } from '@/lib/utils';
import type { Dealer, DealerPrice } from '@/types';

export default function DealerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { state, dispatch } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'ratecard' | 'orders' | 'ledger'>('profile');
  const [form, setForm] = useState<Dealer | null>(null);
  const [saving, setSaving] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'cash' | 'gpay' | 'bank'>('cash');
  const [payRef, setPayRef] = useState('');
  const [rcPrice, setRcPrice] = useState<Record<string, string>>({});

  const dealer = state.dealers.find(d => d.id === id);
  const outstanding = dealer ? getDealerOutstanding(state, dealer.id) : 0;
  const overLimit = dealer ? outstanding > dealer.credit_limit : false;

  const dealerInvoices = useMemo(() =>
    state.invoices.filter(i => i.dealer_id === id && i.status !== 'cancelled').sort((a, b) => b.date.localeCompare(a.date)),
    [state.invoices, id]
  );

  const dealerPayments = useMemo(() =>
    state.payments.filter(p => p.dealer_id === id).sort((a, b) => b.date.localeCompare(a.date)),
    [state.payments, id]
  );

  const dealerRateCard = useMemo(() =>
    state.dealerPrices.filter(dp => dp.dealer_id === id),
    [state.dealerPrices, id]
  );

  if (!dealer) return (
    <div className="text-center py-20">
      <p className="text-[#64748B]">Dealer not found</p>
      <Link href="/dealers"><Button variant="outline" size="sm" className="mt-4"><ArrowLeft size={14} /> Back</Button></Link>
    </div>
  );

  function startEdit() {
    setForm({ ...dealer! });
    setEditing(true);
  }

  async function saveEdit() {
    if (!form) return;
    setSaving(true);
    await new Promise(r => setTimeout(r, 200));
    dispatch({ type: 'UPDATE_DEALER', payload: form });
    toast('Dealer updated');
    setEditing(false);
    setSaving(false);
  }

  async function recordPayment() {
    const amt = parseFloat(payAmount);
    if (!amt || amt <= 0) return;
    const today = new Date().toISOString().split('T')[0];
    dispatch({
      type: 'ADD_PAYMENT',
      payload: { id: generateId(), invoice_id: '', dealer_id: id!, date: today, amount: amt, mode: payMode, reference: payRef }
    });
    toast('Payment recorded');
    setPayOpen(false);
    setPayAmount('');
    setPayRef('');
  }

  function saveRateCard(productId: string) {
    const price = parseFloat(rcPrice[productId] || '0');
    if (!price) return;
    dispatch({
      type: 'SET_DEALER_PRICE',
      payload: { id: generateId(), dealer_id: id!, product_id: productId, price }
    });
    toast('Rate card updated');
    setRcPrice(prev => ({ ...prev, [productId]: '' }));
  }

  const tabs = [
    { key: 'profile', label: 'Profile' },
    { key: 'ratecard', label: 'Rate Card' },
    { key: 'orders', label: `Orders (${dealerInvoices.length})` },
    { key: 'ledger', label: 'Ledger' },
  ] as const;

  const salesmen = state.users.filter(u => u.role === 'salesman' || u.role === 'admin');

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/dealers"><Button variant="ghost" size="icon"><ArrowLeft size={16} /></Button></Link>
          <div>
            <h1 className="text-xl font-bold">{dealer.name}</h1>
            <div className="flex items-center gap-2 mt-0.5">
              <StatusBadge status={dealer.active ? 'active' : 'inactive'} />
              {dealer.gst_number && <Badge variant="info">GST Registered</Badge>}
              {overLimit && <Badge variant="danger">Over Credit Limit</Badge>}
            </div>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setPayOpen(true)}>Record Payment</Button>
          <Link href={`/billing/new?dealer=${id}`}>
            <Button variant="accent" size="sm"><Receipt size={14} /> New Invoice</Button>
          </Link>
        </div>
      </div>

      {/* Outstanding banner */}
      {outstanding > 0 && (
        <div className={`flex items-center gap-3 px-4 py-3 rounded-xl ${overLimit ? 'bg-red-50 border border-red-200' : 'bg-amber-50 border border-amber-200'}`}>
          <AlertCircle size={16} className={overLimit ? 'text-red-600' : 'text-amber-600'} />
          <div className="flex-1">
            <span className={`text-sm font-semibold ${overLimit ? 'text-red-700' : 'text-amber-700'}`}>
              Outstanding: {formatCurrency(outstanding)}
            </span>
            <span className="text-xs text-[#64748B] ml-2">/ Credit Limit: {formatCurrency(dealer.credit_limit)}</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-[#E2E8F0] flex gap-0">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === t.key ? 'border-[#0F172A] text-[#0F172A]' : 'border-transparent text-[#64748B] hover:text-[#0F172A]'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Profile Information</CardTitle>
            {!editing ? (
              <Button variant="outline" size="sm" onClick={startEdit}><Edit2 size={13} /> Edit</Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditing(false)}><X size={13} /> Cancel</Button>
                <Button size="sm" loading={saving} onClick={saveEdit}><Save size={13} /> Save</Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {!editing ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                {[
                  { label: 'Phone', value: dealer.phone, icon: <Phone size={13} /> },
                  { label: 'Region', value: dealer.region, icon: <MapPin size={13} /> },
                  { label: 'GST Number', value: dealer.gst_number || 'Non-GST', icon: <Building2 size={13} /> },
                  { label: 'Payment Terms', value: getPaymentTermsLabel(dealer.payment_terms) },
                  { label: 'Credit Limit', value: formatCurrency(dealer.credit_limit) },
                  { label: 'Discount', value: `${dealer.discount_pct}%` },
                  { label: 'Address', value: dealer.address },
                  { label: 'Salesman', value: state.users.find(u => u.id === dealer.salesman_id)?.name || '-' },
                ].map(f => (
                  <div key={f.label}>
                    <p className="text-xs text-[#64748B] uppercase tracking-wide flex items-center gap-1">{f.icon}{f.label}</p>
                    <p className="text-sm font-medium mt-0.5">{f.value || '-'}</p>
                  </div>
                ))}
              </div>
            ) : form && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="Name" value={form.name} onChange={e => setForm(f => f && ({ ...f, name: e.target.value }))} />
                <Input label="Phone" value={form.phone} onChange={e => setForm(f => f && ({ ...f, phone: e.target.value }))} />
                <Input label="GST Number" value={form.gst_number} onChange={e => setForm(f => f && ({ ...f, gst_number: e.target.value }))} />
                <Input label="Region" value={form.region} onChange={e => setForm(f => f && ({ ...f, region: e.target.value }))} />
                <div className="md:col-span-2">
                  <Input label="Address" value={form.address} onChange={e => setForm(f => f && ({ ...f, address: e.target.value }))} />
                </div>
                <SelectInput label="Payment Terms" value={form.payment_terms} onChange={e => setForm(f => f && ({ ...f, payment_terms: e.target.value as Dealer['payment_terms'] }))}
                  options={[{ value: 'cash', label: 'Cash' }, { value: 'credit_7', label: 'Credit 7d' }, { value: 'credit_15', label: 'Credit 15d' }, { value: 'credit_30', label: 'Credit 30d' }]} />
                <Input label="Credit Limit (₹)" type="number" value={form.credit_limit} onChange={e => setForm(f => f && ({ ...f, credit_limit: +e.target.value }))} />
                <Input label="Discount %" type="number" value={form.discount_pct} onChange={e => setForm(f => f && ({ ...f, discount_pct: +e.target.value }))} />
                <SelectInput label="Salesman" value={form.salesman_id} onChange={e => setForm(f => f && ({ ...f, salesman_id: e.target.value }))}
                  options={salesmen.map(u => ({ value: u.id, label: u.name }))} placeholder="Select" />
                <div className="flex items-center gap-3">
                  <label className="text-xs font-medium">Active</label>
                  <input type="checkbox" checked={form.active} onChange={e => setForm(f => f && ({ ...f, active: e.target.checked }))} className="w-4 h-4" />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Rate Card Tab */}
      {activeTab === 'ratecard' && (
        <Card>
          <CardHeader><CardTitle>Custom Rate Card</CardTitle></CardHeader>
          <Table>
            <Thead>
              <Tr>
                <Th>Product</Th>
                <Th>Standard Price</Th>
                <Th>Custom Price</Th>
                <Th>Set Price</Th>
              </Tr>
            </Thead>
            <Tbody>
              {state.products.filter(p => p.active).map(prod => {
                const custom = dealerRateCard.find(dp => dp.product_id === prod.id);
                return (
                  <Tr key={prod.id}>
                    <Td>
                      <p className="font-medium">{prod.name}</p>
                      <p className="text-xs text-[#64748B]">{prod.sku}</p>
                    </Td>
                    <Td>{formatCurrency(prod.selling_price)}</Td>
                    <Td>
                      {custom ? <span className="font-bold text-[#F59E0B]">{formatCurrency(custom.price)}</span> : <span className="text-[#64748B]">—</span>}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          placeholder={String(custom?.price || prod.selling_price)}
                          value={rcPrice[prod.id] || ''}
                          onChange={e => setRcPrice(prev => ({ ...prev, [prod.id]: e.target.value }))}
                          className="w-24 h-8 border border-[#E2E8F0] rounded-md px-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                        />
                        <Button size="sm" variant="outline" onClick={() => saveRateCard(prod.id)}>Set</Button>
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Card>
      )}

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <Card>
          <CardHeader><CardTitle>Order History</CardTitle></CardHeader>
          <Table>
            <Thead>
              <Tr><Th>Invoice</Th><Th>Date</Th><Th>Type</Th><Th>Items</Th><Th>Total</Th><Th>Status</Th></Tr>
            </Thead>
            <Tbody>
              {dealerInvoices.length === 0 ? <EmptyState message="No orders yet" /> : dealerInvoices.map(inv => (
                <Tr key={inv.id} onClick={() => router.push(`/billing/${inv.id}`)}>
                  <Td className="font-semibold">{inv.invoice_number}</Td>
                  <Td>{formatDate(inv.date)}</Td>
                  <Td><Badge variant={inv.type === 'gst' ? 'info' : 'outline'}>{inv.type === 'gst' ? 'GST' : 'Non-GST'}</Badge></Td>
                  <Td>{inv.items.length} items</Td>
                  <Td className="font-bold">{formatCurrency(inv.total)}</Td>
                  <Td><StatusBadge status={inv.status} /></Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}

      {/* Ledger Tab */}
      {activeTab === 'ledger' && (
        <Card>
          <CardHeader><CardTitle>Dealer Ledger</CardTitle></CardHeader>
          <Table>
            <Thead>
              <Tr><Th>Date</Th><Th>Description</Th><Th>Debit</Th><Th>Credit</Th><Th>Mode</Th></Tr>
            </Thead>
            <Tbody>
              {[
                ...dealerInvoices.map(i => ({ date: i.date, desc: i.invoice_number, debit: i.total, credit: 0, mode: '' })),
                ...dealerPayments.map(p => ({ date: p.date, desc: `Payment - ${p.reference || p.id.slice(0, 6)}`, debit: 0, credit: p.amount, mode: p.mode })),
              ].sort((a, b) => a.date.localeCompare(b.date)).map((row, i) => (
                <Tr key={i}>
                  <Td>{formatDate(row.date)}</Td>
                  <Td className="font-medium">{row.desc}</Td>
                  <Td className="text-red-600 font-medium">{row.debit > 0 ? formatCurrency(row.debit) : '—'}</Td>
                  <Td className="text-green-600 font-medium">{row.credit > 0 ? formatCurrency(row.credit) : '—'}</Td>
                  <Td>{row.mode ? <StatusBadge status={row.mode} /> : '—'}</Td>
                </Tr>
              ))}
              <Tr>
                <Td colSpan={2} className="font-bold text-right bg-[#F8FAFC]">Outstanding Balance</Td>
                <Td colSpan={3} className={`font-bold text-lg ${outstanding > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {formatCurrency(outstanding)}
                </Td>
              </Tr>
            </Tbody>
          </Table>
        </Card>
      )}

      {/* Record Payment Dialog */}
      <Dialog open={payOpen} onClose={() => setPayOpen(false)} title="Record Payment" size="sm">
        <div className="p-6 space-y-4">
          <p className="text-sm text-[#64748B]">Outstanding: <span className="font-bold text-red-600">{formatCurrency(outstanding)}</span></p>
          <Input label="Amount (₹)" type="number" value={payAmount} onChange={e => setPayAmount(e.target.value)} placeholder="0.00" />
          <SelectInput label="Payment Mode" value={payMode} onChange={e => setPayMode(e.target.value as 'cash' | 'gpay' | 'bank')}
            options={[{ value: 'cash', label: 'Cash' }, { value: 'gpay', label: 'GPay / UPI' }, { value: 'bank', label: 'Bank Transfer' }]} />
          {payMode !== 'cash' && <Input label="Reference / UTR" value={payRef} onChange={e => setPayRef(e.target.value)} placeholder="Transaction reference" />}
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setPayOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={recordPayment} disabled={!payAmount || parseFloat(payAmount) <= 0}>Record</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
