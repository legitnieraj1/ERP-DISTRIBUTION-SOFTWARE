'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Users, Package, Warehouse, Receipt, BookOpen,
  BarChart3, Settings, ChevronLeft, ChevronRight, LogOut, ShoppingCart, FileText
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStore } from '@/lib/store';
import type { UserRole } from '@/types';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} />, roles: ['admin', 'accountant', 'salesman', 'warehouse'] },
  { href: '/dealers', label: 'Dealers', icon: <Users size={18} />, roles: ['admin', 'accountant', 'salesman'] },
  { href: '/products', label: 'Products', icon: <Package size={18} />, roles: ['admin', 'accountant', 'warehouse'] },
  { href: '/inventory', label: 'Inventory', icon: <Warehouse size={18} />, roles: ['admin', 'accountant', 'warehouse'] },
  { href: '/billing', label: 'Billing', icon: <Receipt size={18} />, roles: ['admin', 'accountant', 'salesman'] },
  { href: '/quotations', label: 'Quotations', icon: <FileText size={18} />, roles: ['admin', 'accountant', 'salesman'] },
  { href: '/accounts', label: 'Accounts', icon: <BookOpen size={18} />, roles: ['admin', 'accountant'] },
  { href: '/reports', label: 'Reports', icon: <BarChart3 size={18} />, roles: ['admin', 'accountant'] },
  { href: '/settings', label: 'Settings', icon: <Settings size={18} />, roles: ['admin'] },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const { state, dispatch } = useStore();
  const role = state.currentUser?.role as UserRole;

  const visible = navItems.filter(item => item.roles.includes(role));

  return (
    <aside
      className={cn(
        'flex flex-col bg-[#0F172A] text-white h-full transition-all duration-200 shrink-0',
        collapsed ? 'w-14' : 'w-56'
      )}
    >
      {/* Logo */}
      <div className={cn('flex items-center gap-3 px-4 py-5 border-b border-white/10', collapsed && 'justify-center px-2')}>
        <div className="w-8 h-8 rounded-lg bg-[#F59E0B] flex items-center justify-center shrink-0">
          <ShoppingCart size={16} className="text-white" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-xs font-bold text-white leading-tight truncate">Distribution ERP</p>
            <p className="text-[10px] text-white/50 truncate">Snacks & Sweets</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {visible.map(item => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-2.5 py-2.5 rounded-lg text-sm font-medium transition-colors',
                active
                  ? 'bg-[#F59E0B] text-white'
                  : 'text-white/70 hover:bg-white/10 hover:text-white',
                collapsed && 'justify-center px-2'
              )}
              title={collapsed ? item.label : undefined}
            >
              {item.icon}
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* User + collapse toggle */}
      <div className="border-t border-white/10 p-2 space-y-1">
        {!collapsed && state.currentUser && (
          <div className="px-2.5 py-2 rounded-lg">
            <p className="text-xs font-semibold text-white truncate">{state.currentUser.name}</p>
            <p className="text-[10px] text-white/50 capitalize">{state.currentUser.role}</p>
          </div>
        )}
        <button
          onClick={() => dispatch({ type: 'LOGOUT' })}
          className={cn(
            'w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-xs text-white/60 hover:bg-white/10 hover:text-white transition-colors',
            collapsed && 'justify-center'
          )}
        >
          <LogOut size={15} />
          {!collapsed && 'Sign Out'}
        </button>
        <button
          onClick={onToggle}
          className={cn(
            'w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-xs text-white/60 hover:bg-white/10 hover:text-white transition-colors',
            collapsed && 'justify-center'
          )}
        >
          {collapsed ? <ChevronRight size={15} /> : <><ChevronLeft size={15} /><span>Collapse</span></>}
        </button>
      </div>
    </aside>
  );
}
