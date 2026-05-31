'use client';
import { useState } from 'react';
import { Save, Plus, Edit2, ToggleLeft, ToggleRight, Shield, AlertTriangle, RefreshCw } from 'lucide-react';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input, SelectInput, Textarea } from '@/components/ui/input';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td, EmptyState } from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { generateId } from '@/lib/utils';
import type { User, UserRole, Settings, PricingRule, PricingRuleType, Warehouse } from '@/types';

type Tab = 'company' | 'pricing' | 'warehouses' | 'users';

export default function SettingsPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('company');
  const [settings, setSettings] = useState<Settings>({ ...state.settings });
  const [saving, setSaving] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');

  // User dialog
  const [userOpen, setUserOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [userForm, setUserForm] = useState<Omit<User, 'id'>>({ name: '', email: '', password: '', role: 'salesman', active: true });

  // Warehouse dialog
  const [whOpen, setWhOpen] = useState(false);
  const [editWh, setEditWh] = useState<Warehouse | null>(null);
  const [whForm, setWhForm] = useState<Omit<Warehouse, 'id'>>({ name: '', location: '', active: true });

  // Pricing rule dialog
  const [ruleOpen, setRuleOpen] = useState(false);
  const [editRule, setEditRule] = useState<PricingRule | null>(null);
  const [ruleForm, setRuleForm] = useState<Omit<PricingRule, 'id'>>({
    name: '', type: 'slab', product_id: '', category: '', min_qty: 0, max_qty: 99999,
    price: 0, discount_pct: 0, start_date: '', end_date: '', dealer_ids: [], region: '', active: true,
    combo_items: [], combo_discount_pct: 0,
  });

  async function saveSettings() {
    setSaving(true);
    await new Promise(r => setTimeout(r, 200));
    dispatch({ type: 'UPDATE_SETTINGS', payload: settings });
    toast('Settings saved');
    setSaving(false);
  }

  function openWhDialog(w?: Warehouse) {
    if (w) {
      setEditWh(w);
      setWhForm({ name: w.name, location: w.location, active: w.active });
    } else {
      setEditWh(null);
      setWhForm({ name: '', location: '', active: true });
    }
    setWhOpen(true);
  }

  function saveWarehouse() {
    if (!whForm.name) return;
    if (editWh) {
      dispatch({ type: 'UPDATE_WAREHOUSE', payload: { ...editWh, ...whForm } });
      toast('Warehouse updated');
    } else {
      dispatch({ type: 'ADD_WAREHOUSE', payload: { ...whForm, id: generateId() } });
      toast('Warehouse added');
    }
    setWhOpen(false);
  }

  function openUserDialog(u?: User) {
    if (u) {
      setEditUser(u);
      setUserForm({ name: u.name, email: u.email, password: u.password, role: u.role, active: u.active });
    } else {
      setEditUser(null);
      setUserForm({ name: '', email: '', password: '', role: 'salesman', active: true });
    }
    setUserOpen(true);
  }

  async function saveUser() {
    if (!userForm.name || !userForm.email) return;
    if (editUser) {
      dispatch({ type: 'UPDATE_USER', payload: { ...editUser, ...userForm } });
      toast('User updated');
    } else {
      dispatch({ type: 'ADD_USER', payload: { ...userForm, id: generateId() } });
      toast('User added');
    }
    setUserOpen(false);
  }

  function openRuleDialog(r?: PricingRule) {
    if (r) {
      setEditRule(r);
      setRuleForm({ name: r.name, type: r.type, product_id: r.product_id, category: r.category, min_qty: r.min_qty, max_qty: r.max_qty, price: r.price, discount_pct: r.discount_pct, start_date: r.start_date, end_date: r.end_date, dealer_ids: r.dealer_ids, region: r.region, active: r.active, combo_items: r.combo_items || [], combo_discount_pct: r.combo_discount_pct || 0 });
    } else {
      setEditRule(null);
      setRuleForm({ name: '', type: 'slab', product_id: '', category: '', min_qty: 0, max_qty: 99999, price: 0, discount_pct: 0, start_date: '', end_date: '', dealer_ids: [], region: '', active: true, combo_items: [], combo_discount_pct: 0 });
    }
    setRuleOpen(true);
  }

  function saveRule() {
    if (!ruleForm.name) return;
    if (editRule) {
      dispatch({ type: 'UPDATE_PRICING_RULE', payload: { ...editRule, ...ruleForm } });
      toast('Rule updated');
    } else {
      dispatch({ type: 'ADD_PRICING_RULE', payload: { ...ruleForm, id: generateId() } });
      toast('Rule added');
    }
    setRuleOpen(false);
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'company', label: 'Company & Invoice' },
    { key: 'pricing', label: 'Pricing Rules' },
    { key: 'warehouses', label: 'Warehouses' },
    { key: 'users', label: 'Users & Roles' },
  ];

  const categories = [...new Set(state.products.map(p => p.category))];

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">Settings</h1>

      <div className="border-b border-[#E2E8F0] flex gap-0">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t.key ? 'border-[#0F172A] text-[#0F172A]' : 'border-transparent text-[#64748B] hover:text-[#0F172A]'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Company & Invoice Settings */}
      {tab === 'company' && (
        <div className="space-y-5 max-w-2xl">
          <Card>
            <CardHeader><CardTitle>Company Profile</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Input label="Company Name" value={settings.company_name} onChange={e => setSettings(s => ({ ...s, company_name: e.target.value }))} />
              <Textarea label="Company Address" value={settings.company_address} onChange={e => setSettings(s => ({ ...s, company_address: e.target.value }))} />
              <div className="grid grid-cols-2 gap-4">
                <Input label="Phone" value={settings.company_phone} onChange={e => setSettings(s => ({ ...s, company_phone: e.target.value }))} />
                <Input label="GST Number" value={settings.gst_number} onChange={e => setSettings(s => ({ ...s, gst_number: e.target.value }))} />
                <Input label="State Code" value={settings.state_code} onChange={e => setSettings(s => ({ ...s, state_code: e.target.value }))} placeholder="e.g. 09 for UP" />
                <Input label="UPI ID" value={settings.upi_id} onChange={e => setSettings(s => ({ ...s, upi_id: e.target.value }))} placeholder="name@bank" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Invoice Configuration</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input label="Invoice Prefix" value={settings.invoice_prefix} onChange={e => setSettings(s => ({ ...s, invoice_prefix: e.target.value }))} placeholder="INV" />
                <Input label="Starting Number" type="number" value={settings.invoice_start} onChange={e => setSettings(s => ({ ...s, invoice_start: +e.target.value }))} />
              </div>
              <p className="text-xs text-[#64748B]">Preview: {settings.invoice_prefix}-{settings.invoice_start + state.invoices.length}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Alert Thresholds</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input label="Low Stock Alert (days of stock)" type="number" value={settings.low_stock_days} onChange={e => setSettings(s => ({ ...s, low_stock_days: +e.target.value }))} />
                <Input label="Expiry Warning (days before)" type="number" value={settings.expiry_warn_days} onChange={e => setSettings(s => ({ ...s, expiry_warn_days: +e.target.value }))} />
              </div>
              <SelectInput label="Credit Limit Policy"
                value={settings.credit_block}
                onChange={e => setSettings(s => ({ ...s, credit_block: e.target.value as 'hard' | 'soft' }))}
                options={[
                  { value: 'hard', label: 'Hard Block — Prevent new invoice when over limit' },
                  { value: 'soft', label: 'Soft Warning — Show alert but allow invoice' },
                ]}
              />
            </CardContent>
          </Card>

          <Button onClick={saveSettings} loading={saving}><Save size={15} /> Save Settings</Button>

          {/* Danger Zone */}
          <Card className="border-2 border-red-200 bg-red-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-700">
                <AlertTriangle size={18} className="text-red-600" />
                Danger Zone — Reset All Data
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-white rounded-xl p-4 border border-red-200">
                <p className="text-sm font-semibold text-red-800 mb-1">⚠️ This will delete EVERYTHING</p>
                <p className="text-xs text-red-700 mb-3">All invoices, dealers, products, stock, and payments will be permanently deleted. Company settings will reset to defaults. This cannot be undone!</p>
                <Button
                  variant="outline"
                  className="border-red-500 text-red-600 hover:bg-red-50 font-bold w-full text-base py-3"
                  onClick={() => { setResetConfirmText(''); setResetConfirmOpen(true); }}
                >
                  <RefreshCw size={16} /> 🗑️ Reset All Data (Fresh Start)
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Pricing Rules */}
      {tab === 'pricing' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#64748B]">Rules apply in priority: Offer → Dealer Rate Card → Slab → Standard Price</p>
            <Button size="sm" variant="accent" onClick={() => openRuleDialog()}><Plus size={14} /> Add Rule</Button>
          </div>

          <Card>
            <Table>
              <Thead>
                <Tr><Th>Rule Name</Th><Th>Type</Th><Th>Applies To</Th><Th>Qty Range</Th><Th>Discount</Th><Th>Validity</Th><Th>Status</Th><Th>Actions</Th></Tr>
              </Thead>
              <Tbody>
                {state.pricingRules.length === 0 ? <EmptyState message="No pricing rules configured" /> :
                  state.pricingRules.map(rule => (
                    <Tr key={rule.id}>
                      <Td className="font-semibold">{rule.name}</Td>
                      <Td><Badge variant={rule.type === 'offer' ? 'warning' : rule.type === 'slab' ? 'info' : 'default'}>{rule.type}</Badge></Td>
                      <Td>
                        {rule.product_id ? state.products.find(p => p.id === rule.product_id)?.name : rule.category ? `Category: ${rule.category}` : 'All products'}
                      </Td>
                      <Td className="text-xs">
                        {rule.type === 'slab' ? `${rule.min_qty}–${rule.max_qty === 99999 ? '∞' : rule.max_qty}` : '—'}
                      </Td>
                      <Td>
                        {rule.price > 0 ? `₹${rule.price}` : rule.discount_pct > 0 ? `${rule.discount_pct}% off` : '—'}
                      </Td>
                      <Td className="text-xs">
                        {rule.start_date || rule.end_date
                          ? `${rule.start_date || '∞'} → ${rule.end_date || '∞'}`
                          : 'Always'}
                      </Td>
                      <Td>
                        <StatusBadge status={rule.active ? 'active' : 'inactive'} />
                      </Td>
                      <Td>
                        <div className="flex gap-1">
                          <Button size="icon-sm" variant="ghost" onClick={() => openRuleDialog(rule)}><Edit2 size={13} /></Button>
                          <Button size="icon-sm" variant="ghost" onClick={() => {
                            dispatch({ type: 'UPDATE_PRICING_RULE', payload: { ...rule, active: !rule.active } });
                          }}>
                            {rule.active ? <ToggleRight size={13} className="text-green-600" /> : <ToggleLeft size={13} className="text-[#64748B]" />}
                          </Button>
                          <Button size="icon-sm" variant="ghost" onClick={() => {
                            dispatch({ type: 'DELETE_PRICING_RULE', payload: rule.id });
                            toast('Rule deleted');
                          }}>
                            <span className="text-red-500 text-xs">✕</span>
                          </Button>
                        </div>
                      </Td>
                    </Tr>
                  ))}
              </Tbody>
            </Table>
          </Card>
        </div>
      )}

      {/* Warehouses */}
      {tab === 'warehouses' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#64748B]">Manage stock locations. Each batch of inventory belongs to a warehouse.</p>
            <Button size="sm" variant="accent" onClick={() => openWhDialog()}><Plus size={14} /> Add Warehouse</Button>
          </div>
          <Card>
            <Table>
              <Thead><Tr><Th>Name</Th><Th>Location</Th><Th>Batches</Th><Th>Status</Th><Th>Actions</Th></Tr></Thead>
              <Tbody>
                {state.warehouses.length === 0 ? <EmptyState message="No warehouses" /> : state.warehouses.map(wh => {
                  const batchCount = state.batches.filter(b => b.warehouse_id === wh.id).length;
                  return (
                    <Tr key={wh.id}>
                      <Td className="font-semibold">{wh.name}</Td>
                      <Td className="text-[#64748B] text-sm">{wh.location}</Td>
                      <Td>{batchCount} batches</Td>
                      <Td><StatusBadge status={wh.active ? 'active' : 'inactive'} /></Td>
                      <Td>
                        <div className="flex gap-1">
                          <Button size="icon-sm" variant="ghost" onClick={() => openWhDialog(wh)}><Edit2 size={13} /></Button>
                          <Button size="icon-sm" variant="ghost" onClick={() => {
                            dispatch({ type: 'UPDATE_WAREHOUSE', payload: { ...wh, active: !wh.active } });
                          }}>
                            {wh.active ? <ToggleRight size={13} className="text-green-600" /> : <ToggleLeft size={13} className="text-[#64748B]" />}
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
      )}

      {/* Users */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-[#64748B]">
              <Shield size={14} />
              Role-based access control — each role sees only permitted modules
            </div>
            <Button size="sm" variant="accent" onClick={() => openUserDialog()}><Plus size={14} /> Add User</Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {(['admin', 'accountant', 'salesman', 'warehouse'] as UserRole[]).map(role => (
              <div key={role} className="bg-[#F8FAFC] rounded-xl p-4 border border-[#E2E8F0]">
                <p className="font-semibold capitalize text-sm text-[#0F172A]">{role}</p>
                <div className="mt-2 space-y-1 text-xs text-[#64748B]">
                  {role === 'admin' && ['Everything', 'Users & Settings', 'Delete & Override'].map(p => <div key={p}>✓ {p}</div>)}
                  {role === 'accountant' && ['Billing & Payments', 'Reports & Tally Export', 'View Pricing'].map(p => <div key={p}>✓ {p}</div>)}
                  {role === 'salesman' && ['Create Invoices', 'View Own Orders', 'View Dealers'].map(p => <div key={p}>✓ {p}</div>)}
                  {role === 'warehouse' && ['Stock Inward/Outward', 'View Inventory', 'Manual Adjustments'].map(p => <div key={p}>✓ {p}</div>)}
                </div>
              </div>
            ))}
          </div>

          <Card>
            <Table>
              <Thead><Tr><Th>Name</Th><Th>Email</Th><Th>Role</Th><Th>Status</Th><Th>Actions</Th></Tr></Thead>
              <Tbody>
                {state.users.length === 0 ? <EmptyState message="No users" /> : state.users.map(u => (
                  <Tr key={u.id}>
                    <Td className="font-semibold">{u.name}</Td>
                    <Td className="text-[#64748B] text-sm">{u.email}</Td>
                    <Td><Badge variant={u.role === 'admin' ? 'default' : u.role === 'accountant' ? 'info' : u.role === 'salesman' ? 'warning' : 'outline'} className="capitalize">{u.role}</Badge></Td>
                    <Td><StatusBadge status={u.active ? 'active' : 'inactive'} /></Td>
                    <Td>
                      <div className="flex gap-1">
                        <Button size="icon-sm" variant="ghost" onClick={() => openUserDialog(u)}><Edit2 size={13} /></Button>
                        <Button size="icon-sm" variant="ghost" onClick={() => {
                          if (u.id === state.currentUser?.id) { toast('Cannot deactivate yourself', 'error'); return; }
                          dispatch({ type: 'UPDATE_USER', payload: { ...u, active: !u.active } });
                        }}>
                          {u.active ? <ToggleRight size={13} className="text-green-600" /> : <ToggleLeft size={13} className="text-[#64748B]" />}
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Card>
        </div>
      )}

      {/* Warehouse Dialog */}
      <Dialog open={whOpen} onClose={() => setWhOpen(false)} title={editWh ? 'Edit Warehouse' : 'Add Warehouse'} size="md">
        <div className="p-6 space-y-4">
          <Input label="Warehouse Name *" value={whForm.name} onChange={e => setWhForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Main Godown" />
          <Input label="Location / Address" value={whForm.location} onChange={e => setWhForm(f => ({ ...f, location: e.target.value }))} placeholder="e.g. Sector 18, Noida" />
          <div className="flex items-center gap-3">
            <label className="text-xs font-medium">Active</label>
            <input type="checkbox" checked={whForm.active} onChange={e => setWhForm(f => ({ ...f, active: e.target.checked }))} className="w-4 h-4" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setWhOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={saveWarehouse} disabled={!whForm.name}>{editWh ? 'Update' : 'Add'} Warehouse</Button>
        </DialogFooter>
      </Dialog>

      {/* User Dialog */}
      <Dialog open={userOpen} onClose={() => setUserOpen(false)} title={editUser ? 'Edit User' : 'Add User'} size="md">
        <div className="p-6 space-y-4">
          <Input label="Name *" value={userForm.name} onChange={e => setUserForm(f => ({ ...f, name: e.target.value }))} />
          <Input label="Email *" type="email" value={userForm.email} onChange={e => setUserForm(f => ({ ...f, email: e.target.value }))} />
          <Input label="Password" type="password" value={userForm.password} onChange={e => setUserForm(f => ({ ...f, password: e.target.value }))} placeholder={editUser ? 'Leave blank to keep current' : 'Set password'} />
          <SelectInput label="Role" value={userForm.role} onChange={e => setUserForm(f => ({ ...f, role: e.target.value as UserRole }))}
            options={[{ value: 'admin', label: 'Admin' }, { value: 'accountant', label: 'Accountant' }, { value: 'salesman', label: 'Salesman' }, { value: 'warehouse', label: 'Warehouse' }]} />
          <div className="flex items-center gap-3">
            <label className="text-xs font-medium">Active</label>
            <input type="checkbox" checked={userForm.active} onChange={e => setUserForm(f => ({ ...f, active: e.target.checked }))} className="w-4 h-4" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setUserOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={saveUser} disabled={!userForm.name || !userForm.email}>{editUser ? 'Update' : 'Add'} User</Button>
        </DialogFooter>
      </Dialog>

      {/* Reset Confirmation Dialog */}
      <Dialog open={resetConfirmOpen} onClose={() => setResetConfirmOpen(false)} title="⚠️ Confirm Reset All Data" size="md">
        <div className="p-6 space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-xl p-4">
            <p className="text-sm font-bold text-red-800 mb-2">This will permanently delete:</p>
            <ul className="text-xs text-red-700 space-y-1 list-disc list-inside">
              <li>All {state.invoices.length} invoices</li>
              <li>All {state.dealers.length} dealers</li>
              <li>All {state.products.length} products & stock</li>
              <li>All {state.payments.length} payment records</li>
              <li>All users (except your current login)</li>
            </ul>
          </div>
          <p className="text-sm font-medium text-[#0F172A]">Type <strong>RESET</strong> below to confirm:</p>
          <Input
            label=""
            placeholder="Type RESET here"
            value={resetConfirmText}
            onChange={e => setResetConfirmText(e.target.value)}
            className="font-mono text-center text-lg tracking-widest"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setResetConfirmOpen(false)}>Cancel — Keep Data</Button>
          <Button
            size="sm"
            className="bg-red-600 hover:bg-red-700 text-white font-bold"
            disabled={resetConfirmText !== 'RESET'}
            onClick={() => {
              dispatch({ type: 'RESET_STATE' });
              setResetConfirmOpen(false);
              toast('All data has been reset to defaults', 'success');
            }}
          >
            <RefreshCw size={14} /> Yes, Reset Everything
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Pricing Rule Dialog */}
      <Dialog open={ruleOpen} onClose={() => setRuleOpen(false)} title={editRule ? 'Edit Pricing Rule' : 'Add Pricing Rule'} size="lg">
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Input label="Rule Name *" value={ruleForm.name} onChange={e => setRuleForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Diwali Special Offer" />
          </div>
          <SelectInput label="Rule Type" value={ruleForm.type} onChange={e => setRuleForm(f => ({ ...f, type: e.target.value as PricingRuleType }))}
            options={[{ value: 'slab', label: 'Quantity Slab' }, { value: 'offer', label: 'Offer / Festival' }, { value: 'combo', label: 'Combo Deal' }]} />
          <SelectInput label="Apply to Category" value={ruleForm.category} onChange={e => setRuleForm(f => ({ ...f, category: e.target.value }))}
            options={categories.map(c => ({ value: c, label: c }))} placeholder="All categories" />
          <SelectInput label="Apply to Product" value={ruleForm.product_id} onChange={e => setRuleForm(f => ({ ...f, product_id: e.target.value }))}
            options={state.products.map(p => ({ value: p.id, label: p.name }))} placeholder="All products" />
          {ruleForm.type === 'slab' && (
            <>
              <Input label="Min Qty" type="number" value={ruleForm.min_qty} onChange={e => setRuleForm(f => ({ ...f, min_qty: +e.target.value }))} />
              <Input label="Max Qty (99999 = unlimited)" type="number" value={ruleForm.max_qty} onChange={e => setRuleForm(f => ({ ...f, max_qty: +e.target.value }))} />
            </>
          )}
          <Input label="Override Price (₹) — 0 to use discount%" type="number" value={ruleForm.price || ''} onChange={e => setRuleForm(f => ({ ...f, price: +e.target.value }))} />
          <Input label="Discount %" type="number" value={ruleForm.discount_pct || ''} onChange={e => setRuleForm(f => ({ ...f, discount_pct: +e.target.value }))} />
          {ruleForm.type === 'offer' && (
            <>
              <Input label="Start Date" type="date" value={ruleForm.start_date} onChange={e => setRuleForm(f => ({ ...f, start_date: e.target.value }))} />
              <Input label="End Date" type="date" value={ruleForm.end_date} onChange={e => setRuleForm(f => ({ ...f, end_date: e.target.value }))} />
            </>
          )}
          <div className="flex items-center gap-3 col-span-full">
            <label className="text-xs font-medium">Active</label>
            <input type="checkbox" checked={ruleForm.active} onChange={e => setRuleForm(f => ({ ...f, active: e.target.checked }))} className="w-4 h-4" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setRuleOpen(false)}>Cancel</Button>
          <Button variant="accent" size="sm" onClick={saveRule} disabled={!ruleForm.name}>{editRule ? 'Update' : 'Add'} Rule</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
