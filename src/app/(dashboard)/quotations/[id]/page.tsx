'use client';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle, MessageCircle, Copy } from 'lucide-react';
import { useStore, getNextInvoiceNumber } from '@/lib/store';
import { generateInvoicePDF } from '@/lib/export';
import { getHSNSummary } from '@/lib/pricing';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, formatDate, generateId, today, daysDiff } from '@/lib/utils';

export default function QuotationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { state, dispatch } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [converting, setConverting] = useState(false);

  const quotationFound = state.quotations.find(q => q.id === id);
  const dealer = quotationFound ? state.dealers.find(d => d.id === quotationFound.dealer_id) : null;

  if (!quotationFound) return (
    <div className="text-center py-20">
      <p className="text-[#64748B]">Quotation not found</p>
      <Link href="/quotations"><Button variant="outline" size="sm" className="mt-4"><ArrowLeft size={14} /> Back</Button></Link>
    </div>
  );

  const quotation = quotationFound;
  const isInterstate = quotation.is_interstate;
  const hsnSummary = quotation.type === 'gst' ? getHSNSummary(quotation.items, state, isInterstate) : [];
  const daysLeft = daysDiff(quotation.valid_until);
  const isExpired = daysLeft < 0 && quotation.status !== 'converted';

  function markSent() {
    dispatch({ type: 'UPDATE_QUOTATION', payload: { ...quotation, status: 'sent' } });
    toast('Quotation marked as sent');
  }

  function shareWhatsApp() {
    const settings = state.settings;
    const msg = [
      `*${settings.company_name}*`,
      `Quotation: *${quotation.quotation_number}*`,
      `Date: ${formatDate(quotation.date)}`,
      `Valid until: ${formatDate(quotation.valid_until)}`,
      ``,
      quotation.items.map(item => {
        const prod = state.products.find(p => p.id === item.product_id);
        return `• ${prod?.name || ''} × ${item.qty} @ ${formatCurrency(item.unit_price)} = ${formatCurrency(item.line_total)}`;
      }).join('\n'),
      ``,
      `*Total: ${formatCurrency(quotation.total)}*`,
      quotation.notes ? `\n_${quotation.notes}_` : null,
      ``,
      `To place an order, reply to this message.`,
    ].filter(Boolean).join('\n');

    const phone = dealer?.phone?.replace(/\D/g, '') || '';
    const url = `https://wa.me/${phone.startsWith('91') ? phone : '91' + phone}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');

    if (quotation.status === 'draft') {
      dispatch({ type: 'UPDATE_QUOTATION', payload: { ...quotation, status: 'sent' } });
    }
  }

  async function convertToInvoice() {
    setConverting(true);
    const invoiceNumber = getNextInvoiceNumber(state);
    const invoice = {
      id: generateId(),
      dealer_id: quotation.dealer_id,
      invoice_number: invoiceNumber,
      date: today(),
      type: quotation.type,
      is_interstate: quotation.is_interstate,
      status: 'confirmed' as const,
      items: quotation.items,
      payments: [{ mode: 'credit' as const, amount: quotation.total, reference: '' }],
      subtotal: quotation.subtotal,
      tax_amount: quotation.tax_amount,
      total: quotation.total,
      cancel_reason: '',
      notes: `Converted from ${quotation.quotation_number}`,
      salesman_id: quotation.salesman_id,
    };

    dispatch({ type: 'ADD_INVOICE', payload: invoice });

    // Deduct stock (FIFO)
    quotation.items.forEach(item => {
      if (item.batch_id) {
        const batch = state.batches.find(b => b.id === item.batch_id);
        if (batch) {
          dispatch({ type: 'UPDATE_BATCH', payload: { ...batch, qty_remaining: Math.max(0, batch.qty_remaining - item.qty) } });
        }
      }
      const warehouseId = state.batches.find(b => b.id === item.batch_id)?.warehouse_id || '';
      dispatch({
        type: 'ADD_STOCK_ENTRY',
        payload: {
          id: generateId(), product_id: item.product_id, batch_id: item.batch_id,
          warehouse_id: warehouseId, type: 'sale', qty: item.qty,
          reference_id: invoice.id, date: today(), notes: `From quotation ${quotation.quotation_number}`
        }
      });
    });

    dispatch({ type: 'UPDATE_QUOTATION', payload: { ...quotation, status: 'converted', converted_invoice_id: invoice.id } });

    try {
      await generateInvoicePDF(state, invoice);
    } catch { /* noop */ }

    toast(`Converted to ${invoiceNumber}!`, 'success');
    setConverting(false);
    router.push(`/billing/${invoice.id}`);
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/quotations"><Button variant="ghost" size="icon"><ArrowLeft size={16} /></Button></Link>
          <div>
            <h1 className="text-xl font-bold">{quotation.quotation_number}</h1>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <StatusBadge status={quotation.status} />
              {isInterstate && <Badge variant="warning">Inter-State (IGST)</Badge>}
              {isExpired && <Badge variant="danger">Expired</Badge>}
              {quotation.status === 'sent' && daysLeft >= 0 && daysLeft <= 3 && (
                <Badge variant="warning">{daysLeft}d left</Badge>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-2 shrink-0 flex-wrap">
          {quotation.status !== 'converted' && quotation.status !== 'expired' && (
            <>
              <Button variant="outline" size="sm" onClick={shareWhatsApp}>
                <MessageCircle size={13} /> WhatsApp
              </Button>
              {quotation.status === 'draft' && (
                <Button variant="outline" size="sm" onClick={markSent}>
                  Mark Sent
                </Button>
              )}
              <Button variant="accent" size="sm" loading={converting} onClick={convertToInvoice}>
                <CheckCircle size={13} /> Convert to Invoice
              </Button>
            </>
          )}
          {quotation.status === 'converted' && quotation.converted_invoice_id && (
            <Link href={`/billing/${quotation.converted_invoice_id}`}>
              <Button variant="outline" size="sm"><Copy size={13} /> View Invoice</Button>
            </Link>
          )}
        </div>
      </div>

      {/* Header Info */}
      <Card>
        <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-6 py-5">
          <div>
            <p className="text-xs text-[#64748B] uppercase tracking-wide">Bill To</p>
            <p className="font-semibold text-sm mt-1">{dealer?.name}</p>
            <p className="text-xs text-[#64748B]">{dealer?.phone}</p>
            <p className="text-xs text-[#64748B]">{dealer?.address}</p>
            {dealer?.gst_number && <p className="text-xs font-mono mt-1">GST: {dealer.gst_number}</p>}
          </div>
          <div>
            <p className="text-xs text-[#64748B] uppercase tracking-wide">Quotation</p>
            <p className="text-sm mt-1 font-mono font-bold">{quotation.quotation_number}</p>
            <p className="text-sm">{formatDate(quotation.date)}</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B] uppercase tracking-wide">Validity</p>
            <p className="text-sm mt-1 font-medium">{formatDate(quotation.valid_until)}</p>
            <p className={`text-xs mt-0.5 ${isExpired ? 'text-red-600 font-medium' : daysLeft <= 3 ? 'text-amber-600' : 'text-[#64748B]'}`}>
              {isExpired ? 'Expired' : `${daysLeft} days remaining`}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B] uppercase tracking-wide">Amount</p>
            <p className="text-xs text-[#64748B] mt-1">Subtotal: {formatCurrency(quotation.subtotal)}</p>
            {quotation.type === 'gst' && isInterstate
              ? <p className="text-xs text-[#64748B]">IGST: {formatCurrency(quotation.tax_amount)}</p>
              : quotation.type === 'gst'
                ? <p className="text-xs text-[#64748B]">GST: {formatCurrency(quotation.tax_amount)}</p>
                : null
            }
            <p className="text-2xl font-bold mt-1">{formatCurrency(quotation.total)}</p>
          </div>
        </CardContent>
      </Card>

      {/* Line Items */}
      <Card>
        <CardHeader><CardTitle>Line Items</CardTitle></CardHeader>
        <Table>
          <Thead>
            <Tr>
              <Th>#</Th><Th>Product</Th><Th>HSN</Th><Th>Qty</Th><Th>Unit</Th>
              <Th>Price</Th><Th>Disc%</Th><Th>Subtotal</Th>
              {quotation.type === 'gst' && <><Th>GST%</Th><Th>{isInterstate ? 'IGST' : 'Tax'}</Th></>}
              <Th>Total</Th><Th>Rule</Th>
            </Tr>
          </Thead>
          <Tbody>
            {quotation.items.map((item, idx) => {
              const prod = state.products.find(p => p.id === item.product_id);
              return (
                <Tr key={item.id}>
                  <Td>{idx + 1}</Td>
                  <Td><p className="font-medium text-sm">{prod?.name}</p><p className="text-xs text-[#64748B]">{prod?.sku}</p></Td>
                  <Td className="font-mono text-xs">{prod?.hsn}</Td>
                  <Td className="font-bold">{item.qty}</Td>
                  <Td className="text-xs text-[#64748B]">{prod?.unit}</Td>
                  <Td>{formatCurrency(item.unit_price)}</Td>
                  <Td>{item.discount_pct > 0 ? `${item.discount_pct.toFixed(1)}%` : '—'}</Td>
                  <Td>{formatCurrency(item.line_subtotal)}</Td>
                  {quotation.type === 'gst' && (
                    <><Td>{item.gst_rate}%</Td><Td>{formatCurrency(item.line_tax)}</Td></>
                  )}
                  <Td className="font-bold">{formatCurrency(item.line_total)}</Td>
                  <Td><span className="text-xs text-[#F59E0B]">{item.applied_rule}</span></Td>
                </Tr>
              );
            })}
            <Tr>
              <Td colSpan={quotation.type === 'gst' ? 9 : 7} className="text-right font-bold text-base bg-[#0F172A] text-white">TOTAL</Td>
              <Td className="font-bold text-lg bg-[#0F172A] text-white">{formatCurrency(quotation.total)}</Td>
              <Td className="bg-[#0F172A]" />
            </Tr>
          </Tbody>
        </Table>
      </Card>

      {/* HSN Summary */}
      {quotation.type === 'gst' && hsnSummary.length > 0 && (
        <Card>
          <CardHeader><CardTitle>HSN-Wise Tax Summary</CardTitle></CardHeader>
          <Table>
            <Thead>
              <Tr>
                <Th>HSN Code</Th><Th>Taxable</Th><Th>GST Rate</Th>
                {isInterstate ? <Th>IGST</Th> : <><Th>CGST</Th><Th>SGST</Th></>}
                <Th>Total Tax</Th>
              </Tr>
            </Thead>
            <Tbody>
              {hsnSummary.map(row => (
                <Tr key={row.hsn}>
                  <Td className="font-mono">{row.hsn}</Td>
                  <Td>{formatCurrency(row.taxable)}</Td>
                  <Td><Badge variant="outline">{row.gst_rate}%</Badge></Td>
                  {isInterstate
                    ? <Td>{formatCurrency(row.igst)}</Td>
                    : <><Td>{formatCurrency(row.cgst)}</Td><Td>{formatCurrency(row.sgst)}</Td></>
                  }
                  <Td className="font-bold">{formatCurrency(row.total_tax)}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}

      {quotation.notes && (
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-[#64748B] uppercase tracking-wide mb-1">Notes / Terms</p>
            <p className="text-sm">{quotation.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
