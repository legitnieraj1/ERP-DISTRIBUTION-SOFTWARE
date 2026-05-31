export type UserRole = 'admin' | 'accountant' | 'salesman' | 'warehouse';

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  active: boolean;
}

export type PaymentTerms = 'cash' | 'credit_7' | 'credit_15' | 'credit_30';

export interface Dealer {
  id: string;
  name: string;
  phone: string;
  address: string;
  region: string;
  gst_number: string;
  state_code: string;
  payment_terms: PaymentTerms;
  credit_limit: number;
  discount_pct: number;
  salesman_id: string;
  active: boolean;
  created_at: string;
}

export type GSTRate = 0 | 5 | 12 | 18;

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  purchase_price: number;
  selling_price: number;
  gst_rate: GSTRate;
  hsn: string;
  min_stock: number;
  active: boolean;
}

export interface Warehouse {
  id: string;
  name: string;
  location: string;
  active: boolean;
}

export interface Batch {
  id: string;
  product_id: string;
  warehouse_id: string;
  batch_number: string;
  mfg_date: string;
  expiry_date: string;
  qty_remaining: number;
}

export type StockType = 'purchase' | 'return_in' | 'damage' | 'sale' | 'transfer' | 'writeoff' | 'adjustment';

export interface StockEntry {
  id: string;
  product_id: string;
  batch_id: string;
  warehouse_id: string;
  type: StockType;
  qty: number;
  reference_id: string;
  date: string;
  notes: string;
}

export interface StockAuditLine {
  product_id: string;
  batch_id: string;
  system_qty: number;
  physical_qty: number;
  variance: number;
}

export interface StockAudit {
  id: string;
  date: string;
  warehouse_id: string;
  lines: StockAuditLine[];
  notes: string;
  status: 'draft' | 'completed';
}

export type InvoiceStatus = 'draft' | 'confirmed' | 'cancelled';
export type InvoiceType = 'gst' | 'non_gst';

export interface InvoiceItem {
  id: string;
  product_id: string;
  batch_id: string;
  qty: number;
  unit_price: number;
  discount_pct: number;
  gst_rate: number;
  line_subtotal: number;
  line_tax: number;
  line_total: number;
  applied_rule: string;
}

export type PaymentMode = 'cash' | 'gpay' | 'bank' | 'credit';

export interface InvoicePayment {
  mode: PaymentMode;
  amount: number;
  reference: string;
}

export interface Invoice {
  id: string;
  dealer_id: string;
  invoice_number: string;
  date: string;
  type: InvoiceType;
  is_interstate: boolean;
  status: InvoiceStatus;
  items: InvoiceItem[];
  payments: InvoicePayment[];
  subtotal: number;
  tax_amount: number;
  total: number;
  cancel_reason: string;
  notes: string;
  salesman_id: string;
}

export type QuotationStatus = 'draft' | 'sent' | 'converted' | 'expired';

export interface Quotation {
  id: string;
  dealer_id: string;
  quotation_number: string;
  date: string;
  valid_until: string;
  type: InvoiceType;
  is_interstate: boolean;
  status: QuotationStatus;
  items: InvoiceItem[];
  subtotal: number;
  tax_amount: number;
  total: number;
  notes: string;
  salesman_id: string;
  converted_invoice_id: string;
}

export interface Payment {
  id: string;
  invoice_id: string;
  dealer_id: string;
  date: string;
  amount: number;
  mode: PaymentMode;
  reference: string;
}

export type PricingRuleType = 'slab' | 'offer' | 'combo';

export interface ComboItem {
  product_id: string;
  qty: number;
}

export interface PricingRule {
  id: string;
  name: string;
  type: PricingRuleType;
  product_id: string;
  category: string;
  min_qty: number;
  max_qty: number;
  price: number;
  discount_pct: number;
  start_date: string;
  end_date: string;
  dealer_ids: string[];
  region: string;
  active: boolean;
  combo_items: ComboItem[];
  combo_discount_pct: number;
}

export interface DealerPrice {
  id: string;
  dealer_id: string;
  product_id: string;
  price: number;
}

export interface Settings {
  company_name: string;
  company_address: string;
  company_phone: string;
  gst_number: string;
  state_code: string;
  upi_id: string;
  invoice_prefix: string;
  invoice_start: number;
  quotation_prefix: string;
  quotation_start: number;
  low_stock_days: number;
  expiry_warn_days: number;
  credit_block: 'hard' | 'soft';
  logo: string;
}

export interface AppState {
  currentUser: User | null;
  users: User[];
  dealers: Dealer[];
  products: Product[];
  warehouses: Warehouse[];
  batches: Batch[];
  stockEntries: StockEntry[];
  stockAudits: StockAudit[];
  invoices: Invoice[];
  quotations: Quotation[];
  payments: Payment[];
  pricingRules: PricingRule[];
  dealerPrices: DealerPrice[];
  settings: Settings;
}

export type AppAction =
  | { type: 'LOGIN'; payload: User }
  | { type: 'LOGOUT' }
  | { type: 'ADD_DEALER'; payload: Dealer }
  | { type: 'UPDATE_DEALER'; payload: Dealer }
  | { type: 'DELETE_DEALER'; payload: string }
  | { type: 'ADD_PRODUCT'; payload: Product }
  | { type: 'UPDATE_PRODUCT'; payload: Product }
  | { type: 'DELETE_PRODUCT'; payload: string }
  | { type: 'ADD_WAREHOUSE'; payload: Warehouse }
  | { type: 'UPDATE_WAREHOUSE'; payload: Warehouse }
  | { type: 'ADD_BATCH'; payload: Batch }
  | { type: 'UPDATE_BATCH'; payload: Batch }
  | { type: 'ADD_STOCK_ENTRY'; payload: StockEntry }
  | { type: 'ADD_STOCK_AUDIT'; payload: StockAudit }
  | { type: 'UPDATE_STOCK_AUDIT'; payload: StockAudit }
  | { type: 'ADD_INVOICE'; payload: Invoice }
  | { type: 'UPDATE_INVOICE'; payload: Invoice }
  | { type: 'ADD_QUOTATION'; payload: Quotation }
  | { type: 'UPDATE_QUOTATION'; payload: Quotation }
  | { type: 'ADD_PAYMENT'; payload: Payment }
  | { type: 'ADD_PRICING_RULE'; payload: PricingRule }
  | { type: 'UPDATE_PRICING_RULE'; payload: PricingRule }
  | { type: 'DELETE_PRICING_RULE'; payload: string }
  | { type: 'SET_DEALER_PRICE'; payload: DealerPrice }
  | { type: 'ADD_USER'; payload: User }
  | { type: 'UPDATE_USER'; payload: User }
  | { type: 'UPDATE_SETTINGS'; payload: Settings }
  | { type: 'LOAD_STATE'; payload: AppState }
  | { type: 'RESET_STATE' };
