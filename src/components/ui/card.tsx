import { cn } from '@/lib/utils';

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('bg-white rounded-xl border border-[#E2E8F0] shadow-sm', className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-6 py-4 border-b border-[#E2E8F0]', className)} {...props}>{children}</div>;
}

export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('text-base font-semibold text-[#0F172A]', className)} {...props}>{children}</h3>;
}

export function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-6 py-4', className)} {...props}>{children}</div>;
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  color = 'navy',
  className,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  color?: 'navy' | 'amber' | 'green' | 'red';
  className?: string;
}) {
  const colors = {
    navy: 'bg-[#0F172A] text-white',
    amber: 'bg-[#F59E0B] text-white',
    green: 'bg-green-600 text-white',
    red: 'bg-red-500 text-white',
  };
  return (
    <Card className={cn('overflow-hidden', className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-[#64748B] uppercase tracking-wide truncate">{label}</p>
            <p className="text-2xl font-bold text-[#0F172A] mt-1 leading-tight">{value}</p>
            {sub && <p className="text-xs text-[#64748B] mt-1">{sub}</p>}
          </div>
          {icon && (
            <div className={cn('rounded-lg p-2.5 shrink-0', colors[color])}>
              {icon}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
