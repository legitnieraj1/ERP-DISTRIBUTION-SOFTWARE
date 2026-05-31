'use client';

import { createContext, useContext, useReducer, useEffect, type ReactNode, createElement } from 'react';
import type { AppState, AppAction, User, Dealer, Product, Batch, StockEntry, Invoice, Payment, PricingRule, DealerPrice, Settings, Warehouse, Quotation, StockAudit } from '@/types';

const STORAGE_KEY = 'distribution_erp_state_v2';

const seedSettings: Settings = {
  company_name: 'Sharma Snacks & Sweets Distributors',
  company_address: '12, Gandhi Market, Sector 5, Noida, UP - 201301',
  company_phone: '+91 98765 43210',
  gst_number: '09AABCS1429B1Z1',
  state_code: '09',
  upi_id: 'sharma.snacks@okicici',
  invoice_prefix: 'INV',
  invoice_start: 1001,
  quotation_prefix: 'QUO',
  quotation_start: 1001,
  low_stock_days: 10,
  expiry_warn_days: 30,
  credit_block: 'soft',
  logo: '',
};

const seedUsers: User[] = [
  { id: 'u1', name: 'Rajesh Sharma', email: 'admin@erp.com', password: 'admin123', role: 'admin', active: true },
  { id: 'u2', name: 'Priya Accountant', email: 'accountant@erp.com', password: 'acc123', role: 'accountant', active: true },
  { id: 'u3', name: 'Amit Salesman', email: 'salesman@erp.com', password: 'sales123', role: 'salesman', active: true },
  { id: 'u4', name: 'Suresh Warehouse', email: 'warehouse@erp.com', password: 'wh123', role: 'warehouse', active: true },
];

const seedWarehouses: Warehouse[] = [
  { id: 'wh1', name: 'Main Godown', location: 'Sector 5, Noida', active: true },
  { id: 'wh2', name: 'Delhi Branch', location: 'Laxmi Nagar, Delhi', active: true },
];

const seedDealers: Dealer[] = [
  {
    id: 'd1', name: 'Gupta General Store', phone: '9876543001',
    address: 'Shop 12, Laxmi Nagar Market, Delhi - 110092',
    region: 'Delhi East', gst_number: '07ABCPG1234A1Z5', state_code: '07',
    payment_terms: 'credit_15', credit_limit: 50000, discount_pct: 2,
    salesman_id: 'u3', active: true, created_at: '2024-01-15',
  },
  {
    id: 'd2', name: 'Ramesh Tea Stall', phone: '9876543002',
    address: 'Near Bus Stand, Sector 18, Noida - 201301',
    region: 'Noida', gst_number: '', state_code: '09',
    payment_terms: 'cash', credit_limit: 10000, discount_pct: 0,
    salesman_id: 'u3', active: true, created_at: '2024-02-10',
  },
  {
    id: 'd3', name: 'Hotel Surya Palace', phone: '9876543003',
    address: '45 MG Road, Ghaziabad - 201001',
    region: 'Ghaziabad', gst_number: '09XYZPH5678B1Z2', state_code: '09',
    payment_terms: 'credit_30', credit_limit: 100000, discount_pct: 5,
    salesman_id: 'u3', active: true, created_at: '2024-01-20',
  },
];

