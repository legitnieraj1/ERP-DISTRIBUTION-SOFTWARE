'use client';
import { useState, useMemo } from 'react';
import { Plus, Search, Edit2, ToggleLeft, ToggleRight } from 'lucide-react';
import { useStore, getStockLevel } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input, SelectInput } from '@/components/ui/input';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td, EmptyState } from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, generateId, generateSku } from '@/lib/utils';
import type { Product, GSTRate } from '@/types';

const gstRates: GSTRate[] = [0, 5, 12, 18];
const categories = ['Chips', 'Namkeen', 'Sweets', 'Beverages', 'Biscuits', 'Instant Food', 'Dairy', 'Other'];
const units = ['Box', 'Kg', 'Packet', 'Piece', 'Case', 'Carton'];

const emptyProduct = (): Omit<Product, 'id' | 'sku'> => ({
  name: '', category: '', unit: 'Box', purchase_price: 0, selling_price: 0,
  gst_rate: 12, hsn: '', min_stock: 5, active: true,
});

export default function ProductsPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [filterStatus, setFilterStatus] = useState('active');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyProduct());
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    let list = state.products;
    if (filterStatus === 'active') list = list.filter(p => p.active);
    if (filterStatus === 'inactive') list = list.filter(p => !p.active);
    if (filterCat) list = list.filter(p => p.category === filterCat);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
    }
    return list;
  }, [state.products, search, filterCat, filterStatus]);

  function openAdd() {
    setEditProduct(null);
    setForm(emptyProduct());
    setDialogOpen(true);
  }

  function openEdit(p: Product) {
    setEditProduct(p);
    setForm({ name: p.name, category: p.category, unit: p.unit, purchase_price: p.purchase_price, selling_price: p.selling_price, gst_rate: p.gst_rate, hsn: p.hsn, min_stock: p.min_stock, active: p.active });
    setDialogOpen(true);
  }

  async function save() {
    if (!form.name || !form.selling_price) return;
    setSaving(true);
    await new Promise(r => setTimeout(r, 200));
    if (editProduct) {
      dispatch({ type: 'UPDATE_PRODUCT', payload: { ...editProduct, ...form } });
      toast('Product updated');
    } else {
      const sku = generateSku(form.name, state.products.map(p => p.sku));
      dispatch({ type: 'ADD_PRODUCT', payload: { ...form, id: generateId(), sku } });
      toast('Product added');
    }
    setDialogOpen(false);
    setSaving(false);
  }

  function toggleActive(p: Product) {
    dispatch({ type: 'UPDATE_PRODUCT', payload: { ...p, active: !p.active } });
    toast(p.active ? 'Product discontinued' : 'Product activated');
  }

  const existingCats = [...new Set(state.products.map(p => p.category).filter(Boolean))];
  const allCats = [...new Set([...categories, ...existingCats])];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Products / SKUs</h1>
        <Button variant="accent" size="sm" onClick={openAdd}><Plus size={15} /> Add Product</Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex-1 min-w-[200px] max-w-xs">
          <Input placeholder="Search by name, SKU, category…" value={search} onChange={e => setSearch(e.target.value)} leftIcon={<Search size={14} />} />
        </div>
        <SelectInput className="w-40" value={filterCat} onChange={e => setFilterCat(e.target.value)}
          options={allCats.map(c => ({ value: c, label: c }))} placeholder="All Categories" />
        <SelectInput className="w-36" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Discontinued' }, { value: '', label: 'All' }]} />
      </div>

      <Card>
        <Table>
          <Thead>
            <Tr>
              <Th>SKU</Th><Th>Product Name</Th><Th>Category</Th><Th>Unit</Th>
              <Th>Purchase</Th><Th>Selling</Th><Th>GST</Th><Th>HSN</Th>
              <Th>Stock</Th><Th>Min</Th><Th>Status</Th><Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {filtered.length === 0 ? (
              <EmptyState message="No products found" action={
                <Button variant="accent" size="sm" onClick={openAdd}><Plus size={14} /> Add Product</Button>
              } />
            ) : filtered.map(p => {
              const stock = getStockLevel(state, p.id);
              const lowStock = stock <= p.min_stock;
              return (
                <Tr key={p.id}>
                  <Td className="font-mono text-xs">{p.sku}</Td>
                  <Td>
                    <p className="font-medium text-sm">{p.name}</p>
                  </Td>
                  <Td><Badge variant="info">{p.category}</Badge></Td>
                  <Td className="text-xs">{p.unit}</Td>
                  <Td>{formatCurrency(p.purchase_price)}</Td>
                  <Td className="font-bold">{formatCurrency(p.selling_price)}</Td>
                  <Td><Badge variant="outline">{p.gst_rate}%</Badge></Td>
                  <Td className="font-mono text-xs">{p.hsn}</Td>
                  <Td>
                    <span className={`font-bold text-sm ${lowStock ? 'text-red-600' : 'text-green-600'}`}>{stock}</span>
                  </Td>
                  <Td className="text-xs text-[#64748B]">{p.min_stock}</Td>
                  <Td><StatusBadge status={p.active ? 'active' : 'inactive'} /></Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      <Button size="icon-sm" variant="ghost" onClick={() => openEdit(p)}><Edit2 size={13} /></Button>
                      <Button size="icon-sm" variant="ghost" onClick={() => toggleActive(p)}>
                        {p.active ? <ToggleRight size={13} className="text-green-600" /> : <ToggleLeft size={13} className="text-[#64748B]" />}
                      </Button>
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Tbody>
        </Table>
      </Card>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title={editProduct ? 'Edit Product' : 'Add Product'} size="xl">
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Input label="Product Name *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Full product name with variant/size" />
          </div>
          <SelectInput label="Category" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
            options={allCats.map(c => ({ value: c, label: c }))} placeholder="Select category" />
          <SelectInput label="Unit" value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
            options={units.map(u => ({ value: u, label: u }))} />
          <Input label="Purchase Price (₹) *" type="number" value={form.purchase_price || ''} onChange={e => setForm(f => ({ ...f, purchase_price: +e.target.value }))} placeholder="0.00" />
          <Input label="Selling Price (₹) *" type="number" value={form.selling_price || ''} onChange={e => setForm(f => ({ ...f, selling_price: +e.target.value }))} placeholder="0.00" />
          <SelectInput label="GST Rate" value={String(form.gst_rate)} onChange={e => setForm(f => ({ ...f, gst_rate: +e.target.value as GSTRate }))}
            options={gstRates.map(r => ({ value: String(r), label: `${r}%` }))} />
          <Input label="HSN Code" value={form.hsn} onChange={e => setForm(f => ({ ...f, hsn: e.target.value }))} placeholder="8-digit HSN code" />
          <Input label="Min Stock Alert Level" type="number" value={form.min_stock} onChange={e => setForm(f => ({ ...f, min_stock: +e.target.value }))} />
          <div className="flex items-center gap-3 py-1">
            <label className="text-xs font-medium">Active</label>
            <input type="checkbox" checked={form.active} onChange={e => setForm(f => ({ ...f, active: e.target.checked }))} className="w-4 h-4" />
          </div>
          {form.purchase_price > 0 && form.selling_price > 0 && (
            <div className="md:col-span-2 bg-[#F8FAFC] rounded-lg p-3 flex gap-6 text-sm">
              <span>Margin: <strong>{(((form.selling_price - form.purchase_price) / form.selling_price) * 100).toFixed(1)}%</strong></span>
              <span>Profit/unit: <strong>{formatCurrency(form.selling_price - form.purchase_price)}</strong></span>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="accent" size="sm" loading={saving} onClick={save} disabled={!form.name || !form.selling_price}>
            {editProduct ? 'Update' : 'Add'} Product
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
