import type { AppState, Invoice } from '@/types';
import { getHSNSummary } from './pricing';
import { formatDate, formatCurrency } from './utils';

// ─── Tally Excel Export ──────────────────────────────────────────────────────
export async function exportTallyExcel(state: AppState, from: string, to: string) {
  const XLSX = await import('xlsx');

  const invoices = state.invoices.filter(
    inv => inv.status === 'confirmed' && inv.date >= from && inv.date <= to
  );

  const salesRows: unknown[][] = [
    ['Voucher Type', 'Date', 'Invoice No', 'Party Name', 'GST No', 'Taxable Amount', 'CGST', 'SGST', 'IGST', 'Total Amount'],
  ];
  invoices.forEach(inv => {
    const dealer = state.dealers.find(d => d.id === inv.dealer_id);
    const cgst = inv.is_interstate ? 0 : inv.tax_amount / 2;
    const sgst = inv.is_interstate ? 0 : inv.tax_amount / 2;
    const igst = inv.is_interstate ? inv.tax_amount : 0;
    salesRows.push([
      'Sales',
      formatDate(inv.date),
      inv.invoice_number,
      dealer?.name || '',
      dealer?.gst_number || '',
      inv.subtotal,
      cgst,
      sgst,
      igst,
      inv.total,
    ]);
  });

  const receiptRows: unknown[][] = [
    ['Voucher Type', 'Date', 'Invoice No', 'Party Name', 'Amount', 'Mode', 'Reference'],
  ];
  invoices.forEach(inv => {
    const dealer = state.dealers.find(d => d.id === inv.dealer_id);
    inv.payments.filter(p => p.mode !== 'credit').forEach(p => {
      receiptRows.push([
        'Receipt',
        formatDate(inv.date),
        inv.invoice_number,
        dealer?.name || '',
        p.amount,
        p.mode.toUpperCase(),
        p.reference || '',
      ]);
    });
  });

  const gstRows: unknown[][] = [
    ['Invoice No', 'Date', 'Party', 'GST No', 'Inter-state', 'HSN', 'Taxable', 'GST Rate', 'CGST', 'SGST', 'IGST', 'Total Tax'],
  ];
  invoices.filter(inv => inv.type === 'gst').forEach(inv => {
    const dealer = state.dealers.find(d => d.id === inv.dealer_id);
    const hsnSummary = getHSNSummary(inv.items, state, inv.is_interstate);
    hsnSummary.forEach(row => {
      gstRows.push([
        inv.invoice_number,
        formatDate(inv.date),
        dealer?.name || '',
        dealer?.gst_number || '',
        inv.is_interstate ? 'Yes' : 'No',
        row.hsn,
        row.taxable,
        `${row.gst_rate}%`,
        row.cgst,
        row.sgst,
        row.igst,
        row.total_tax,
      ]);
    });
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(salesRows), 'Sales Vouchers');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(receiptRows), 'Receipt Vouchers');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(gstRows), 'GST Summary');

  XLSX.writeFile(wb, `Tally_Export_${from}_${to}.xlsx`);
}