const seedProducts: Product[] = [
  { id: 'p1', sku: 'LAYS001', name: "Lay's Classic Salted (26g)", category: 'Chips', unit: 'Box (48 pcs)', purchase_price: 480, selling_price: 600, gst_rate: 12, hsn: '19042000', min_stock: 10, active: true },
  { id: 'p2', sku: 'KURKURE01', name: 'Kurkure Masala Munch (90g)', category: 'Chips', unit: 'Box (24 pcs)', purchase_price: 360, selling_price: 460, gst_rate: 12, hsn: '19042000', min_stock: 8, active: true },
  { id: 'p3', sku: 'HALDIRAM01', name: 'Haldiram Aloo Bhujia (400g)', category: 'Namkeen', unit: 'Box (24 pcs)', purchase_price: 840, selling_price: 1080, gst_rate: 12, hsn: '21069099', min_stock: 5, active: true },
  { id: 'p4', sku: 'HALDIRAM02', name: 'Haldiram Moong Dal (200g)', category: 'Namkeen', unit: 'Box (24 pcs)', purchase_price: 480, selling_price: 600, gst_rate: 12, hsn: '21069099', min_stock: 5, active: true },
  { id: 'p5', sku: 'BIKAJI01', name: 'Bikaji Rasgulla Sweets 500g', category: 'Sweets', unit: 'Box (12 pcs)', purchase_price: 1080, selling_price: 1440, gst_rate: 5, hsn: '17049099', min_stock: 4, active: true },
  { id: 'p6', sku: 'DAIRY01', name: 'Dairy Milk Chocolate 40g', category: 'Sweets', unit: 'Box (60 pcs)', purchase_price: 900, selling_price: 1200, gst_rate: 18, hsn: '18062000', min_stock: 10, active: true },
  { id: 'p7', sku: 'PEPSI01', name: 'Pepsi 600ml', category: 'Beverages', unit: 'Case (24 bottles)', purchase_price: 360, selling_price: 480, gst_rate: 12, hsn: '22021000', min_stock: 20, active: true },
  { id: 'p8', sku: 'LIMCA01', name: 'Limca 600ml', category: 'Beverages', unit: 'Case (24 bottles)', purchase_price: 340, selling_price: 450, gst_rate: 12, hsn: '22021000', min_stock: 15, active: true },
  { id: 'p9', sku: 'PARLE01', name: 'Parle-G Biscuits 799g', category: 'Biscuits', unit: 'Box (12 pcs)', purchase_price: 480, selling_price: 600, gst_rate: 0, hsn: '19053100', min_stock: 10, active: true },
  { id: 'p10', sku: 'MAGGI01', name: 'Maggi 2-Min Noodles 70g', category: 'Instant Food', unit: 'Box (36 pcs)', purchase_price: 560, selling_price: 720, gst_rate: 12, hsn: '19023090', min_stock: 8, active: true },
];

const seedBatches: Batch[] = [
  { id: 'b1', product_id: 'p1', warehouse_id: 'wh1', batch_number: 'B2024001', mfg_date: '2024-01-01', expiry_date: '2024-12-31', qty_remaining: 25 },
  { id: 'b2', product_id: 'p1', warehouse_id: 'wh1', batch_number: 'B2024002', mfg_date: '2024-06-01', expiry_date: '2025-05-31', qty_remaining: 30 },
  { id: 'b3', product_id: 'p2', warehouse_id: 'wh1', batch_number: 'B2024003', mfg_date: '2024-02-01', expiry_date: '2025-01-31', qty_remaining: 20 },
  { id: 'b4', product_id: 'p2', warehouse_id: 'wh2', batch_number: 'B2024004', mfg_date: '2024-07-01', expiry_date: '2025-06-30', qty_remaining: 15 },
  { id: 'b5', product_id: 'p3', warehouse_id: 'wh1', batch_number: 'B2024005', mfg_date: '2024-03-01', expiry_date: '2025-02-28', qty_remaining: 12 },
  { id: 'b6', product_id: 'p3', warehouse_id: 'wh2', batch_number: 'B2024006', mfg_date: '2024-08-01', expiry_date: '2025-07-31', qty_remaining: 18 },
  { id: 'b7', product_id: 'p4', warehouse_id: 'wh1', batch_number: 'B2024007', mfg_date: '2024-04-01', expiry_date: '2025-03-31', qty_remaining: 10 },
  { id: 'b8', product_id: 'p5', warehouse_id: 'wh1', batch_number: 'B2024008', mfg_date: '2024-05-01', expiry_date: '2024-11-30', qty_remaining: 5 },
  { id: 'b9', product_id: 'p6', warehouse_id: 'wh1', batch_number: 'B2024009', mfg_date: '2024-01-15', expiry_date: '2025-01-14', qty_remaining: 22 },
  { id: 'b10', product_id: 'p7', warehouse_id: 'wh1', batch_number: 'B2024010', mfg_date: '2024-06-15', expiry_date: '2024-12-14', qty_remaining: 40 },
  { id: 'b11', product_id: 'p8', warehouse_id: 'wh2', batch_number: 'B2024011', mfg_date: '2024-07-01', expiry_date: '2024-12-31', qty_remaining: 35 },
  { id: 'b12', product_id: 'p9', warehouse_id: 'wh1', batch_number: 'B2024012', mfg_date: '2024-03-01', expiry_date: '2025-02-28', qty_remaining: 50 },
  { id: 'b13', product_id: 'p10', warehouse_id: 'wh1', batch_number: 'B2024013', mfg_date: '2024-05-01', expiry_date: '2025-04-30', qty_remaining: 28 },
  { id: 'b14', product_id: 'p10', warehouse_id: 'wh2', batch_number: 'B2024014', mfg_date: '2024-09-01', expiry_date: '2025-08-31', qty_remaining: 30 },
  { id: 'b15', product_id: 'p4', warehouse_id: 'wh2', batch_number: 'B2024015', mfg_date: '2024-09-01', expiry_date: '2025-08-31', qty_remaining: 14 },
];

