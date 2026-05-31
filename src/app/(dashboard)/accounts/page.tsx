'use client';
import { useState, useMemo } from 'react';
import { Download, IndianRupee, CreditCard } from 'lucide-react';
import { useStore, getDealerOutstanding } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input, SelectInput } from '@/components/ui/input';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent, StatCard } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td, EmptyState } from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { exportTallyExcel, exportTallyXML, exportTallyCSV } from '@/lib/export';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, formatDate, agingBucket, generateId, today } from '@/lib/utils';
import type { PaymentMode } from '@/types';

type Tab = 'daily' | 'outstanding' | 'payments' | 'tally';

export default function AccountsPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('daily');
  const [selectedDate, setSelectedDate] = useState(today());
  const [exportFrom, setExportFrom] = useState('2024-10-01');
  const [exportTo, setExportTo] = useState(today());
  const [payOpen, setPayOpen] = useState(false);
  const [payDealer, setPayDealer] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('cash');
  const [payRef, setPayRef] = useState('');

  const todayPayments = useMemo(() => {
    return state.payments.filter(p => p.date === selectedDate);
  }, [state.payments, selectedDate]);

  const dayRevenue = useMemo(() => {
    return state.invoices
      .filter(i => i.date === selectedDate && i.status === 'confirmed')
      .reduce((acc, inv) => {
        inv.payments.forEach(p => {
          acc[p.mode] = (acc[p.mode] || 0) + p.amount;
          acc.total = (acc.total || 0) + p.amount;
        });
        return acc;
      }, {} as Record<string, number>);
  }, [state.invoices, selectedDate]);

  const outstanding = useMemo(() =>
    state.dealers
      .map(d => ({ dealer: d, amount: getDealerOutstanding(state, d.id) }))
      .filter(r => r.amount > 0)
      .sort((a, b) => b.amount - a.amount),
    [state]
  );

  const totalOutstanding = outstanding.reduce((s, r) => s + r.amount, 0);

  const agingGroups = useMemo(() => {
    const groups: Record<string, number> = { '0-7 days': 0, '8-15 days': 0, '16-30 days': 0, '30+ days': 0 };
    state.invoices
      .filter(i => i.status === 'confirmed')
      .forEach(inv => {
        const creditAmt = inv.payments.find(p => p.mode === 'credit')?.amount || 0;
        if (creditAmt > 0) {
          const bucket = agingBucket(inv.date);
          groups[bucket] = (groups[bucket] || 0) + creditAmt;
        }
      });
    return groups;
  }, [state.invoices]);

  async function doTallyExport() {
    await exportTallyExcel(state, exportFrom, exportTo);
    toast('Tally Excel exported');
  }

  function doXMLExport() {
    exportTallyXML(state, exportFrom, exportTo);
    toast('Tally XML exported');
  }

  function doCSVExport() {
    exportTallyCSV(state, exportFrom, exportTo);
    toast('CSV exported');
  }

  async function recordPayment() {
    const amt = parseFloat(payAmount);
    if (!payDealer || !amt) return;
    dispatch({
      type: 'ADD_PAYMENT',
      payload: { id: generateId(), invoice_id: '', dealer_id: payDealer, date: today(), amount: amt, mode: payMode, reference: payRef }
    });
    toast('Payment recorded');
    setPayOpen(false);
    setPayAmount('');
    setPayRef('');
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'daily', label: 'Daily Settlement' },
    { key: 'outstanding', label: `Outstanding (${outstanding.length})` },
    { key: 'payments', label: 'All Payments' },
    { key: 'tally', label: 'Tally Export' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Accounts</h1>
        <Button variant="accent" size="sm" onClick={() => setPayOpen(true)}>
          <IndianRupee size={15} /> Record Payment
        </Button>
      </div>

      <div className="border-b border-[#E2E8F0] flex gap-0 flex-wrap">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${tab === t.key ? 'border-[#0F172A] text-[#0F172A]' : 'border-transparent text-[#64748B] hover:text-[#0F172A]'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Daily Settlement */}
      {tab === 'daily' && (
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <Input label="Date" type="date" className="w-48" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Cash', amount: dayRevenue.cash || 0, color: 'bg-green-100 text-green-800' },
              { label: 'GPay / UPI', amount: dayRevenue.gpay || 0, color: 'bg-blue-100 text-blue-800' },
              { label: 'Bank Transfer', amount: dayRevenue.bank || 0, color: 'bg-purple-100 text-purple-800' },
              { label: 'Credit Extended', amount: dayRevenue.credit || 0, color: 'bg-amber-100 text-amber-800' },
            ].map(m => (
              <div key={m.label} className={`rounded-xl p-4 ${m.color}`}>
                <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{m.label}</p>
                <p className="text-xl font-bold mt-1">{formatCurrency(m.amount)}</p>
              </div>
            ))}
          </div>

          <Card>
            <CardHeader><CardTitle>Transactions on {formatDate(selectedDate)}</CardTitle></CardHeader>
            <Table>
              <Thead><Tr><Th>Invoice</Th><Th>Dealer</Th><Th>Amount</Th><Th>Mode</Th><Th>Reference</Th></Tr></Thead>
              <Tbody>
                {state.invoices
                  .filter(i => i.date === selectedDate && i.status === 'confirmed')
                  .flatMap(inv => inv.payments.map(p => ({ inv, p })))
                  .length === 0
                  ? <EmptyState message={`No transactions on ${formatDate(selectedDate)}`} />
                  : state.invoices
                    .filter(i => i.date === selectedDate && i.status === 'confirmed')
                    .flatMap(inv => inv.payments.map((p, pi) => {
                      const dealer = state.dealers.find(d => d.id === inv.dealer_id);
                      return (
                        <Tr key={`${inv.id}-${pi}`}>
                          <Td className="font-mono font-bold">{inv.invoice_number}</Td>
                          <Td>{dealer?.name}</Td>
                          <Td className="font-bold">{formatCurrency(p.amount)}</Td>
                          <Td><StatusBadge status={p.mode} /></Td>
                          <Td className="text-xs font-mono text-[#64748B]">{p.reference || '—'}</Td>
                        </Tr>
                      );
                    }))
                }
              </Tbody>
            </Table>
          </Card>
        </div>
      )}

      {/* Outstanding */}
      {tab === 'outstanding' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries(agingGroups).map(([label, amount]) => (
              <div key={label} className={`rounded-xl p-4 ${amount > 0 ? 'bg-red-50 border border-red-100' : 'bg-green-50 border border-green-100'}`}>
                <p className="text-xs font-medium text-[#64748B]">{label}</p>
                <p className={`text-lg font-bold mt-1 ${amount > 0 ? 'text-red-700' : 'text-green-700'}`}>{formatCurrency(amount)}</p>
              </div>
            ))}
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Dealer Outstanding — {formatCurrency(totalOutstanding)}</CardTitle>
            </CardHeader>
            <Table>
              <Thead><Tr><Th>Dealer</Th><Th>Region</Th><Th>Terms</Th><Th>Outstanding</Th><Th>Credit Limit</Th><Th>Utilisation</Th><Th>Action</Th></Tr></Thead>
              <Tbody>
                {outstanding.length === 0 ? <EmptyState message="No outstanding balances 🎉" /> : outstanding.map(({ dealer, amount }) => {
                  const pct = Math.min(100, (amount / dealer.credit_limit) * 100);
                  return (
                    <Tr key={dealer.id}>
                      <Td>
                        <p className="font-semibold">{dealer.name}</p>
                        <p className="text-xs text-[#64748B]">{dealer.phone}</p>
                      </Td>
                      <Td>{dealer.region}</Td>
                      <Td>{dealer.payment_terms.replace('_', ' ')}</Td>
                      <Td>
                        <span className={`font-bold text-base ${amount > dealer.credit_limit ? 'text-red-600' : 'text-amber-600'}`}>
                          {formatCurrency(amount)}
                        </span>
                      </Td>
                      <Td>{formatCurrency(dealer.credit_limit)}</Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-[#E2E8F0] rounded-full h-2 w-20">
                            <div className={`h-2 rounded-full ${pct > 90 ? 'bg-red-500' : pct > 70 ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs text-[#64748B]">{pct.toFixed(0)}%</span>
                        </div>
                      </Td>
                      <Td>
                        <Button size="sm" variant="outline" onClick={() => { setPayDealer(dealer.id); setPayAmount(amount.toFixed(2)); setPayOpen(true); }}>
                          Record Payment
                        </Button>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </Card>
        </div>
      )}

      {/* All Payments */}
      {tab === 'payments' && (
        <Card>
          <Table>
            <Thead><Tr><Th>Date</Th><Th>Dealer</Th><Th>Amount</Th><Th>Mode</Th><Th>Reference</Th><Th>Invoice</Th></Tr></Thead>
            <Tbody>
              {state.payments.length === 0 ? <EmptyState message="No payments recorded" /> :
                [...state.payments].reverse().map(p => {
                  const dealer = state.dealers.find(d => d.id === p.dealer_id);
                  const inv = state.invoices.find(i => i.id === p.invoice_id);
                  return (
                    <Tr key={p.id}>
                      <Td>{formatDate(p.date)}</Td>
                      <Td className="font-medium">{dealer?.name}</Td>
                      <Td className="font-bold text-green-600">{formatCurrency(p.amount)}</Td>
                      <Td><StatusBadge status={p.mode} /></Td>
                      <Td className="font-mono text-xs">{p.reference || '—'}</Td>
                      <Td className="font-mono text-xs">{inv?.invoice_number || '—'}</Td>
                    </Tr>
                  );
                })}
            </Tbody>
          </Table>
        </Card>
      )}

      {/* Tally Export */}
      {tab === 'tally' && (
        <div className="space-y-4 max-w-lg">
          <div className="grid grid-cols-2 gap-4">
            <Input label="From Date" type="date" value={exportFrom} onChange={e => setExportFrom(e.target.value)} />
            <Input label="To Date" type="date" value={exportTo} onChange={e => setExportTo(e.target.value)} />
          </div>

          <Card>
            <CardHeader><CardTitle>Tally Excel (.xlsx)</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-[#64748B]">3-sheet workbook: Sales Vouchers, Receipt Vouchers, GST Summary (GSTR-1 format with IGST/CGST+SGST columns).</p>
              <Button onClick={doTallyExport} className="w-full">
                <Download size={15} /> Export Excel for Tally
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Tally XML (.xml)</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-[#64748B]">TallyPrime import format — direct voucher import with correct tax ledgers (IGST for inter-state, CGST+SGST for intra-state).</p>
              <Button variant="outline" onClick={doXMLExport} className="w-full">
                <Download size={15} /> Export XML for TallyPrime
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>CSV Export (.csv)</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-[#64748B]">Simple comma-separated file with all confirmed invoices — useful for custom reports or bulk import into any accounting tool.</p>
              <Button variant="ghost" onClick={doCSVExport} className="w-full">
                <Download size={15} /> Export CSV
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Record Payment Dialog */}
      <Dialog open={payOpen} onClose={() => setPayOpen(false)} title="Record Payment" size="sm">
        <div className="p-6 space-y-4">
          <SelectInput label="Dealer *" value={payDealer} onChange={e => setPayDealer(e.target.value)}
            options={state.dealers.map(d => ({ value: d.id, label: `${d.name} — Outstanding: ${formatCurrency(getDealerOutstanding(state, d.id))}` }))}
            placeholder="Select dealer" />
          <Input label="Amount (₹) *" type="number" value={payAmount} onChange={e => setPayAmount(e.target.value)} placeholder="0.00" />
          <SelectInput label="Payment Mode" value={payMode} onChange={e => setPayMode(e.target.value as PaymentMode)}
            options={[{ value: 'cash', label: 'Cash' }, { value: 'gpay', label: 'GPay / UPI' }, { value: 'bank', label: 'Bank Transfer' }]} />
          {payMode !== 'cash' && <Input label="Reference / UTR" value={payRef} onChange={e => setPayRef(e.target.value)} placeholder="Transaction reference" />}
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setPayOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={recordPayment} disabled={!payDealer || !payAmount}>Record</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
