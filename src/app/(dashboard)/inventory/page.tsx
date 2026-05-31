'use client';
import { useState, useMemo } from 'react';
import { Plus, AlertTriangle, Clock, Package, ClipboardList, Download } from 'lucide-react';
import { useStore, getStockLevel, getLowStockProducts, getExpiringBatches } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input, SelectInput, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent, StatCard } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td, EmptyState } from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { exportToExcel } from '@/lib/export';
import { formatCurrency, formatDate, generateId, today, daysDiff } from '@/lib/utils';
import type { StockType, StockAuditLine } from '@/types';

type Tab = 'stock' | 'inward' | 'audit' | 'lowstock' | 'expiry';

export default function InventoryPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('stock');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [inwardOpen, setInwardOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  const [inwardForm, setInwardForm] = useState({
    product_id: '', warehouse_id: '', batch_number: '', mfg_date: '', expiry_date: '',
    qty: '', purchase_price: '', notes: '',
  });

  const [manualForm, setManualForm] = useState({
    product_id: '', batch_id: '', type: 'damage' as StockType, qty: '', notes: '',
  });

  // Stock Audit state
  const [auditWarehouse, setAuditWarehouse] = useState('');
  const [auditLines, setAuditLines] = useState<Array<{ product_id: string; batch_id: string; system_qty: number; physical_qty: string }>>([]);
  const [auditNotes, setAuditNotes] = useState('');
  const [auditOpen, setAuditOpen] = useState(false);

  const lowStock = useMemo(() => getLowStockProducts(state), [state]);
  const expiring = useMemo(() => getExpiringBatches(state, state.settings.expiry_warn_days), [state]);

  const stockSummary = useMemo(() =>
    state.products.filter(p => p.active).map(p => {
      const qty = getStockLevel(state, p.id, warehouseFilter || undefined);
      const batches = state.batches.filter(b => b.product_id === p.id && b.qty_remaining > 0 && (!warehouseFilter || b.warehouse_id === warehouseFilter));
      return { product: p, qty, batches, value: qty * p.purchase_price };
    }),
    [state, warehouseFilter]
  );

  const totalValue = stockSummary.reduce((s, r) => s + r.value, 0);

  function startAudit() {
    if (!auditWarehouse) return;
    const lines = state.batches
      .filter(b => b.warehouse_id === auditWarehouse && b.qty_remaining > 0)
      .map(b => ({
        product_id: b.product_id,
        batch_id: b.id,
        system_qty: b.qty_remaining,
        physical_qty: String(b.qty_remaining),
      }));
    setAuditLines(lines);
    setAuditOpen(true);
  }

  function saveAudit() {
    const lines: StockAuditLine[] = auditLines.map(l => ({
      product_id: l.product_id,
      batch_id: l.batch_id,
      system_qty: l.system_qty,
      physical_qty: parseInt(l.physical_qty) || 0,
      variance: (parseInt(l.physical_qty) || 0) - l.system_qty,
    }));

    const audit = {
      id: generateId(),
      date: today(),
      warehouse_id: auditWarehouse,
      lines,
      notes: auditNotes,
      status: 'completed' as const,
    };
    dispatch({ type: 'ADD_STOCK_AUDIT', payload: audit });

    // Apply variances to batches
    lines.forEach(line => {
      if (line.variance !== 0) {
        const batch = state.batches.find(b => b.id === line.batch_id);
        if (batch) {
          dispatch({ type: 'UPDATE_BATCH', payload: { ...batch, qty_remaining: line.physical_qty } });
          dispatch({
            type: 'ADD_STOCK_ENTRY',
            payload: {
              id: generateId(), product_id: line.product_id, batch_id: line.batch_id,
              warehouse_id: auditWarehouse, type: 'adjustment', qty: Math.abs(line.variance),
              reference_id: audit.id, date: today(), notes: `Stock audit adjustment (${line.variance > 0 ? '+' : ''}${line.variance})`
            }
          });
        }
      }
    });

    toast(`Audit saved — ${lines.filter(l => l.variance !== 0).length} variances adjusted`);
    setAuditOpen(false);
    setAuditLines([]);
    setAuditNotes('');
  }

  async function exportAudit(auditId: string) {
    const audit = state.stockAudits.find(a => a.id === auditId);
    if (!audit) return;
    const wh = state.warehouses.find(w => w.id === audit.warehouse_id);
    const data = audit.lines.map(l => {
      const prod = state.products.find(p => p.id === l.product_id);
      const batch = state.batches.find(b => b.id === l.batch_id);
      return {
        Product: prod?.name || '',
        SKU: prod?.sku || '',
        Batch: batch?.batch_number || '',
        'System Qty': l.system_qty,
        'Physical Qty': l.physical_qty,
        Variance: l.variance,
        Status: l.variance === 0 ? 'OK' : l.variance > 0 ? 'Excess' : 'Short',
      };
    });
    await exportToExcel(data, `Stock_Audit_${wh?.name}_${audit.date}.xlsx`, 'Audit');
    toast('Audit exported');
  }

  async function addInward() {
    const { product_id, warehouse_id, batch_number, mfg_date, expiry_date, qty, purchase_price, notes } = inwardForm;
    if (!product_id || !batch_number || !qty) return;

    const whId = warehouse_id || state.warehouses[0]?.id || '';
    const batchId = generateId();
    dispatch({
      type: 'ADD_BATCH',
      payload: { id: batchId, product_id, warehouse_id: whId, batch_number, mfg_date, expiry_date, qty_remaining: +qty }
    });
    dispatch({
      type: 'ADD_STOCK_ENTRY',
      payload: { id: generateId(), product_id, batch_id: batchId, warehouse_id: whId, type: 'purchase', qty: +qty, reference_id: batch_number, date: today(), notes }
    });

    if (purchase_price) {
      const prod = state.products.find(p => p.id === product_id);
      if (prod) dispatch({ type: 'UPDATE_PRODUCT', payload: { ...prod, purchase_price: +purchase_price } });
    }

    toast('Stock inward recorded');
    setInwardOpen(false);
    setInwardForm({ product_id: '', warehouse_id: '', batch_number: '', mfg_date: '', expiry_date: '', qty: '', purchase_price: '', notes: '' });
  }

  async function addManualEntry() {
    const { product_id, batch_id, type, qty, notes } = manualForm;
    if (!product_id || !qty) return;

    const resolvedBatchId = batch_id || state.batches.find(b => b.product_id === product_id)?.id || '';
    const warehouseId = state.batches.find(b => b.id === resolvedBatchId)?.warehouse_id || '';

    dispatch({
      type: 'ADD_STOCK_ENTRY',
      payload: { id: generateId(), product_id, batch_id: resolvedBatchId, warehouse_id: warehouseId, type, qty: +qty, reference_id: '', date: today(), notes }
    });

    if (resolvedBatchId) {
      const batch = state.batches.find(b => b.id === resolvedBatchId);
      if (batch) {
        const delta = ['damage', 'writeoff', 'sale', 'transfer'].includes(type) ? -parseInt(qty) : +parseInt(qty);
        dispatch({ type: 'UPDATE_BATCH', payload: { ...batch, qty_remaining: Math.max(0, batch.qty_remaining + delta) } });
      }
    }

    toast('Stock entry recorded');
    setManualOpen(false);
    setManualForm({ product_id: '', batch_id: '', type: 'damage', qty: '', notes: '' });
  }

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: 'stock', label: 'Current Stock' },
    { key: 'inward', label: 'Stock Entries' },
    { key: 'audit', label: 'Stock Audit' },
    { key: 'lowstock', label: 'Low Stock', count: lowStock.length },
    { key: 'expiry', label: 'Expiry Alerts', count: expiring.length },
  ];

  const productBatches = manualForm.product_id
    ? state.batches.filter(b => b.product_id === manualForm.product_id && b.qty_remaining > 0)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Inventory</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setManualOpen(true)}>Manual Entry</Button>
          <Button variant="accent" size="sm" onClick={() => setInwardOpen(true)}><Plus size={15} /> Stock Inward</Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total SKUs" value={String(state.products.filter(p => p.active).length)} icon={<Package size={18} />} color="navy" />
        <StatCard label="Stock Value" value={formatCurrency(totalValue)} sub="At purchase price" icon={<Package size={18} />} color="amber" />
        <StatCard label="Low Stock" value={String(lowStock.length)} icon={<AlertTriangle size={18} />} color={lowStock.length > 0 ? 'red' : 'green'} />
        <StatCard label="Expiring Soon" value={String(expiring.length)} icon={<Clock size={18} />} color={expiring.length > 0 ? 'red' : 'green'} />
      </div>

      {/* Tabs */}
      <div className="border-b border-[#E2E8F0] flex gap-0 flex-wrap">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${tab === t.key ? 'border-[#0F172A] text-[#0F172A]' : 'border-transparent text-[#64748B] hover:text-[#0F172A]'}`}>
            {t.label}
            {t.count !== undefined && t.count > 0 && (
              <span className="w-4 h-4 rounded-full bg-red-500 text-white text-[9px] flex items-center justify-center">{t.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* Current Stock */}
      {tab === 'stock' && (
        <div className="space-y-4">
          {state.warehouses.length > 1 && (
            <div className="flex items-center gap-3">
              <SelectInput
                label=""
                className="w-56"
                value={warehouseFilter}
                onChange={e => setWarehouseFilter(e.target.value)}
                options={[{ value: '', label: 'All Warehouses' }, ...state.warehouses.map(w => ({ value: w.id, label: w.name }))]}
              />
              {warehouseFilter && <span className="text-sm text-[#64748B]">Showing: {state.warehouses.find(w => w.id === warehouseFilter)?.name}</span>}
            </div>
          )}
          <Card>
            <Table>
              <Thead>
                <Tr><Th>Product</Th><Th>Category</Th><Th>Batches</Th><Th>Total Qty</Th><Th>Min</Th><Th>Stock Value</Th><Th>Status</Th></Tr>
              </Thead>
              <Tbody>
                {stockSummary.length === 0 ? <EmptyState message="No products" /> : stockSummary.map(({ product: p, qty, batches, value }) => {
                  const low = qty <= p.min_stock;
                  return (
                    <Tr key={p.id}>
                      <Td>
                        <p className="font-medium">{p.name}</p>
                        <p className="text-xs text-[#64748B]">{p.sku} · {p.unit}</p>
                      </Td>
                      <Td><Badge variant="info">{p.category}</Badge></Td>
                      <Td>
                        {batches.map(b => {
                          const wh = state.warehouses.find(w => w.id === b.warehouse_id);
                          return (
                            <div key={b.id} className="text-xs">
                              <span className="font-mono">{b.batch_number}</span>
                              <span className="text-[#64748B] ml-1">({b.qty_remaining})</span>
                              {wh && !warehouseFilter && <span className="text-[#94A3B8] ml-1">[{wh.name}]</span>}
                              {daysDiff(b.expiry_date) <= 30 && <Badge variant="danger" className="ml-1">exp {daysDiff(b.expiry_date)}d</Badge>}
                            </div>
                          );
                        })}
                      </Td>
                      <Td><span className={`text-lg font-bold ${low ? 'text-red-600' : 'text-green-600'}`}>{qty}</span></Td>
                      <Td className="text-xs text-[#64748B]">{p.min_stock}</Td>
                      <Td>{formatCurrency(value)}</Td>
                      <Td>
                        {low ? <Badge variant="warning">Low Stock</Badge> : <Badge variant="success">OK</Badge>}
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </Card>
        </div>
      )}

      {/* Stock Entries */}
      {tab === 'inward' && (
        <Card>
          <Table>
            <Thead>
              <Tr><Th>Date</Th><Th>Product</Th><Th>Batch</Th><Th>Warehouse</Th><Th>Type</Th><Th>Qty</Th><Th>Reference</Th><Th>Notes</Th></Tr>
            </Thead>
            <Tbody>
              {state.stockEntries.length === 0 ? <EmptyState message="No stock entries yet" /> :
                [...state.stockEntries].reverse().map(se => {
                  const prod = state.products.find(p => p.id === se.product_id);
                  const batch = state.batches.find(b => b.id === se.batch_id);
                  const wh = state.warehouses.find(w => w.id === se.warehouse_id);
                  return (
                    <Tr key={se.id}>
                      <Td>{formatDate(se.date)}</Td>
                      <Td className="font-medium">{prod?.name}</Td>
                      <Td className="font-mono text-xs">{batch?.batch_number || '—'}</Td>
                      <Td className="text-xs text-[#64748B]">{wh?.name || '—'}</Td>
                      <Td><Badge variant={se.type === 'purchase' ? 'success' : se.type === 'damage' ? 'danger' : 'warning'}>{se.type}</Badge></Td>
                      <Td className={`font-bold ${['purchase', 'return_in', 'adjustment'].includes(se.type) ? 'text-green-600' : 'text-red-600'}`}>
                        {['purchase', 'return_in', 'adjustment'].includes(se.type) ? '+' : '-'}{se.qty}
                      </Td>
                      <Td className="font-mono text-xs">{se.reference_id || '—'}</Td>
                      <Td className="text-[#64748B] text-xs">{se.notes || '—'}</Td>
                    </Tr>
                  );
                })}
            </Tbody>
          </Table>
        </Card>
      )}

      {/* Stock Audit */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2"><ClipboardList size={16} /> Start New Audit</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-[#64748B]">Select a warehouse to audit. All current batch stock levels will be loaded. Enter physical counts and save to apply adjustments.</p>
              <div className="flex items-end gap-3">
                <SelectInput
                  label="Warehouse *"
                  className="w-64"
                  value={auditWarehouse}
                  onChange={e => setAuditWarehouse(e.target.value)}
                  options={state.warehouses.map(w => ({ value: w.id, label: w.name }))}
                  placeholder="Select warehouse"
                />
                <Button variant="accent" onClick={startAudit} disabled={!auditWarehouse}>
                  <ClipboardList size={14} /> Start Audit
                </Button>
              </div>
            </CardContent>
          </Card>

          {state.stockAudits.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Past Audits</CardTitle></CardHeader>
              <Table>
                <Thead><Tr><Th>Date</Th><Th>Warehouse</Th><Th>Lines</Th><Th>Variances</Th><Th>Status</Th><Th>Action</Th></Tr></Thead>
                <Tbody>
                  {[...state.stockAudits].reverse().map(audit => {
                    const wh = state.warehouses.find(w => w.id === audit.warehouse_id);
                    const variances = audit.lines.filter(l => l.variance !== 0).length;
                    return (
                      <Tr key={audit.id}>
                        <Td>{formatDate(audit.date)}</Td>
                        <Td className="font-medium">{wh?.name || '—'}</Td>
                        <Td>{audit.lines.length} products</Td>
                        <Td>
                          {variances > 0
                            ? <Badge variant="warning">{variances} variance{variances > 1 ? 's' : ''}</Badge>
                            : <Badge variant="success">No variances</Badge>
                          }
                        </Td>
                        <Td><Badge variant={audit.status === 'completed' ? 'success' : 'outline'}>{audit.status}</Badge></Td>
                        <Td>
                          <Button size="sm" variant="outline" onClick={() => exportAudit(audit.id)}>
                            <Download size={13} /> Export
                          </Button>
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </Card>
          )}
        </div>
      )}

      {/* Low Stock */}
      {tab === 'lowstock' && (
        <Card>
          {lowStock.length === 0 ? (
            <CardContent className="py-16 text-center text-[#64748B]">
              <div className="text-4xl mb-2">✅</div>
              <p className="font-medium">All stock levels are healthy</p>
            </CardContent>
          ) : (
            <Table>
              <Thead><Tr><Th>Product</Th><Th>Current Stock</Th><Th>Min Level</Th><Th>Shortage</Th><Th>Action</Th></Tr></Thead>
              <Tbody>
                {lowStock.map(({ product, qty }) => (
                  <Tr key={product.id}>
                    <Td>
                      <p className="font-medium">{product.name}</p>
                      <p className="text-xs text-[#64748B]">{product.category}</p>
                    </Td>
                    <Td><span className="text-red-600 font-bold text-lg">{qty}</span></Td>
                    <Td>{product.min_stock}</Td>
                    <Td><Badge variant="danger">{product.min_stock - qty} needed</Badge></Td>
                    <Td>
                      <Button size="sm" variant="outline" onClick={() => { setInwardForm(f => ({ ...f, product_id: product.id })); setInwardOpen(true); }}>
                        <Plus size={13} /> Restock
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </Card>
      )}

      {/* Expiry Alerts */}
      {tab === 'expiry' && (
        <Card>
          {expiring.length === 0 ? (
            <CardContent className="py-16 text-center text-[#64748B]">
              <div className="text-4xl mb-2">✅</div>
              <p className="font-medium">No products expiring soon</p>
            </CardContent>
          ) : (
            <Table>
              <Thead><Tr><Th>Product</Th><Th>Batch</Th><Th>Warehouse</Th><Th>Expiry Date</Th><Th>Days Left</Th><Th>Qty Remaining</Th><Th>Status</Th></Tr></Thead>
              <Tbody>
                {expiring.sort((a, b) => a.expiry_date.localeCompare(b.expiry_date)).map(batch => {
                  const prod = state.products.find(p => p.id === batch.product_id);
                  const wh = state.warehouses.find(w => w.id === batch.warehouse_id);
                  const d = daysDiff(batch.expiry_date);
                  return (
                    <Tr key={batch.id}>
                      <Td className="font-medium">{prod?.name}</Td>
                      <Td className="font-mono text-xs">{batch.batch_number}</Td>
                      <Td className="text-xs text-[#64748B]">{wh?.name || '—'}</Td>
                      <Td>{formatDate(batch.expiry_date)}</Td>
                      <Td>
                        <span className={`font-bold ${d <= 0 ? 'text-red-700' : d <= 7 ? 'text-red-500' : 'text-amber-600'}`}>
                          {d <= 0 ? 'Expired' : `${d} days`}
                        </span>
                      </Td>
                      <Td>{batch.qty_remaining}</Td>
                      <Td>
                        {d <= 0 ? <Badge variant="danger">Expired</Badge> : d <= 7 ? <Badge variant="danger">Critical</Badge> : <Badge variant="warning">Warning</Badge>}
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          )}
        </Card>
      )}

      {/* Stock Inward Dialog */}
      <Dialog open={inwardOpen} onClose={() => setInwardOpen(false)} title="Stock Inward Entry" size="lg">
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <SelectInput label="Product *" value={inwardForm.product_id}
            onChange={e => setInwardForm(f => ({ ...f, product_id: e.target.value }))}
            options={state.products.filter(p => p.active).map(p => ({ value: p.id, label: `${p.sku} — ${p.name}` }))}
            placeholder="Select product" />
          <SelectInput label="Warehouse *" value={inwardForm.warehouse_id}
            onChange={e => setInwardForm(f => ({ ...f, warehouse_id: e.target.value }))}
            options={state.warehouses.map(w => ({ value: w.id, label: w.name }))}
            placeholder="Select warehouse" />
          <Input label="Batch Number *" value={inwardForm.batch_number}
            onChange={e => setInwardForm(f => ({ ...f, batch_number: e.target.value }))} placeholder="e.g. B2024001" />
          <Input label="Manufacture Date" type="date" value={inwardForm.mfg_date}
            onChange={e => setInwardForm(f => ({ ...f, mfg_date: e.target.value }))} />
          <Input label="Expiry Date *" type="date" value={inwardForm.expiry_date}
            onChange={e => setInwardForm(f => ({ ...f, expiry_date: e.target.value }))} />
          <Input label="Quantity *" type="number" value={inwardForm.qty}
            onChange={e => setInwardForm(f => ({ ...f, qty: e.target.value }))} placeholder="0" />
          <Input label="Purchase Price (₹)" type="number" value={inwardForm.purchase_price}
            onChange={e => setInwardForm(f => ({ ...f, purchase_price: e.target.value }))} placeholder="Updates product cost" />
          <div className="md:col-span-2">
            <Textarea label="Notes" value={inwardForm.notes}
              onChange={e => setInwardForm(f => ({ ...f, notes: e.target.value }))} placeholder="Supplier name, PO number, etc." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setInwardOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={addInward} disabled={!inwardForm.product_id || !inwardForm.batch_number || !inwardForm.qty}>
            Record Inward
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Manual Entry Dialog */}
      <Dialog open={manualOpen} onClose={() => setManualOpen(false)} title="Manual Stock Adjustment" size="md">
        <div className="p-6 space-y-4">
          <SelectInput label="Product *" value={manualForm.product_id}
            onChange={e => setManualForm(f => ({ ...f, product_id: e.target.value, batch_id: '' }))}
            options={state.products.filter(p => p.active).map(p => ({ value: p.id, label: p.name }))}
            placeholder="Select product" />
          {productBatches.length > 0 && (
            <SelectInput label="Batch" value={manualForm.batch_id}
              onChange={e => setManualForm(f => ({ ...f, batch_id: e.target.value }))}
              options={productBatches.map(b => {
                const wh = state.warehouses.find(w => w.id === b.warehouse_id);
                return { value: b.id, label: `${b.batch_number} (${b.qty_remaining} left) — ${wh?.name || ''}` };
              })}
              placeholder="Select batch" />
          )}
          <SelectInput label="Entry Type *" value={manualForm.type}
            onChange={e => setManualForm(f => ({ ...f, type: e.target.value as StockType }))}
            options={[
              { value: 'return_in', label: 'Return Inward' },
              { value: 'damage', label: 'Damage / Loss' },
              { value: 'writeoff', label: 'Write Off' },
              { value: 'adjustment', label: 'Stock Adjustment' },
              { value: 'transfer', label: 'Transfer Out' },
            ]} />
          <Input label="Quantity *" type="number" value={manualForm.qty}
            onChange={e => setManualForm(f => ({ ...f, qty: e.target.value }))} />
          <Textarea label="Reason / Notes" value={manualForm.notes}
            onChange={e => setManualForm(f => ({ ...f, notes: e.target.value }))} />
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setManualOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={addManualEntry} disabled={!manualForm.product_id || !manualForm.qty}>
            Record Entry
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Stock Audit Entry Dialog */}
      <Dialog open={auditOpen} onClose={() => setAuditOpen(false)} title={`Stock Audit — ${state.warehouses.find(w => w.id === auditWarehouse)?.name}`} size="xl">
        <div className="p-6 space-y-4">
          <p className="text-sm text-[#64748B]">Enter the physical count for each batch. Variances will be automatically adjusted when you save.</p>
          <div className="max-h-96 overflow-y-auto">
            <Table>
              <Thead>
                <Tr><Th>Product</Th><Th>Batch</Th><Th>System Qty</Th><Th>Physical Qty</Th><Th>Variance</Th></Tr>
              </Thead>
              <Tbody>
                {auditLines.map((line, idx) => {
                  const prod = state.products.find(p => p.id === line.product_id);
                  const batch = state.batches.find(b => b.id === line.batch_id);
                  const physical = parseInt(line.physical_qty) || 0;
                  const variance = physical - line.system_qty;
                  return (
                    <Tr key={line.batch_id}>
                      <Td className="font-medium">{prod?.name}</Td>
                      <Td className="font-mono text-xs">{batch?.batch_number}</Td>
                      <Td>{line.system_qty}</Td>
                      <Td>
                        <input
                          type="number"
                          value={line.physical_qty}
                          onChange={e => setAuditLines(prev => prev.map((l, i) => i === idx ? { ...l, physical_qty: e.target.value } : l))}
                          className="w-20 text-center h-8 border border-[#E2E8F0] rounded text-sm focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
                        />
                      </Td>
                      <Td>
                        <span className={`font-bold ${variance === 0 ? 'text-green-600' : variance > 0 ? 'text-blue-600' : 'text-red-600'}`}>
                          {variance === 0 ? '✓' : variance > 0 ? `+${variance}` : variance}
                        </span>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </div>
          <Textarea label="Audit Notes" value={auditNotes} onChange={e => setAuditNotes(e.target.value)} placeholder="Any observations…" />
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setAuditOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={saveAudit} disabled={auditLines.length === 0}>
            Save Audit & Apply Adjustments
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