const seedStockEntries: StockEntry[] = [
  { id: 'se1', product_id: 'p1', batch_id: 'b1', warehouse_id: 'wh1', type: 'purchase', qty: 50, reference_id: 'PO-001', date: '2024-01-05', notes: 'Initial purchase' },
  { id: 'se2', product_id: 'p1', batch_id: 'b2', warehouse_id: 'wh1', type: 'purchase', qty: 50, reference_id: 'PO-002', date: '2024-06-05', notes: 'Restock' },
  { id: 'se3', product_id: 'p2', batch_id: 'b3', warehouse_id: 'wh1', type: 'purchase', qty: 40, reference_id: 'PO-001', date: '2024-02-05', notes: '' },
  { id: 'se4', product_id: 'p3', batch_id: 'b5', warehouse_id: 'wh1', type: 'purchase', qty: 30, reference_id: 'PO-003', date: '2024-03-05', notes: '' },
];

const seedInvoices: Invoice[] = [
  {
    id: 'inv1', dealer_id: 'd1', invoice_number: 'INV-1001', date: '2024-10-01',
    type: 'gst', is_interstate: true, status: 'confirmed',
    items: [
      { id: 'ii1', product_id: 'p1', batch_id: 'b1', qty: 5, unit_price: 600, discount_pct: 2, gst_rate: 12, line_subtotal: 2940, line_tax: 352.8, line_total: 3292.8, applied_rule: 'Dealer Discount' },
      { id: 'ii2', product_id: 'p3', batch_id: 'b5', qty: 3, unit_price: 1080, discount_pct: 2, gst_rate: 12, line_subtotal: 3175.2, line_tax: 381.02, line_total: 3556.22, applied_rule: 'Dealer Discount' },
    ],
    payments: [{ mode: 'cash', amount: 3000, reference: '' }, { mode: 'gpay', amount: 3848.02, reference: 'GPY2024101' }],
    subtotal: 6115.2, tax_amount: 733.82, total: 6849.02,
    cancel_reason: '', notes: '', salesman_id: 'u3',
  },
  {
    id: 'inv2', dealer_id: 'd2', invoice_number: 'INV-1002', date: '2024-10-05',
    type: 'non_gst', is_interstate: false, status: 'confirmed',
    items: [
      { id: 'ii3', product_id: 'p9', batch_id: 'b12', qty: 10, unit_price: 600, discount_pct: 0, gst_rate: 0, line_subtotal: 6000, line_tax: 0, line_total: 6000, applied_rule: 'Standard Price' },
    ],
    payments: [{ mode: 'cash', amount: 6000, reference: '' }],
    subtotal: 6000, tax_amount: 0, total: 6000,
    cancel_reason: '', notes: '', salesman_id: 'u3',
  },
  {
    id: 'inv3', dealer_id: 'd3', invoice_number: 'INV-1003', date: '2024-10-10',
    type: 'gst', is_interstate: false, status: 'confirmed',
    items: [
      { id: 'ii4', product_id: 'p6', batch_id: 'b9', qty: 10, unit_price: 1140, discount_pct: 5, gst_rate: 18, line_subtotal: 10830, line_tax: 1949.4, line_total: 12779.4, applied_rule: 'Dealer Discount' },
      { id: 'ii5', product_id: 'p7', batch_id: 'b10', qty: 5, unit_price: 456, discount_pct: 5, gst_rate: 12, line_subtotal: 2166, line_tax: 259.92, line_total: 2425.92, applied_rule: 'Dealer Discount' },
    ],
    payments: [{ mode: 'credit', amount: 15205.32, reference: '' }],
    subtotal: 12996, tax_amount: 2209.32, total: 15205.32,
    cancel_reason: '', notes: 'Monthly hotel supply', salesman_id: 'u3',
  },
  {
    id: 'inv4', dealer_id: 'd3', invoice_number: 'INV-1004', date: '2024-10-15',
    type: 'gst', is_interstate: false, status: 'confirmed',
    items: [
      { id: 'ii6', product_id: 'p5', batch_id: 'b8', qty: 4, unit_price: 1368, discount_pct: 5, gst_rate: 5, line_subtotal: 5198.4, line_tax: 259.92, line_total: 5458.32, applied_rule: 'Dealer Discount' },
    ],
    payments: [{ mode: 'credit', amount: 5458.32, reference: '' }],
    subtotal: 5198.4, tax_amount: 259.92, total: 5458.32,
    cancel_reason: '', notes: '', salesman_id: 'u3',
  },
  {
    id: 'inv5', dealer_id: 'd1', invoice_number: 'INV-1005', date: '2024-10-18',
    type: 'gst', is_interstate: true, status: 'confirmed',
    items: [
      { id: 'ii7', product_id: 'p2', batch_id: 'b3', qty: 8, unit_price: 460, discount_pct: 2, gst_rate: 12, line_subtotal: 3603.2, line_tax: 432.38, line_total: 4035.58, applied_rule: 'Dealer Discount' },
      { id: 'ii8', product_id: 'p10', batch_id: 'b13', qty: 6, unit_price: 720, discount_pct: 2, gst_rate: 12, line_subtotal: 4233.6, line_tax: 508.03, line_total: 4741.63, applied_rule: 'Dealer Discount' },
    ],
    payments: [{ mode: 'bank', amount: 4000, reference: 'UTR2024181' }, { mode: 'credit', amount: 4777.21, reference: '' }],
    subtotal: 7836.8, tax_amount: 940.41, total: 8777.21,
    cancel_reason: '', notes: '', salesman_id: 'u3',
  },
];

