import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline';

const variants: Record<BadgeVariant, string> = {
  default: 'bg-[#0F172A] text-white',
  success: 'bg-green-100 text-green-800',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-red-100 text-red-700',
  info: 'bg-blue-100 text-blue-800',
  outline: 'border border-[#E2E8F0] text-[#64748B] bg-white',
};

export function Badge({
  variant = 'default',
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', variants[variant], className)}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: BadgeVariant }> = {
    confirmed: { label: 'Confirmed', variant: 'success' },
    draft: { label: 'Draft', variant: 'warning' },
    cancelled: { label: 'Cancelled', variant: 'danger' },
    active: { label: 'Active', variant: 'success' },
    inactive: { label: 'Inactive', variant: 'outline' },
    paid: { label: 'Paid', variant: 'success' },
    unpaid: { label: 'Unpaid', variant: 'danger' },
    partial: { label: 'Partial', variant: 'warning' },
    cash: { label: 'Cash', variant: 'success' },
    gpay: { label: 'GPay', variant: 'info' },
    bank: { label: 'Bank', variant: 'default' },
    credit: { label: 'Credit', variant: 'warning' },
  };
  const cfg = map[status] || { label: status, variant: 'outline' as BadgeVariant };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
