import { cn } from '@/lib/utils';

export function Table({ className, children, ...props }: React.HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="overflow-x-auto w-full">
      <table className={cn('w-full text-sm', className)} {...props}>{children}</table>
    </div>
  );
}

export function Thead({ className, children, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn('bg-[#F8FAFC] border-b border-[#E2E8F0]', className)} {...props}>{children}</thead>;
}

export function Tbody({ className, children, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn('divide-y divide-[#F1F5F9]', className)} {...props}>{children}</tbody>;
}

export function Tr({ className, children, onClick, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn('transition-colors', onClick && 'cursor-pointer hover:bg-[#F8FAFC]', className)}
      onClick={onClick}
      {...props}
    >
      {children}
    </tr>
  );
}

export function Th({ className, children, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th className={cn('px-4 py-3 text-left text-xs font-semibold text-[#64748B] uppercase tracking-wide whitespace-nowrap', className)} {...props}>
      {children}
    </th>
  );
}

export function Td({ className, children, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cn('px-4 py-3 text-sm text-[#0F172A]', className)} {...props}>
      {children}
    </td>
  );
}

export function EmptyState({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={99} className="text-center py-16 text-[#64748B]">
        <div className="flex flex-col items-center gap-3">
          <div className="text-4xl">📦</div>
          <p className="text-sm font-medium">{message}</p>
          {action}
        </div>
      </td>
    </tr>
  );
}