const seedPayments: Payment[] = [
  { id: 'pay1', invoice_id: 'inv1', dealer_id: 'd1', date: '2024-10-01', amount: 3000, mode: 'cash', reference: '' },
  { id: 'pay2', invoice_id: 'inv1', dealer_id: 'd1', date: '2024-10-01', amount: 3849.02, mode: 'gpay', reference: 'GPY2024101' },
  { id: 'pay3', invoice_id: 'inv2', dealer_id: 'd2', date: '2024-10-05', amount: 6000, mode: 'cash', reference: '' },
  { id: 'pay4', invoice_id: 'inv5', dealer_id: 'd1', date: '2024-10-18', amount: 4000, mode: 'bank', reference: 'UTR2024181' },
];

const seedPricingRules: PricingRule[] = [
  {
    id: 'pr1', name: 'Bulk Chips Slab (11–50)', type: 'slab',
    product_id: '', category: 'Chips', min_qty: 11, max_qty: 50,
    price: 0, discount_pct: 3, start_date: '', end_date: '',
    dealer_ids: [], region: '', active: true, combo_items: [], combo_discount_pct: 0,
  },
  {
    id: 'pr2', name: 'Super Bulk Chips (51+)', type: 'slab',
    product_id: '', category: 'Chips', min_qty: 51, max_qty: 99999,
    price: 0, discount_pct: 7, start_date: '', end_date: '',
    dealer_ids: [], region: '', active: true, combo_items: [], combo_discount_pct: 0,
  },
  {
    id: 'pr3', name: 'Diwali Festival Offer - Sweets', type: 'offer',
    product_id: '', category: 'Sweets', min_qty: 0, max_qty: 99999,
    price: 0, discount_pct: 10, start_date: '2024-10-28', end_date: '2024-11-05',
    dealer_ids: [], region: '', active: true, combo_items: [], combo_discount_pct: 0,
  },
  {
    id: 'pr4', name: 'Lay\'s + Kurkure Combo', type: 'combo',
    product_id: '', category: '', min_qty: 0, max_qty: 99999,
    price: 0, discount_pct: 0, start_date: '', end_date: '',
    dealer_ids: [], region: '', active: true,
    combo_items: [{ product_id: 'p1', qty: 2 }, { product_id: 'p2', qty: 1 }],
    combo_discount_pct: 8,
  },
];

