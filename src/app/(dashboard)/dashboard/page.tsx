'use client';
import { useMemo } from 'react';
import Link from 'next/link';
import {
  TrendingUp, Users, Package, AlertTriangle, Clock, Receipt,
  ArrowRight, IndianRupee
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart as HBar
} from 'recharts';
import { useStore, getTodayRevenue, getRevenueLastNDays, getTopProducts, getLowStockProducts, getExpiringBatches, getDealerOutstanding } from '@/lib/store';
import { StatCard, Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate, formatDateShort, daysDiff } from '@/lib/utils';

export default function DashboardPage() {
  const { state } = useStore();

  const todayRev = useMemo(() => getTodayRevenue(state), [state]);
  const last7 = useMemo(() => getRevenueLastNDays(state, 7), [state]);
  const topProducts = useMemo(() => getTopProducts(state, 5), [state]);
  const lowStock = useMemo(() => getLowStockProducts(state), [state]);
  const expiring = useMemo(() => getExpiringBatches(state, state.settings.expiry_warn_days), [state]);

  const totalOutstanding = useMemo(() =>
    state.dealers.reduce((s, d) => s + getDealerOutstanding(state, d.id), 0),
    [state]
  );

  const todayOrders = useMemo(() => {
    const t = new Date().toISOString().split('T')[0];
    return state.invoices.filter(i => i.date === t && i.status === 'confirmed').length;
  }, [state]);

  const chartData = last7.map(d => ({
    day: formatDateShort(d.date),
    revenue: d.revenue,
  }));

  const topProductData = topProducts.map(t => ({
    name: t.product.name.length > 20 ? t.product.name.substring(0, 20) + '…' : t.product.name,
    revenue: t.revenue,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Dashboard</h1>
          <p className="text-sm text-[#64748B]">{new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        <Link href="/billing/new">
          <Button variant="accent" size="sm">
            <Receipt size={15} />
            New Invoice
          </Button>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Today's Revenue"
          value={formatCurrency(todayRev.total)}
          sub={`Cash: ${formatCurrency(todayRev.cash)} | GPay: ${formatCurrency(todayRev.gpay)}`}
          icon={<IndianRupee size={18} />}
          color="navy"
        />
        <StatCard
          label="Today's Orders"
          value={String(todayOrders)}
          sub="Confirmed invoices"
          icon={<Receipt size={18} />}
          color="amber"
        />
        <StatCard
          label="Total Outstanding"
          value={formatCurrency(totalOutstanding)}
          sub="Across all dealers"
          icon={<TrendingUp size={18} />}
          color={totalOutstanding > 100000 ? 'red' : 'green'}
        />
        <StatCard
          label="Alerts"
          value={String(lowStock.length + expiring.length)}
          sub={`${lowStock.length} low stock · ${expiring.length} expiring`}
          icon={<AlertTriangle size={18} />}
          color={lowStock.length + expiring.length > 0 ? 'red' : 'green'}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Revenue — Last 7 Days</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v) => [formatCurrency(v as number), 'Revenue']} contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E2E8F0' }} />
                <Bar dataKey="revenue" fill="#0F172A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Products (This Week)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topProductData.length === 0 ? (
              <p className="text-sm text-[#64748B]">No data yet</p>
            ) : topProductData.map((p, i) => (
              <div key={i} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#0F172A] font-medium truncate flex-1 pr-2">{p.name}</span>
                  <span className="text-xs text-[#64748B] shrink-0">{formatCurrency(p.revenue)}</span>
                </div>
                <div className="w-full bg-[#F1F5F9] rounded-full h-1.5">
                  <div
                    className="bg-[#F59E0B] h-1.5 rounded-full"
                    style={{ width: `${(p.revenue / (topProductData[0]?.revenue || 1)) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Today's payment breakdown */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Cash', amount: todayRev.cash, color: 'bg-green-100 text-green-800' },
          { label: 'GPay / UPI', amount: todayRev.gpay, color: 'bg-blue-100 text-blue-800' },
          { label: 'Bank Transfer', amount: todayRev.bank, color: 'bg-purple-100 text-purple-800' },
          { label: 'Credit', amount: todayRev.credit, color: 'bg-amber-100 text-amber-800' },
        ].map(m => (
          <div key={m.label} className={`rounded-xl p-4 ${m.color}`}>
            <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{m.label}</p>
            <p className="text-lg font-bold mt-1">{formatCurrency(m.amount)}</p>
          </div>
        ))}
      </div>

      {/* Alerts */}
      {(lowStock.length > 0 || expiring.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {lowStock.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-amber-700">
                  <Package size={16} /> Low Stock ({lowStock.length})
                </CardTitle>
                <Link href="/inventory"><Button variant="ghost" size="sm">View all <ArrowRight size={13} /></Button></Link>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {lowStock.slice(0, 5).map(({ product, qty }) => (
                  <div key={product.id} className="flex items-center justify-between py-1.5 border-b border-[#F1F5F9] last:border-0">
                    <div>
                      <p className="text-sm font-medium">{product.name}</p>
                      <p className="text-xs text-[#64748B]">{product.category} · Min: {product.min_stock}</p>
                    </div>
                    <Badge variant="warning">{qty} left</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {expiring.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-red-700">
                  <Clock size={16} /> Expiring Soon ({expiring.length})
                </CardTitle>
                <Link href="/inventory"><Button variant="ghost" size="sm">View all <ArrowRight size={13} /></Button></Link>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {expiring.slice(0, 5).map(batch => {
                  const prod = state.products.find(p => p.id === batch.product_id);
                  const daysLeft = daysDiff(batch.expiry_date);
                  return (
                    <div key={batch.id} className="flex items-center justify-between py-1.5 border-b border-[#F1F5F9] last:border-0">
                      <div>
                        <p className="text-sm font-medium">{prod?.name}</p>
                        <p className="text-xs text-[#64748B]">Batch: {batch.batch_number} · Qty: {batch.qty_remaining}</p>
                      </div>
                      <Badge variant={daysLeft <= 7 ? 'danger' : 'warning'}>
                        {daysLeft <= 0 ? 'Expired' : `${daysLeft}d`}
                      </Badge>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Recent invoices */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Invoices</CardTitle>
          <Link href="/billing"><Button variant="ghost" size="sm">View all <ArrowRight size={13} /></Button></Link>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-[#F1F5F9]">
            {state.invoices.slice(-5).reverse().map(inv => {
              const dealer = state.dealers.find(d => d.id === inv.dealer_id);
              return (
                <Link key={inv.id} href={`/billing/${inv.id}`} className="flex items-center justify-between px-6 py-3 hover:bg-[#F8FAFC] transition-colors">
                  <div>
                    <p className="text-sm font-semibold">{inv.invoice_number}</p>
                    <p className="text-xs text-[#64748B]">{dealer?.name} · {formatDate(inv.date)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={inv.status} />
                    <span className="text-sm font-bold">{formatCurrency(inv.total)}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