// ─── Tally XML Export (TallyPrime import format) ─────────────────────────────
export function exportTallyXML(state: AppState, from: string, to: string) {
  const invoices = state.invoices.filter(
    inv => inv.status === 'confirmed' && inv.date >= from && inv.date <= to
  );
  const settings = state.settings;

  const voucherXMLs = invoices.map(inv => {
    const dealer = state.dealers.find(d => d.id === inv.dealer_id);
    const hsnRows = getHSNSummary(inv.items, state, inv.is_interstate);

    const taxLedgers = hsnRows.map(row => {
      if (inv.is_interstate) {
        return `
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>IGST@${row.gst_rate}%</LEDGERNAME>
          <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
          <AMOUNT>${row.igst.toFixed(2)}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>`;
      }
      return `
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>CGST@${row.gst_rate / 2}%</LEDGERNAME>
          <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
          <AMOUNT>${row.cgst.toFixed(2)}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>SGST@${row.gst_rate / 2}%</LEDGERNAME>
          <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
          <AMOUNT>${row.sgst.toFixed(2)}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>`;
    }).join('');

    const itemXMLs = inv.items.map(item => {
      const prod = state.products.find(p => p.id === item.product_id);
      return `
        <ALLINVENTORYENTRIES.LIST>
          <STOCKITEMNAME>${escapeXML(prod?.name || '')}</STOCKITEMNAME>
          <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
          <RATE>${item.unit_price.toFixed(2)}/Nos</RATE>
          <AMOUNT>${item.line_total.toFixed(2)}</AMOUNT>
          <ACTUALQTY>${item.qty} Nos</ACTUALQTY>
          <BILLEDQTY>${item.qty} Nos</BILLEDQTY>
        </ALLINVENTORYENTRIES.LIST>`;
    }).join('');

    return `
    <VOUCHER VCHTYPE="Sales" ACTION="Create">
      <DATE>${inv.date.replace(/-/g, '')}</DATE>
      <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
      <VOUCHERNUMBER>${escapeXML(inv.invoice_number)}</VOUCHERNUMBER>
      <PARTYLEDGERNAME>${escapeXML(dealer?.name || '')}</PARTYLEDGERNAME>
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>${escapeXML(dealer?.name || '')}</LEDGERNAME>
        <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
        <AMOUNT>-${inv.total.toFixed(2)}</AMOUNT>
      </ALLLEDGERENTRIES.LIST>
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>Sales</LEDGERNAME>
        <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
        <AMOUNT>${inv.subtotal.toFixed(2)}</AMOUNT>
      </ALLLEDGERENTRIES.LIST>
      ${taxLedgers}
      ${itemXMLs}
    </VOUCHER>`;
  }).join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${escapeXML(settings.company_name)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          ${voucherXMLs}
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;

  downloadText(xml, `Tally_XML_${from}_${to}.xml`, 'application/xml');
}

// ─── CSV Export ───────────────────────────────────────────────────────────────
export function exportTallyCSV(state: AppState, from: string, to: string) {
  const invoices = state.invoices.filter(
    inv => inv.status === 'confirmed' && inv.date >= from && inv.date <= to
  );

  const rows: string[][] = [
    ['Invoice No', 'Date', 'Party', 'GST No', 'Inter-state', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total', 'Payment Mode'],
  ];

  invoices.forEach(inv => {
    const dealer = state.dealers.find(d => d.id === inv.dealer_id);
    const cgst = inv.is_interstate ? 0 : inv.tax_amount / 2;
    const sgst = inv.is_interstate ? 0 : inv.tax_amount / 2;
    const igst = inv.is_interstate ? inv.tax_amount : 0;
    const modes = inv.payments.map(p => `${p.mode}:${p.amount}`).join('; ');
    rows.push([
      inv.invoice_number,
      inv.date,
      dealer?.name || '',
      dealer?.gst_number || '',
      inv.is_interstate ? 'Yes' : 'No',
      inv.subtotal.toFixed(2),
      cgst.toFixed(2),
      sgst.toFixed(2),
      igst.toFixed(2),
      inv.total.toFixed(2),
      modes,
    ]);
  });

  const csv = rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadText(csv, `Sales_Export_${from}_${to}.csv`, 'text/csv');
}

// ─── Generic Report Export ────────────────────────────────────────────────────
export async function exportToExcel(data: Record<string, unknown>[], filename: string, sheetName = 'Report') {
  const XLSX = await import('xlsx');
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

// ─── PDF Invoice ──────────────────────────────────────────────────────────────
export async function generateInvoicePDF(state: AppState, invoice: Invoice) {
  const { default: jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const dealer = state.dealers.find(d => d.id === invoice.dealer_id);
  const settings = state.settings;
  const isInterstate = invoice.is_interstate;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 35, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.company_name, 14, 14);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(settings.company_address, 14, 20);
  doc.text(`Ph: ${settings.company_phone} | GST: ${settings.gst_number}`, 14, 26);
  doc.text(`UPI: ${settings.upi_id}`, 14, 31);

  const invTypeLabel = invoice.type === 'gst' ? 'TAX INVOICE' : 'BILL OF SUPPLY';
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(invTypeLabel, pageW - 14, 14, { align: 'right' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`No: ${invoice.invoice_number}`, pageW - 14, 21, { align: 'right' });
  doc.text(`Date: ${formatDate(invoice.date)}`, pageW - 14, 27, { align: 'right' });
  if (isInterstate) {
    doc.text('Inter-State Supply', pageW - 14, 33, { align: 'right' });
  }

  // Dealer info
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Bill To:', 14, 45);
  doc.setFont('helvetica', 'normal');
  doc.text(dealer?.name || '', 14, 51);
  doc.text(dealer?.address || '', 14, 57);
  doc.text(`Ph: ${dealer?.phone || ''}`, 14, 63);
  if (dealer?.gst_number) doc.text(`GST: ${dealer.gst_number}`, 14, 69);

  // Items table
  const isGST = invoice.type === 'gst';
  const headers = isGST
    ? (isInterstate
        ? [['#', 'Product', 'HSN', 'Qty', 'Unit', 'Price', 'Disc%', 'Taxable', 'IGST%', 'IGST', 'Total']]
        : [['#', 'Product', 'HSN', 'Qty', 'Unit', 'Price', 'Disc%', 'Taxable', 'GST%', 'Tax', 'Total']])
    : [['#', 'Product', 'Qty', 'Unit', 'Price', 'Total']];

  const rows = invoice.items.map((item, idx) => {
    const prod = state.products.find(p => p.id === item.product_id);
    if (isGST) {
      return [
        idx + 1,
        prod?.name || '',
        prod?.hsn || '',
        item.qty,
        prod?.unit || '',
        formatCurrency(item.unit_price),
        `${item.discount_pct}%`,
        formatCurrency(item.line_subtotal),
        `${item.gst_rate}%`,
        formatCurrency(item.line_tax),
        formatCurrency(item.line_total),
      ];
    }
    return [
      idx + 1,
      prod?.name || '',
      item.qty,
      prod?.unit || '',
      formatCurrency(item.unit_price),
      formatCurrency(item.line_total),
    ];
  });

  autoTable(doc, {
    startY: 75,
    head: headers,
    body: rows,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // HSN/Tax summary
  if (isGST) {
    const hsnRows = getHSNSummary(invoice.items, state, isInterstate);
    const hsnHead = isInterstate
      ? [['HSN', 'Taxable', 'GST Rate', 'IGST', 'Total Tax']]
      : [['HSN', 'Taxable', 'GST Rate', 'CGST', 'SGST', 'Total Tax']];
    const hsnBody = hsnRows.map(r => isInterstate
      ? [r.hsn, formatCurrency(r.taxable), `${r.gst_rate}%`, formatCurrency(r.igst), formatCurrency(r.total_tax)]
      : [r.hsn, formatCurrency(r.taxable), `${r.gst_rate}%`, formatCurrency(r.cgst), formatCurrency(r.sgst), formatCurrency(r.total_tax)]
    );

    autoTable(doc, {
      startY: finalY,
      head: hsnHead,
      body: hsnBody,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [30, 41, 59] },
      margin: { left: 14, right: 14 },
    });
  }

  const summaryY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? finalY) + 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Subtotal: ${formatCurrency(invoice.subtotal)}`, pageW - 14, summaryY, { align: 'right' });
  if (isInterstate) {
    doc.text(`IGST: ${formatCurrency(invoice.tax_amount)}`, pageW - 14, summaryY + 6, { align: 'right' });
  } else {
    doc.text(`CGST: ${formatCurrency(invoice.tax_amount / 2)}`, pageW - 14, summaryY + 6, { align: 'right' });
    doc.text(`SGST: ${formatCurrency(invoice.tax_amount / 2)}`, pageW - 14, summaryY + 12, { align: 'right' });
  }
  const totalY = isInterstate ? summaryY + 14 : summaryY + 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Total: ${formatCurrency(invoice.total)}`, pageW - 14, totalY, { align: 'right' });

  // Payment modes
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Payment:', 14, summaryY);
  invoice.payments.forEach((p, i) => {
    doc.text(`${p.mode.toUpperCase()}: ${formatCurrency(p.amount)}${p.reference ? ` (${p.reference})` : ''}`, 14, summaryY + 6 + i * 6);
  });

  // Footer
  doc.setFillColor(245, 247, 250);
  doc.rect(0, 280, pageW, 17, 'F');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Thank you for your business!', pageW / 2, 287, { align: 'center' });
  doc.text(`${settings.company_name} | ${settings.company_phone}`, pageW / 2, 293, { align: 'center' });

  doc.save(`${invoice.invoice_number}.pdf`);
}

// ─── WhatsApp Share ───────────────────────────────────────────────────────────
export function shareInvoiceWhatsApp(state: AppState, invoice: Invoice) {
  const dealer = state.dealers.find(d => d.id === invoice.dealer_id);
  const settings = state.settings;
  const msg = [
    `*${settings.company_name}*`,
    `Invoice: *${invoice.invoice_number}*`,
    `Date: ${formatDate(invoice.date)}`,
    ``,
    invoice.items.map(item => {
      const prod = state.products.find(p => p.id === item.product_id);
      return `• ${prod?.name || ''} × ${item.qty} = ${formatCurrency(item.line_total)}`;
    }).join('\n'),
    ``,
    `Subtotal: ${formatCurrency(invoice.subtotal)}`,
    invoice.tax_amount > 0 ? `Tax: ${formatCurrency(invoice.tax_amount)}` : null,
    `*Total: ${formatCurrency(invoice.total)}*`,
    ``,
    `Thank you, ${dealer?.name || ''}! 🙏`,
  ].filter(Boolean).join('\n');

  const phone = dealer?.phone?.replace(/\D/g, '') || '';
  const url = `https://wa.me/${phone.startsWith('91') ? phone : '91' + phone}?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function escapeXML(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function downloadText(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