const seedDealerPrices: DealerPrice[] = [
  { id: 'dp1', dealer_id: 'd3', product_id: 'p1', price: 560 },
  { id: 'dp2', dealer_id: 'd3', product_id: 'p7', price: 460 },
];

function getInitialState(): AppState {
  return {
    currentUser: null,
    users: seedUsers,
    dealers: seedDealers,
    products: seedProducts,
    warehouses: seedWarehouses,
    batches: seedBatches,
    stockEntries: seedStockEntries,
    stockAudits: [],
    invoices: seedInvoices,
    quotations: [],
    payments: seedPayments,
    pricingRules: seedPricingRules,
    dealerPrices: seedDealerPrices,
    settings: seedSettings,
  };
}

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'LOAD_STATE':
      return {
        ...action.payload,
        warehouses: action.payload.warehouses?.length ? action.payload.warehouses : seedWarehouses,
        stockAudits: action.payload.stockAudits ?? [],
        quotations: action.payload.quotations ?? [],
      };
    case 'LOGIN': return { ...state, currentUser: action.payload };
    case 'LOGOUT': return { ...state, currentUser: null };

    case 'ADD_DEALER': return { ...state, dealers: [...state.dealers, action.payload] };
    case 'UPDATE_DEALER': return { ...state, dealers: state.dealers.map(d => d.id === action.payload.id ? action.payload : d) };
    case 'DELETE_DEALER': return { ...state, dealers: state.dealers.filter(d => d.id !== action.payload) };

    case 'ADD_PRODUCT': return { ...state, products: [...state.products, action.payload] };
    case 'UPDATE_PRODUCT': return { ...state, products: state.products.map(p => p.id === action.payload.id ? action.payload : p) };
    case 'DELETE_PRODUCT': return { ...state, products: state.products.filter(p => p.id !== action.payload) };

    case 'ADD_WAREHOUSE': return { ...state, warehouses: [...state.warehouses, action.payload] };
    case 'UPDATE_WAREHOUSE': return { ...state, warehouses: state.warehouses.map(w => w.id === action.payload.id ? action.payload : w) };

    case 'ADD_BATCH': return { ...state, batches: [...state.batches, action.payload] };
    case 'UPDATE_BATCH': return { ...state, batches: state.batches.map(b => b.id === action.payload.id ? action.payload : b) };

    case 'ADD_STOCK_ENTRY': return { ...state, stockEntries: [...state.stockEntries, action.payload] };
    case 'ADD_STOCK_AUDIT': return { ...state, stockAudits: [...state.stockAudits, action.payload] };
    case 'UPDATE_STOCK_AUDIT': return { ...state, stockAudits: state.stockAudits.map(a => a.id === action.payload.id ? action.payload : a) };

    case 'ADD_INVOICE': return { ...state, invoices: [...state.invoices, action.payload] };
    case 'UPDATE_INVOICE': return { ...state, invoices: state.invoices.map(i => i.id === action.payload.id ? action.payload : i) };

    case 'ADD_QUOTATION': return { ...state, quotations: [...state.quotations, action.payload] };
    case 'UPDATE_QUOTATION': return { ...state, quotations: state.quotations.map(q => q.id === action.payload.id ? action.payload : q) };

    case 'ADD_PAYMENT': return { ...state, payments: [...state.payments, action.payload] };

    case 'ADD_PRICING_RULE': return { ...state, pricingRules: [...state.pricingRules, action.payload] };
    case 'UPDATE_PRICING_RULE': return { ...state, pricingRules: state.pricingRules.map(r => r.id === action.payload.id ? action.payload : r) };
    case 'DELETE_PRICING_RULE': return { ...state, pricingRules: state.pricingRules.filter(r => r.id !== action.payload) };

    case 'SET_DEALER_PRICE': {
      const exists = state.dealerPrices.find(dp => dp.dealer_id === action.payload.dealer_id && dp.product_id === action.payload.product_id);
      if (exists) return { ...state, dealerPrices: state.dealerPrices.map(dp => dp.id === exists.id ? action.payload : dp) };
      return { ...state, dealerPrices: [...state.dealerPrices, action.payload] };
    }

    case 'ADD_USER': return { ...state, users: [...state.users, action.payload] };
    case 'UPDATE_USER': return { ...state, users: state.users.map(u => u.id === action.payload.id ? action.payload : u) };
    case 'UPDATE_SETTINGS': return { ...state, settings: action.payload };

    case 'RESET_STATE': {
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
      return { ...getInitialState(), currentUser: state.currentUser };
    }

    default: return state;
  }
}

