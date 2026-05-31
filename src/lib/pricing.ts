import type { AppState, Product, Dealer, PricingRule, InvoiceItem } from '@/types';
import { generateId, today } from './utils';

export interface PriceResult {
  unit_price: number;
  discount_pct: number;
  applied_rule: string;
  gst_rate: number;
  line_subtotal: number;
  line_tax: number;
  line_total: number;
}

export interface ComboMatch {
  rule_id: string;
  rule_name: string;
  discount_pct: number;
}

/**
 * Priority order:
 * 1. Active date-bound Offer (type='offer')
 * 2. Dealer custom price (dealerPrices)
 * 3. Quantity slab (type='slab')
 * 4. Standard selling price + dealer discount
 */
export function applyPricingEngine(
  state: AppState,
  product: Product,
  dealer: Dealer,
  qty: number
): PriceResult {
  const todayStr = today();

  const offerRule = state.pricingRules
    .filter(r => r.active && r.type === 'offer')
    .filter(r => (!r.start_date || r.start_date <= todayStr) && (!r.end_date || r.end_date >= todayStr))
    .filter(r => matchesProduct(r, product))
    .find(r => !r.dealer_ids?.length || r.dealer_ids.includes(dealer.id));

  if (offerRule) {
    return buildResult(product, offerRule.price || product.selling_price, offerRule.discount_pct, dealer.discount_pct, qty, offerRule.name);
  }

  const dealerPrice = state.dealerPrices.find(
    dp => dp.dealer_id === dealer.id && dp.product_id === product.id
  );
  if (dealerPrice) {
    return buildResult(product, dealerPrice.price, 0, dealer.discount_pct, qty, 'Dealer Rate Card');
  }

  const slabRule = state.pricingRules
    .filter(r => r.active && r.type === 'slab')
    .filter(r => matchesProduct(r, product))
    .find(r => qty >= (r.min_qty ?? 0) && qty <= (r.max_qty ?? 99999));

  if (slabRule) {
    return buildResult(product, slabRule.price || product.selling_price, slabRule.discount_pct, dealer.discount_pct, qty, slabRule.name);
  }

  return buildResult(product, product.selling_price, 0, dealer.discount_pct, qty, dealer.discount_pct > 0 ? 'Dealer Discount' : 'Standard Price');
}

function matchesProduct(rule: PricingRule, product: Product): boolean {
  if (rule.product_id && rule.product_id !== product.id) return false;
  if (rule.category && rule.category !== product.category) return false;
  return true;
}

function buildResult(
  product: Product,
  basePrice: number,
  rulePct: number,
  dealerPct: number,
  qty: number,
  ruleName: string
): PriceResult {
  const afterRuleDiscount = basePrice * (1 - rulePct / 100);
  const afterDealerDiscount = afterRuleDiscount * (1 - dealerPct / 100);
  const unitPrice = Math.round(afterDealerDiscount * 100) / 100;
  const totalDiscount = rulePct + dealerPct;

  const line_subtotal = Math.round(unitPrice * qty * 100) / 100;
  const line_tax = product.gst_rate > 0
    ? Math.round((line_subtotal * product.gst_rate / 100) * 100) / 100
    : 0;
  const line_total = Math.round((line_subtotal + line_tax) * 100) / 100;

  return {
    unit_price: unitPrice,
    discount_pct: totalDiscount,
    applied_rule: ruleName,
    gst_rate: product.gst_rate,
    line_subtotal,
    line_tax,
    line_total,
  };
}

export function buildInvoiceItem(
  productId: string,
  batchId: string,
  qty: number,
  priceResult: PriceResult
): InvoiceItem {
  return {
    id: generateId(),
    product_id: productId,
    batch_id: batchId,
    qty,
    unit_price: priceResult.unit_price,
    discount_pct: priceResult.discount_pct,
    gst_rate: priceResult.gst_rate,
    line_subtotal: priceResult.line_subtotal,
    line_tax: priceResult.line_tax,
    line_total: priceResult.line_total,
    applied_rule: priceResult.applied_rule,
  };
}

export function calcInvoiceTotals(items: InvoiceItem[]): { subtotal: number; tax_amount: number; total: number } {
  const subtotal = Math.round(items.reduce((s, i) => s + i.line_subtotal, 0) * 100) / 100;
  const tax_amount = Math.round(items.reduce((s, i) => s + i.line_tax, 0) * 100) / 100;
  const total = Math.round((subtotal + tax_amount) * 100) / 100;
  return { subtotal, tax_amount, total };
}

export function isInterState(dealerStateCode: string, companyStateCode: string): boolean {
  return dealerStateCode.trim() !== companyStateCode.trim();
}

/**
 * Detect if current cart items satisfy any active combo rules.
 * Returns first matching combo rule, or null.
 */
export function detectCombo(
  state: AppState,
  cartItems: Array<{ product_id: string; qty: number }>
): ComboMatch | null {
  const comboRules = state.pricingRules.filter(r => r.active && r.type === 'combo' && r.combo_items?.length > 0);
  for (const rule of comboRules) {
    const allMatch = rule.combo_items.every(comboItem => {
      const cartItem = cartItems.find(c => c.product_id === comboItem.product_id);
      return cartItem && cartItem.qty >= comboItem.qty;
    });
    if (allMatch) {
      return { rule_id: rule.id, rule_name: rule.name, discount_pct: rule.combo_discount_pct };
    }
  }
  return null;
}

/** HSN summary supporting both intra-state (CGST+SGST) and inter-state (IGST) */
export function getHSNSummary(
  items: InvoiceItem[],
  state: AppState,
  is_interstate = false
): Array<{
  hsn: string; taxable: number; gst_rate: number;
  cgst: number; sgst: number; igst: number; total_tax: number;
}> {
  const map: Record<string, {
    hsn: string; taxable: number; gst_rate: number;
    cgst: number; sgst: number; igst: number; total_tax: number;
  }> = {};

  items.forEach(item => {
    const prod = state.products.find(p => p.id === item.product_id);
    if (!prod || prod.gst_rate === 0) return;
    const key = prod.hsn;
    if (!map[key]) {
      map[key] = { hsn: prod.hsn, taxable: 0, gst_rate: prod.gst_rate, cgst: 0, sgst: 0, igst: 0, total_tax: 0 };
    }
    map[key].taxable = Math.round((map[key].taxable + item.line_subtotal) * 100) / 100;
    if (is_interstate) {
      map[key].igst = Math.round((map[key].igst + item.line_tax) * 100) / 100;
    } else {
      map[key].cgst = Math.round((map[key].cgst + item.line_tax / 2) * 100) / 100;
      map[key].sgst = Math.round((map[key].sgst + item.line_tax / 2) * 100) / 100;
    }
    map[key].total_tax = Math.round((map[key].total_tax + item.line_tax) * 100) / 100;
  });

  return Object.values(map);
}
