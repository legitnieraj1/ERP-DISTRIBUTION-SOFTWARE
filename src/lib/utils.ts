import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function today(): string {
  return new Date().toISOString().split('T')[0];
}

export function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function daysDiff(dateStr: string): number {
  const target = new Date(dateStr);
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

export function generateSku(name: string, existingSkus: string[]): string {
  const base = name
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .substring(0, 4);
  let num = 1;
  let sku = `${base}${String(num).padStart(3, '0')}`;
  while (existingSkus.includes(sku)) {
    num++;
    sku = `${base}${String(num).padStart(3, '0')}`;
  }
  return sku;
}

export function getPaymentTermsLabel(terms: string): string {
  const map: Record<string, string> = {
    cash: 'Cash',
    credit_7: 'Credit 7 Days',
    credit_15: 'Credit 15 Days',
    credit_30: 'Credit 30 Days',
  };
  return map[terms] || terms;
}

export function agingBucket(dateStr: string): string {
  const days = daysDiff(dateStr) * -1;
  if (days <= 7) return '0-7 days';
  if (days <= 15) return '8-15 days';
  if (days <= 30) return '16-30 days';
  return '30+ days';
}

export function truncate(str: string, n: number): string {
  return str.length > n ? str.substring(0, n) + '…' : str;
}

export function slugify(str: string): string {
  return str.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

export function debounce<T extends (...args: unknown[]) => unknown>(fn: T, delay: number): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}
