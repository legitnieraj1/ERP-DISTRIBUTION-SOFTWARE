'use client';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Download, Copy, XCircle, MessageCircle } from 'lucide-react';
import { useStore } from '@/lib/store';
import { generateInvoicePDF, shareInvoiceWhatsApp } from '@/lib/export';
import { getHSNSummary } from '@/lib/pricing';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, Thead, Tbody, Tr, Th, Td } from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, formatDate, generateId, today } from '@/lib/utils';

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { state, dispatch } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const invoice = state.invoices.find(i => i.id === id);
  const dealer = invoice ? state.dealers.find(d => d.id === invoice.dealer_id) : null;

  if (!invoice) return (
    <div className="text-center py-20">
      <p className="text-[#64748B]">Invoice not found</p>
      <Link href="/billing"><Button variant="outline" size="sm" className="mt-4"><ArrowLeft size={14} /> Back</Button></Link>
    </div>
  );

  const isInterstate = invoice.is_interstate;
  const hsnSummary = invoice.type === 'gst' ? getHSNSummary(invoice.items, state, isInterstate) : [];

  async function downloadPDF() {
    if (!invoice) return;
    await generateInvoicePDF(state, invoice);
    toast('PDF downloaded');
  }

  function handleWhatsApp() {
    if (!invoice) return;
    shareInvoiceWhatsApp(state, invoice);
  }

  function duplicateInvoice() {
    if (!invoice) return;
    const newInv = {
      ...invoice,
      id: generateId(),
      invoice_number: `${invoice.invoice_number}-COPY`,
      date: today(),
      status: 'draft' as const,
    };
    dispatch({ type: 'ADD_INVOICE', payload: newInv });
    toast('Invoice duplicated as draft');
    router.push(`/billing/${newInv.id}`);
  }

  function cancelInvoice() {
    if (!invoice) return;
    dispatch({
      type: 'UPDATE_INVOICE',
      payload: { ...invoice, status: 'cancelled', cancel_reason: cancelReason }
    });

    invoice.items.forEach(item => {
      if (item.batch_id) {
        const batch = state.batches.find(b => b.id === item.batch_id);
        if (batch) dispatch({ type: 'UPDATE_BATCH', payload: { ...batch, qty_remaining: batch.qty_remaining + item.qty } });
      }
      dispatch({
        type: 'ADD_STOCK_ENTRY',
        payload: {
          id: generateId(), product_id: item.product_id, batch_id: item.batch_id,
          warehouse_id: state.batches.find(b => b.id === item.batch_id)?.warehouse_id || '',
          type: 'return_in', qty: item.qty, reference_id: invoice.id, date: today(), notes: `Cancelled: ${cancelReason}`
        }
      });
    });

    toast('Invoice cancelled — stock restored', 'info');
    setCancelOpen(false);
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/billing"><Button variant="ghost" size="icon"><ArrowLeft size={16} /></Button></Link>
          <div>
            <h1 className="text-xl font-bold">{invoice.invoice_number}</h1>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <StatusBadge status={invoice.status} />
              <Badge variant={invoice.type === 'gst' ? 'info' : 'outline'}>{invoice.type === 'gst' ? 'GST Invoice' : 'Non-GST Bill'}</Badge>
              {isInterstate && <Badge variant="warning">Inter-State (IGST)</Badge>}
            </div>
          </div>
        </div>
        <div className="flex gap-2 shrink-0 flex-wrap">
          <Button variant="outline" size="sm" onClick={handleWhatsApp}>
            <MessageCircle size={13} /> WhatsApp
          </Button>
          <Button variant="outline" size="sm" onClick={downloadPDF}><Download size={13} /> PDF</Button>
          <Button variant="outline" size="sm" onClick={duplicateInvoice}><Copy size={13} /> Duplicate</Button>
          {invoice.status === 'confirmed' && (
            <Button variant="destructive" size="sm" onClick={() => setCancelOpen(true)}><XCircle size={13} /> Cancel</Button>
          )}
        </div>
      </div>

      {/* Invoice Header Info */}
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
            <p className="text-xs text-[#64748B] uppercase tracking-wide">Invoice Details</p>
            <p className="text-sm mt-1 font-mono font-bold">{invoice.invoice_number}</p>
            <p className="text-sm">{formatDate(invoice.date)}</p>
            <p className="text-xs text-[#64748B]">Salesman: {state.users.find(u => u.id === invoice.salesman_id)?.name || '—'}</p>
            {isInterstate && <p className="text-xs text-amber-600 font-medium mt-1">Inter-State Supply</p>}
          </div>
          <div>
            <p className="text-xs text-[#64748B] uppercase tracking-wide">Payment</p>
            <div className="mt-1 space-y-1">
              {invoice.payments.map((p, i) => (
                <div key={i} className="flex items-center gap-2">
                  <StatusBadge status={p.mode} />
                  <span className="text-sm font-medium">{formatCurrency(p.amount)}</span>
                  {p.reference && <span className="text-xs text-[#64748B]">({p.reference})</span>}
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs text-[#64748B] uppercase tracking-wide">Amount</p>
            <p className="text-xs text-[#64748B] mt-1">Subtotal: {formatCurrency(invoice.subtotal)}</p>
            {invoice.type === 'gst' && isInterstate
              ? <p className="text-xs text-[#64748B]">IGST: {formatCurrency(invoice.tax_amount)}</p>
              : invoice.type === 'gst'
                ? <>
                    <p className="text-xs text-[#64748B]">CGST: {formatCurrency(invoice.tax_amount / 2)}</p>
                    <p className="text-xs text-[#64748B]">SGST: {formatCurrency(invoice.tax_amount / 2)}</p>
                  </>
                : null
            }
            <p className="text-2xl font-bold mt-1">{formatCurrency(invoice.total)}</p>
          </div>
        </CardContent>
      </Card>

      {/* Cancel reason */}
      {invoice.status === 'cancelled' && invoice.cancel_reason && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          <strong>Cancellation reason:</strong> {invoice.cancel_reason}
        </div>
      )}

      {/* Line Items */}
      <Card>
        <CardHeader><CardTitle>Line Items</CardTitle></CardHeader>
        <Table>
          <Thead>
            <Tr>
              <Th>#</Th><Th>Product</Th><Th>HSN</Th><Th>Qty</Th><Th>Unit</Th>
              <Th>Price</Th><Th>Disc%</Th><Th>Taxable</Th>
              {invoice.type === 'gst' && <><Th>GST%</Th><Th>{isInterstate ? 'IGST' : 'Tax'}</Th></>}
              <Th>Total</Th><Th>Rule</Th>
            </Tr>
          </Thead>
          <Tbody>
            {invoice.items.map((item, idx) => {
              const prod = state.products.find(p => p.id === item.product_id);
              return (
                <Tr key={item.id}>
                  <Td>{idx + 1}</Td>
                  <Td>
                    <p className="font-medium text-sm">{prod?.name}</p>
                    <p className="text-xs text-[#64748B]">{prod?.sku}</p>
                  </Td>
                  <Td className="font-mono text-xs">{prod?.hsn}</Td>
                  <Td className="font-bold">{item.qty}</Td>
                  <Td className="text-xs text-[#64748B]">{prod?.unit}</Td>
                  <Td>{formatCurrency(item.unit_price)}</Td>
                  <Td>{item.discount_pct > 0 ? `${item.discount_pct.toFixed(1)}%` : '—'}</Td>
                  <Td>{formatCurrency(item.line_subtotal)}</Td>
                  {invoice.type === 'gst' && (
                    <><Td>{item.gst_rate}%</Td><Td>{formatCurrency(item.line_tax)}</Td></>
                  )}
                  <Td className="font-bold">{formatCurrency(item.line_total)}</Td>
                  <Td><span className="text-xs text-[#F59E0B]">{item.applied_rule}</span></Td>
                </Tr>
              );
            })}
            <Tr>
              <Td colSpan={invoice.type === 'gst' ? 9 : 7} className="text-right font-semibold bg-[#F8FAFC]">Subtotal</Td>
              <Td className="font-bold bg-[#F8FAFC]">{formatCurrency(invoice.subtotal)}</Td>
              <Td className="bg-[#F8FAFC]" />
            </Tr>
            {invoice.type === 'gst' && (
              <Tr>
                <Td colSpan={9} className="text-right font-semibold bg-[#F8FAFC]">{isInterstate ? 'IGST' : 'Total GST'}</Td>
                <Td className="font-bold bg-[#F8FAFC]">{formatCurrency(invoice.tax_amount)}</Td>
                <Td className="bg-[#F8FAFC]" />
              </Tr>
            )}
            <Tr>
              <Td colSpan={invoice.type === 'gst' ? 9 : 7} className="text-right font-bold text-base bg-[#0F172A] text-white">TOTAL</Td>
              <Td className="font-bold text-lg bg-[#0F172A] text-white">{formatCurrency(invoice.total)}</Td>
              <Td className="bg-[#0F172A]" />
            </Tr>
          </Tbody>
        </Table>
      </Card>

      {/* HSN Summary */}
      {invoice.type === 'gst' && hsnSummary.length > 0 && (
        <Card>
          <CardHeader><CardTitle>HSN-Wise Tax Summary {isInterstate && <span className="text-sm font-normal text-amber-600 ml-2">(IGST — Inter-State)</span>}</CardTitle></CardHeader>
          <Table>
            <Thead>
              <Tr>
                <Th>HSN Code</Th><Th>Taxable Amount</Th><Th>GST Rate</Th>
                {isInterstate
                  ? <Th>IGST</Th>
                  : <><Th>CGST</Th><Th>SGST</Th></>
                }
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

      {/* Notes */}
      {invoice.notes && (
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-[#64748B] uppercase tracking-wide mb-1">Notes</p>
            <p className="text-sm">{invoice.notes}</p>
          </CardContent>
        </Card>
      )}

      {/* Cancel Dialog */}
      <Dialog open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel Invoice" size="sm">
        <div className="p-6 space-y-4">
          <p className="text-sm text-[#64748B]">This will cancel the invoice and restore all stock. This action cannot be undone.</p>
          <Input
            label="Reason for cancellation *"
            value={cancelReason}
            onChange={e => setCancelReason(e.target.value)}
            placeholder="e.g. Customer returned goods, wrong product"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setCancelOpen(false)}>Back</Button>
          <Button variant="destructive" size="sm" onClick={cancelInvoice} disabled={!cancelReason}>
            Confirm Cancel
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
