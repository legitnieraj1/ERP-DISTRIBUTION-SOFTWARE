'use client';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Plus, Search, Download, FileText } from 'lucide-react';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input, SelectInput } from '@/components/ui/input';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card, StatCard } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td, EmptyState } from '@/components/ui/table';
import { generateInvoicePDF } from '@/lib/export';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useRouter } from 'next/navigation';

export default function BillingPage() {
  const { state } = useStore();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterDealer, setFilterDealer] = useState('');

  const filtered = useMemo(() => {
    let list = [...state.invoices].sort((a, b) => b.date.localeCompare(a.date));
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(i => {
        const d = state.dealers.find(dl => dl.id === i.dealer_id);
        return i.invoice_number.toLowerCase().includes(q) || d?.name.toLowerCase().includes(q);
      });
    }
    if (filterStatus) list = list.filter(i => i.status === filterStatus);
    if (filterType) list = list.filter(i => i.type === filterType);
    if (filterDealer) list = list.filter(i => i.dealer_id === filterDealer);
    return list;
  }, [state.invoices, state.dealers, search, filterStatus, filterType, filterDealer]);

  const totals = useMemo(() => ({
    revenue: filtered.filter(i => i.status === 'confirmed').reduce((s, i) => s + i.total, 0),
    count: filtered.filter(i => i.status === 'confirmed').length,
    outstanding: filtered.filter(i => i.status === 'confirmed').reduce((s, i) => {
      const paid = i.payments.filter(p => p.mode !== 'credit').reduce((a, p) => a + p.amount, 0);
      return s + Math.max(0, i.total - paid);
    }, 0),
  }), [filtered]);

  async function downloadPDF(e: React.MouseEvent, inv: typeof state.invoices[0]) {
    e.stopPropagation();
    await generateInvoicePDF(state, inv);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Billing</h1>
        <Link href="/billing/new">
          <Button variant="accent" size="sm"><Plus size={15} /> New Invoice</Button>
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Filtered Revenue" value={formatCurrency(totals.revenue)} color="navy" />
        <StatCard label="Invoices" value={String(totals.count)} color="amber" />
        <StatCard label="Outstanding" value={formatCurrency(totals.outstanding)} color={totals.outstanding > 0 ? 'red' : 'green'} />
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex-1 min-w-[200px] max-w-sm">
          <Input placeholder="Search invoice no, dealer…" value={search} onChange={e => setSearch(e.target.value)} leftIcon={<Search size={14} />} />
        </div>
        <SelectInput className="w-36" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          options={[{ value: 'confirmed', label: 'Confirmed' }, { value: 'draft', label: 'Draft' }, { value: 'cancelled', label: 'Cancelled' }]}
          placeholder="All Status" />
        <SelectInput className="w-32" value={filterType} onChange={e => setFilterType(e.target.value)}
          options={[{ value: 'gst', label: 'GST' }, { value: 'non_gst', label: 'Non-GST' }]}
          placeholder="All Types" />
        <SelectInput className="w-44" value={filterDealer} onChange={e => setFilterDealer(e.target.value)}
          options={state.dealers.map(d => ({ value: d.id, label: d.name }))}
          placeholder="All Dealers" />
      </div>

      <Card>
        <Table>
          <Thead>
            <Tr>
              <Th>Invoice #</Th><Th>Date</Th><Th>Dealer</Th><Th>Type</Th>
              <Th>Items</Th><Th>Subtotal</Th><Th>Tax</Th><Th>Total</Th>
              <Th>Payment</Th><Th>Status</Th><Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {filtered.length === 0 ? (
              <EmptyState message="No invoices found" action={
                <Link href="/billing/new"><Button variant="accent" size="sm"><Plus size={14} /> Create Invoice</Button></Link>
              } />
            ) : filtered.map(inv => {
              const dealer = state.dealers.find(d => d.id === inv.dealer_id);
              const modes = [...new Set(inv.payments.map(p => p.mode))];
              return (
                <Tr key={inv.id} onClick={() => router.push(`/billing/${inv.id}`)}>
                  <Td className="font-bold text-[#0F172A]">{inv.invoice_number}</Td>
                  <Td className="whitespace-nowrap">{formatDate(inv.date)}</Td>
                  <Td>
                    <p className="font-medium text-sm">{dealer?.name}</p>
                    <p className="text-xs text-[#64748B]">{dealer?.region}</p>
                  </Td>
                  <Td><Badge variant={inv.type === 'gst' ? 'info' : 'outline'}>{inv.type === 'gst' ? 'GST' : 'Non-GST'}</Badge></Td>
                  <Td>{inv.items.length}</Td>
                  <Td>{formatCurrency(inv.subtotal)}</Td>
                  <Td>{formatCurrency(inv.tax_amount)}</Td>
                  <Td className="font-bold">{formatCurrency(inv.total)}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {modes.map(m => <StatusBadge key={m} status={m} />)}
                    </div>
                  </Td>
                  <Td><StatusBadge status={inv.status} /></Td>
                  <Td>
                    <div className="flex gap-1">
                      <Button size="icon-sm" variant="ghost" onClick={e => downloadPDF(e, inv)} title="Download PDF">
                        <Download size={13} />
                      </Button>
                      <Button size="icon-sm" variant="ghost" onClick={e => { e.stopPropagation(); router.push(`/billing/${inv.id}`); }} title="View">
                        <FileText size={13} />
                      </Button>
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Tbody>
        </Table>
      </Card>
    </div>
  );
}
