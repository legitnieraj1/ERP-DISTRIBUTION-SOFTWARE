'use client';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Plus, Search, Phone, MapPin, AlertCircle } from 'lucide-react';
import { useStore, getDealerOutstanding } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { SelectInput } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, generateId, today, getPaymentTermsLabel } from '@/lib/utils';
import type { Dealer } from '@/types';

const emptyDealer = (): Omit<Dealer, 'id' | 'created_at'> => ({
  name: '', phone: '', address: '', region: '', gst_number: '', state_code: '',
  payment_terms: 'cash', credit_limit: 25000, discount_pct: 0,
  salesman_id: '', active: true,
});

export default function DealersPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [filterRegion, setFilterRegion] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(emptyDealer());
  const [saving, setSaving] = useState(false);

  const regions = useMemo(() => [...new Set(state.dealers.map(d => d.region).filter(Boolean))], [state.dealers]);

  const filtered = useMemo(() => {
    let list = state.dealers;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(d => d.name.toLowerCase().includes(q) || d.phone.includes(q) || d.region.toLowerCase().includes(q));
    }
    if (filterRegion) list = list.filter(d => d.region === filterRegion);
    if (filterStatus === 'active') list = list.filter(d => d.active);
    if (filterStatus === 'inactive') list = list.filter(d => !d.active);
    if (filterStatus === 'outstanding') list = list.filter(d => getDealerOutstanding(state, d.id) > 0);
    return list;
  }, [state, search, filterRegion, filterStatus]);

  async function saveDealer() {
    if (!form.name || !form.phone) return;
    setSaving(true);
    await new Promise(r => setTimeout(r, 200));
    dispatch({ type: 'ADD_DEALER', payload: { ...form, id: generateId(), created_at: today() } });
    toast('Dealer added');
    setAddOpen(false);
    setForm(emptyDealer());
    setSaving(false);
  }

  const salesmen = state.users.filter(u => u.role === 'salesman' || u.role === 'admin');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-[#0F172A]">Dealers</h1>
        <Button variant="accent" size="sm" onClick={() => setAddOpen(true)}>
          <Plus size={15} /> Add Dealer
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex-1 min-w-[200px] max-w-xs">
          <Input
            placeholder="Search by name, phone, region…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            leftIcon={<Search size={14} />}
          />
        </div>
        <SelectInput
          className="w-40"
          value={filterRegion}
          onChange={e => setFilterRegion(e.target.value)}
          options={regions.map(r => ({ value: r, label: r }))}
          placeholder="All Regions"
        />
        <SelectInput
          className="w-40"
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          options={[
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
            { value: 'outstanding', label: 'Has Outstanding' },
          ]}
          placeholder="All Status"
        />
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-[#64748B]">
          <div className="text-4xl mb-3">👥</div>
          <p className="font-medium">No dealers found</p>
          <p className="text-sm mt-1">Try adjusting your filters</p>
          <Button variant="accent" size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
            <Plus size={14} /> Add First Dealer
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(dealer => {
            const outstanding = getDealerOutstanding(state, dealer.id);
            const overLimit = outstanding > dealer.credit_limit;
            return (
              <Link key={dealer.id} href={`/dealers/${dealer.id}`}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-[#0F172A] truncate">{dealer.name}</h3>
                        <p className="text-xs text-[#64748B] mt-0.5 flex items-center gap-1">
                          <Phone size={11} /> {dealer.phone}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0 ml-2">
                        <StatusBadge status={dealer.active ? 'active' : 'inactive'} />
                        {dealer.gst_number && <Badge variant="info">GST</Badge>}
                      </div>
                    </div>

                    <p className="text-xs text-[#64748B] flex items-center gap-1 mb-3">
                      <MapPin size={11} /> {dealer.region || 'No region'}
                    </p>

                    <div className="flex items-center justify-between pt-3 border-t border-[#F1F5F9]">
                      <div>
                        <p className="text-[10px] text-[#64748B] uppercase tracking-wide">Outstanding</p>
                        <p className={`text-sm font-bold ${outstanding > 0 ? 'text-red-600' : 'text-green-600'}`}>
                          {formatCurrency(outstanding)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-[#64748B] uppercase tracking-wide">Terms</p>
                        <p className="text-xs font-medium">{getPaymentTermsLabel(dealer.payment_terms)}</p>
                      </div>
                    </div>

                    {overLimit && (
                      <div className="mt-2 flex items-center gap-1.5 text-red-600 text-xs bg-red-50 rounded-lg px-2.5 py-1.5">
                        <AlertCircle size={12} /> Credit limit exceeded
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Add Dealer Dialog */}
      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Add Dealer" size="lg">
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label="Name *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Dealer name" />
          <Input label="Phone *" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="10-digit mobile" />
          <Input label="GST Number" value={form.gst_number} onChange={e => setForm(f => ({ ...f, gst_number: e.target.value }))} placeholder="Leave blank for non-GST" />
          <Input label="Region / Route" value={form.region} onChange={e => setForm(f => ({ ...f, region: e.target.value }))} placeholder="e.g. Delhi East" />
          <div className="md:col-span-2">
            <Input label="Address" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="Full address" />
          </div>
          <SelectInput
            label="Payment Terms"
            value={form.payment_terms}
            onChange={e => setForm(f => ({ ...f, payment_terms: e.target.value as Dealer['payment_terms'] }))}
            options={[
              { value: 'cash', label: 'Cash' },
              { value: 'credit_7', label: 'Credit 7 Days' },
              { value: 'credit_15', label: 'Credit 15 Days' },
              { value: 'credit_30', label: 'Credit 30 Days' },
            ]}
          />
          <Input label="Credit Limit (₹)" type="number" value={form.credit_limit} onChange={e => setForm(f => ({ ...f, credit_limit: +e.target.value }))} />
          <Input label="Discount %" type="number" value={form.discount_pct} onChange={e => setForm(f => ({ ...f, discount_pct: +e.target.value }))} />
          <SelectInput
            label="Assigned Salesman"
            value={form.salesman_id}
            onChange={e => setForm(f => ({ ...f, salesman_id: e.target.value }))}
            options={salesmen.map(u => ({ value: u.id, label: u.name }))}
            placeholder="Select salesman"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setAddOpen(false)}>Cancel</Button>
          <Button variant="accent" size="sm" loading={saving} onClick={saveDealer} disabled={!form.name || !form.phone}>
            Add Dealer
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