interface StoreContextValue { state: AppState; dispatch: React.Dispatch<AppAction>; }
const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, getInitialState());

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) dispatch({ type: 'LOAD_STATE', payload: { ...JSON.parse(saved) as AppState, currentUser: null } });
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, currentUser: null })); }
    catch { /* ignore */ }
  }, [state]);

  return createElement(StoreContext.Provider, { value: { state, dispatch } }, children);
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}

// ─── Selectors ───────────────────────────────────────────────────────────────

export function getStockLevel(state: AppState, productId: string, warehouseId?: string): number {
  return state.batches
    .filter(b => b.product_id === productId && (!warehouseId || b.warehouse_id === warehouseId))
    .reduce((sum, b) => sum + b.qty_remaining, 0);
}

export function getDealerOutstanding(state: AppState, dealerId: string): number {
  const totalInvoiced = state.invoices
    .filter(i => i.dealer_id === dealerId && i.status === 'confirmed')
    .reduce((s, i) => s + i.total, 0);
  const totalPaid = state.payments
    .filter(p => p.dealer_id === dealerId && p.mode !== 'credit')
    .reduce((s, p) => s + p.amount, 0);
  return Math.max(0, totalInvoiced - totalPaid);
}

export function getNextInvoiceNumber(state: AppState): string {
  const { invoice_prefix, invoice_start } = state.settings;
  const maxNum = state.invoices.reduce((max, inv) => {
    const parts = inv.invoice_number.split('-');
    const num = parseInt(parts[parts.length - 1], 10);
    return isNaN(num) ? max : Math.max(max, num);
  }, invoice_start - 1);
  return `${invoice_prefix}-${maxNum + 1}`;
}

export function getNextQuotationNumber(state: AppState): string {
  const { quotation_prefix, quotation_start } = state.settings;
  const maxNum = state.quotations.reduce((max, q) => {
    const parts = q.quotation_number.split('-');
    const num = parseInt(parts[parts.length - 1], 10);
    return isNaN(num) ? max : Math.max(max, num);
  }, quotation_start - 1);
  return `${quotation_prefix}-${maxNum + 1}`;
}

export function getLowStockProducts(state: AppState) {
  return state.products.filter(p => p.active)
    .map(p => ({ product: p, qty: getStockLevel(state, p.id) }))
    .filter(({ product, qty }) => qty <= product.min_stock);
}

export function getExpiringBatches(state: AppState, days = 30): Batch[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + days);
  return state.batches.filter(b => b.qty_remaining > 0 && new Date(b.expiry_date) <= cutoff);
}

export function getTodayRevenue(state: AppState) {
  const todayStr = new Date().toISOString().split('T')[0];
  const result = { cash: 0, gpay: 0, bank: 0, credit: 0, total: 0 };
  state.invoices
    .filter(i => i.date === todayStr && i.status === 'confirmed')
    .forEach(inv => inv.payments.forEach(p => { result[p.mode] += p.amount; result.total += p.amount; }));
  return result;
}

export function getRevenueLastNDays(state: AppState, n: number) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (n - 1 - i));
    const dateStr = d.toISOString().split('T')[0];
    const revenue = state.invoices.filter(i => i.date === dateStr && i.status === 'confirmed').reduce((s, i) => s + i.total, 0);
    return { date: dateStr, revenue };
  });
}

export function getTopProducts(state: AppState, n = 5) {
  const map: Record<string, { product: Product; qty: number; revenue: number }> = {};
  state.invoices.filter(i => i.status === 'confirmed').forEach(inv =>
    inv.items.forEach(item => {
      const prod = state.products.find(p => p.id === item.product_id);
      if (!prod) return;
      if (!map[prod.id]) map[prod.id] = { product: prod, qty: 0, revenue: 0 };
      map[prod.id].qty += item.qty;
      map[prod.id].revenue += item.line_total;
    })
  );
  return Object.values(map).sort((a, b) => b.revenue - a.revenue).slice(0, n);
}

export function isInterState(dealerStateCode: string, companyStateCode: string): boolean {
  if (!dealerStateCode || !companyStateCode) return false;
  return dealerStateCode.trim() !== companyStateCode.trim();
}

export type { Product };
