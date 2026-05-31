'use client';
import { useState, useMemo } from 'react';
import { Download } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { useStore, getStockLevel } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input, SelectInput } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td, EmptyState } from '@/components/ui/table';
import { exportToExcel } from '@/lib/export';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, formatDate, daysDiff } from '@/lib/utils';

type Tab = 'sales' | 'products' | 'inventory' | 'dealers';

const COLORS = ['#0F172A', '#F59E0B', '#22C55E', '#EF4444', '#8B5CF6', '#06B6D4'];

export default function ReportsPage() {
  const { state } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('sales');
  const [from, setFrom] = useState(() => {
    const d = new Date(); d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [to, setTo] = useState(() => new Date().toISOString().split('T')[0]);
  const [deadStockDays, setDeadStockDays] = useState('60');

  const confirmedInvoices = useMemo(() =>
    state.invoices.filter(i => i.status === 'confirmed' && i.date >= from && i.date <= to),
    [state.invoices, from, to]
  );

  // Sales summary
  const salesByDealer = useMemo(() => {
    const map: Record<string, { name: string; revenue: number; invoiceCount: number; creditAmt: number }> = {};
    confirmedInvoices.forEach(inv => {
      const d = state.dealers.find(dl => dl.id === inv.dealer_id);
      if (!d) return;
      if (!map[d.id]) map[d.id] = { name: d.name, revenue: 0, invoiceCount: 0, creditAmt: 0 };
      map[d.id].revenue += inv.total;
      map[d.id].invoiceCount++;
      const credit = inv.payments.filter(p => p.mode === 'credit').reduce((s, p) => s + p.amount, 0);
      map[d.id].creditAmt += credit;
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  }, [confirmedInvoices, state.dealers]);

  // Product profitability
  const productProfit = useMemo(() => {
    const map: Record<string, { name: string; sku: string; qty: number; revenue: number; cost: number; profit: number; margin: number }> = {};
    confirmedInvoices.forEach(inv => {
      inv.items.forEach(item => {
        const prod = state.products.find(p => p.id === item.product_id);
        if (!prod) return;
        if (!map[prod.id]) map[prod.id] = { name: prod.name, sku: prod.sku, qty: 0, revenue: 0, cost: 0, profit: 0, margin: 0 };
        map[prod.id].qty += item.qty;
        map[prod.id].revenue += item.line_total;
        map[prod.id].cost += prod.purchase_price * item.qty;
      });
    });
    Object.values(map).forEach(p => {
      p.profit = p.revenue - p.cost;
      p.margin = p.revenue > 0 ? (p.profit / p.revenue) * 100 : 0;
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  }, [confirmedInvoices, state.products]);

  // Category distribution
  const categoryData = useMemo(() => {
    const map: Record<string, number> = {};
    confirmedInvoices.forEach(inv => {
      inv.items.forEach(item => {
        const prod = state.products.find(p => p.id === item.product_id);
        if (!prod) return;
        map[prod.category] = (map[prod.category] || 0) + item.line_total;
      });
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [confirmedInvoices, state.products]);

  // Dead stock
  const deadStockDaysN = parseInt(deadStockDays);
  const deadStock = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - deadStockDaysN);
    const cutoffStr = cutoff.toISOString().split('T')[0];

    const recentlySold = new Set(
      state.invoices
        .filter(i => i.status === 'confirmed' && i.date >= cutoffStr)
        .flatMap(i => i.items.map(item => item.product_id))
    );

    return state.products
      .filter(p => p.active && !recentlySold.has(p.id))
      .map(p => ({ product: p, qty: getStockLevel(state, p.id), value: getStockLevel(state, p.id) * p.purchase_price }))
      .filter(r => r.qty > 0);
  }, [state, deadStockDaysN]);

  const totalRevenue = confirmedInvoices.reduce((s, i) => s + i.total, 0);
  const totalProfit = productProfit.reduce((s, p) => s + p.profit, 0);

  async function exportSales() {
    const data = salesByDealer.map(r => ({
      Dealer: r.name,
      'Revenue (₹)': r.revenue.toFixed(2),
      'Invoices': r.invoiceCount,
      'Credit (₹)': r.creditAmt.toFixed(2),
    }));
    await exportToExcel(data, `Sales_${from}_${to}.xlsx`, 'Sales Report');
    toast('Sales report exported');
  }

  async function exportProducts() {
    const data = productProfit.map(p => ({
      SKU: p.sku,
      Product: p.name,
      'Qty Sold': p.qty,
      'Revenue (₹)': p.revenue.toFixed(2),
      'Cost (₹)': p.cost.toFixed(2),
      'Profit (₹)': p.profit.toFixed(2),
      'Margin %': p.margin.toFixed(1),
    }));
    await exportToExcel(data, `Product_Profitability_${from}_${to}.xlsx`, 'Products');
    toast('Product report exported');
  }

  async function exportDeadStock() {
    const data = deadStock.map(r => ({
      SKU: r.product.sku,
      Product: r.product.name,
      Category: r.product.category,
      'Stock Qty': r.qty,
      'Stock Value (₹)': r.value.toFixed(2),
    }));
    await exportToExcel(data, `Dead_Stock_${deadStockDays}days.xlsx`, 'Dead Stock');
    toast('Dead stock report exported');
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'sales', label: 'Sales Summary' },
    { key: 'products', label: 'Product Profitability' },
    { key: 'inventory', label: 'Inventory Reports' },
    { key: 'dealers', label: 'Dealer Performance' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Reports</h1>
      </div>

      <div className="border-b border-[#E2E8F0] flex gap-0 flex-wrap">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t.key ? 'border-[#0F172A] text-[#0F172A]' : 'border-transparent text-[#64748B] hover:text-[#0F172A]'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Date Range Filter */}
      {tab !== 'inventory' && (
        <div className="flex flex-wrap gap-3 items-end">
          <Input label="From" type="date" className="w-44" value={from} onChange={e => setFrom(e.target.value)} />
          <Input label="To" type="date" className="w-44" value={to} onChange={e => setTo(e.target.value)} />
          <div className="flex gap-2 pb-0.5">
            {['today', '7d', '30d', 'mtd'].map(preset => (
              <button key={preset} onClick={() => {
                const t = new Date().toISOString().split('T')[0];
                const f = new Date();
                if (preset === 'today') { setFrom(t); setTo(t); }
                else if (preset === '7d') { f.setDate(f.getDate() - 7); setFrom(f.toISOString().split('T')[0]); setTo(t); }
                else if (preset === '30d') { f.setDate(f.getDate() - 30); setFrom(f.toISOString().split('T')[0]); setTo(t); }
                else if (preset === 'mtd') { f.setDate(1); setFrom(f.toISOString().split('T')[0]); setTo(t); }
              }} className="px-3 py-1.5 text-xs font-medium border border-[#E2E8F0] rounded-lg hover:bg-[#F8FAFC] text-[#64748B]">
                {preset === 'today' ? 'Today' : preset === '7d' ? 'Last 7d' : preset === '30d' ? 'Last 30d' : 'This Month'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Sales Summary */}
      {tab === 'sales' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-[#0F172A] text-white rounded-xl p-5">
              <p className="text-xs text-white/60 uppercase tracking-wide">Total Revenue</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(totalRevenue)}</p>
              <p className="text-xs text-white/60 mt-1">{confirmedInvoices.length} invoices</p>
            </div>
            <div className="bg-green-600 text-white rounded-xl p-5">
              <p className="text-xs text-white/60 uppercase tracking-wide">Gross Profit</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(totalProfit)}</p>
              <p className="text-xs text-white/60 mt-1">{totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : 0}% margin</p>
            </div>
            <div className="bg-[#F59E0B] text-white rounded-xl p-5">
              <p className="text-xs text-white/60 uppercase tracking-wide">Avg Invoice Value</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(confirmedInvoices.length > 0 ? totalRevenue / confirmedInvoices.length : 0)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Revenue by Dealer</CardTitle>
                <Button size="sm" variant="outline" onClick={exportSales}><Download size={13} /> Export</Button>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={salesByDealer.slice(0, 6)} layout="vertical" margin={{ left: 8, right: 8 }}>
                    <XAxis type="number" tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={80} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v) => formatCurrency(v as number)} contentStyle={{ fontSize: 11 }} />
                    <Bar dataKey="revenue" fill="#0F172A" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Revenue by Category</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={categoryData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                      {categoryData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => formatCurrency(v as number)} contentStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Product Profitability */}
      {tab === 'products' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Product Profitability ({formatDate(from)} – {formatDate(to)})</CardTitle>
            <Button size="sm" variant="outline" onClick={exportProducts}><Download size={13} /> Export</Button>
          </CardHeader>
          <Table>
            <Thead>
              <Tr><Th>Product</Th><Th>SKU</Th><Th>Qty Sold</Th><Th>Revenue</Th><Th>Cost</Th><Th>Profit</Th><Th>Margin</Th></Tr>
            </Thead>
            <Tbody>
              {productProfit.length === 0 ? <EmptyState message="No sales in this period" /> : productProfit.map(p => (
                <Tr key={p.sku}>
                  <Td className="font-medium">{p.name}</Td>
                  <Td className="font-mono text-xs">{p.sku}</Td>
                  <Td>{p.qty}</Td>
                  <Td className="font-bold">{formatCurrency(p.revenue)}</Td>
                  <Td>{formatCurrency(p.cost)}</Td>
                  <Td className={p.profit >= 0 ? 'text-green-600 font-bold' : 'text-red-600 font-bold'}>{formatCurrency(p.profit)}</Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <div className="w-16 bg-[#E2E8F0] rounded-full h-1.5">
                        <div className="bg-green-500 h-1.5 rounded-full" style={{ width: `${Math.max(0, Math.min(100, p.margin))}%` }} />
                      </div>
                      <span className="text-xs">{p.margin.toFixed(1)}%</span>
                    </div>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}

      {/* Inventory Reports */}
      {tab === 'inventory' && (
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-3">
                <CardTitle>Dead Stock</CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#64748B]">No movement in</span>
                  <SelectInput value={deadStockDays} onChange={e => setDeadStockDays(e.target.value)} className="w-24"
                    options={[{ value: '30', label: '30 days' }, { value: '60', label: '60 days' }, { value: '90', label: '90 days' }]} />
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={exportDeadStock}><Download size={13} /> Export</Button>
            </CardHeader>
            <Table>
              <Thead><Tr><Th>Product</Th><Th>Category</Th><Th>Stock Qty</Th><Th>Stock Value</Th></Tr></Thead>
              <Tbody>
                {deadStock.length === 0
                  ? <EmptyState message={`No dead stock in last ${deadStockDays} days`} />
                  : deadStock.map(({ product, qty, value }) => (
                    <Tr key={product.id}>
                      <Td>
                        <p className="font-medium">{product.name}</p>
                        <p className="text-xs text-[#64748B]">{product.sku}</p>
                      </Td>
                      <Td><Badge variant="info">{product.category}</Badge></Td>
                      <Td className="font-bold">{qty}</Td>
                      <Td className="font-bold text-amber-600">{formatCurrency(value)}</Td>
                    </Tr>
                  ))
                }
              </Tbody>
            </Table>
          </Card>

          <Card>
            <CardHeader><CardTitle>Expiring Products (next 60 days)</CardTitle></CardHeader>
            <Table>
              <Thead><Tr><Th>Product</Th><Th>Batch</Th><Th>Expiry</Th><Th>Days Left</Th><Th>Qty</Th></Tr></Thead>
              <Tbody>
                {state.batches
                  .filter(b => {
                    const d = daysDiff(b.expiry_date);
                    return b.qty_remaining > 0 && d <= 60;
                  })
                  .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
                  .map(batch => {
                    const prod = state.products.find(p => p.id === batch.product_id);
                    const d = daysDiff(batch.expiry_date);
                    return (
                      <Tr key={batch.id}>
                        <Td className="font-medium">{prod?.name}</Td>
                        <Td className="font-mono text-xs">{batch.batch_number}</Td>
                        <Td>{formatDate(batch.expiry_date)}</Td>
                        <Td>
                          <span className={d <= 0 ? 'text-red-700 font-bold' : d <= 7 ? 'text-red-500 font-bold' : 'text-amber-600'}>
                            {d <= 0 ? 'Expired' : `${d}d`}
                          </span>
                        </Td>
                        <Td>{batch.qty_remaining}</Td>
                      </Tr>
                    );
                  })}
              </Tbody>
            </Table>
          </Card>
        </div>
      )}

      {/* Dealer Performance */}
      {tab === 'dealers' && (
        <Card>
          <CardHeader><CardTitle>Dealer Performance ({formatDate(from)} – {formatDate(to)})</CardTitle></CardHeader>
          <Table>
            <Thead><Tr><Th>Dealer</Th><Th>Region</Th><Th>Invoices</Th><Th>Revenue</Th><Th>Credit Extended</Th><Th>Avg Order</Th></Tr></Thead>
            <Tbody>
              {salesByDealer.length === 0 ? <EmptyState message="No sales data in this period" /> : salesByDealer.map(r => (
                <Tr key={r.name}>
                  <Td className="font-semibold">{r.name}</Td>
                  <Td>{state.dealers.find(d => d.name === r.name)?.region}</Td>
                  <Td>{r.invoiceCount}</Td>
                  <Td className="font-bold">{formatCurrency(r.revenue)}</Td>
                  <Td className={r.creditAmt > 0 ? 'text-amber-600 font-medium' : 'text-green-600'}>{formatCurrency(r.creditAmt)}</Td>
                  <Td>{formatCurrency(r.invoiceCount > 0 ? r.revenue / r.invoiceCount : 0)}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}
