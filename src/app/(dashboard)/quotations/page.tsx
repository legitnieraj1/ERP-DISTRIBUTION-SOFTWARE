'use client';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input, SelectInput } from '@/components/ui/input';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td, EmptyState } from '@/components/ui/table';
import { formatCurrency, formatDate, daysDiff } from '@/lib/utils';
import type { QuotationStatus } from '@/types';

export default function QuotationsPage() {
  const { state } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<QuotationStatus | ''>('');

  const quotations = useMemo(() => {
    let list = [...state.quotations].reverse();
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(qt => {
        const dealer = state.dealers.find(d => d.id === qt.dealer_id);
        return qt.quotation_number.toLowerCase().includes(q) || dealer?.name.toLowerCase().includes(q);
      });
    }
    if (statusFilter) list = list.filter(qt => qt.status === statusFilter);
    return list;
  }, [state, search, statusFilter]);

  const stats = useMemo(() => ({
    draft: state.quotations.filter(q => q.status === 'draft').length,
    sent: state.quotations.filter(q => q.status === 'sent').length,
    converted: state.quotations.filter(q => q.status === 'converted').length,
    expired: state.quotations.filter(q => q.status === 'expired').length,
  }), [state.quotations]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Quotations</h1>
          <p className="text-sm text-[#64748B]">Create and send price quotations to dealers</p>
        </div>
        <Link href="/quotations/new">
          <Button variant="accent" size="sm"><Plus size={15} /> New Quotation</Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Draft', count: stats.draft, color: 'bg-[#F8FAFC] border border-[#E2E8F0]' },
          { label: 'Sent', count: stats.sent, color: 'bg-blue-50 border border-blue-100' },
          { label: 'Converted', count: stats.converted, color: 'bg-green-50 border border-green-100' },
          { label: 'Expired', count: stats.expired, color: 'bg-red-50 border border-red-100' },
        ].map(s => (
          <div key={s.label} className={`rounded-xl p-4 ${s.color}`}>
            <p className="text-xs text-[#64748B] font-medium">{s.label}</p>
            <p className="text-2xl font-bold mt-1">{s.count}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Search by number or dealer…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          leftIcon={<Search size={14} />}
          className="w-64"
        />
        <SelectInput
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as QuotationStatus | '')}
          options={[
            { value: '', label: 'All Status' },
            { value: 'draft', label: 'Draft' },
            { value: 'sent', label: 'Sent' },
            { value: 'converted', label: 'Converted' },
            { value: 'expired', label: 'Expired' },
          ]}
          className="w-44"
          label=""
        />
      </div>

      <Card>
        <Table>
          <Thead>
            <Tr>
              <Th>Quotation #</Th><Th>Dealer</Th><Th>Date</Th><Th>Valid Until</Th>
              <Th>Items</Th><Th>Total</Th><Th>Status</Th><Th>Action</Th>
            </Tr>
          </Thead>
          <Tbody>
            {quotations.length === 0
              ? <EmptyState message="No quotations yet. Create your first quotation." />
              : quotations.map(qt => {
                const dealer = state.dealers.find(d => d.id === qt.dealer_id);
                const daysLeft = daysDiff(qt.valid_until);
                const isExpired = daysLeft < 0 && qt.status === 'sent';
                return (
                  <Tr key={qt.id}>
                    <Td className="font-mono font-bold">{qt.quotation_number}</Td>
                    <Td>
                      <p className="font-medium">{dealer?.name}</p>
                      <p className="text-xs text-[#64748B]">{dealer?.phone}</p>
                    </Td>
                    <Td>{formatDate(qt.date)}</Td>
                    <Td>
                      <span className={isExpired ? 'text-red-600 font-medium' : daysLeft <= 3 ? 'text-amber-600 font-medium' : ''}>
                        {formatDate(qt.valid_until)}
                        {qt.status === 'sent' && daysLeft >= 0 && <span className="text-xs text-[#64748B] ml-1">({daysLeft}d)</span>}
                        {isExpired && <span className="text-xs ml-1">Expired</span>}
                      </span>
                    </Td>
                    <Td>{qt.items.length} items</Td>
                    <Td className="font-bold">{formatCurrency(qt.total)}</Td>
                    <Td><StatusBadge status={qt.status} /></Td>
                    <Td>
                      <Link href={`/quotations/${qt.id}`}>
                        <Button size="sm" variant="outline">View</Button>
                      </Link>
                    </Td>
                  </Tr>
                );
              })
            }
          </Tbody>
        </Table>
      </Card>
    </div>
  );
}
