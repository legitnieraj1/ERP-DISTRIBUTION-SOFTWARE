'use client';
import { useState, useRef, useEffect } from 'react';
import { Search, Bell, Menu } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { getLowStockProducts, getExpiringBatches } from '@/lib/store';

interface HeaderProps {
  onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { state } = useStore();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Array<{ type: string; label: string; href: string }>>([]);
  const [showResults, setShowResults] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const alertCount = getLowStockProducts(state).length + getExpiringBatches(state, state.settings.expiry_warn_days).length;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const q = query.toLowerCase();
    const matches: Array<{ type: string; label: string; href: string }> = [];

    state.dealers
      .filter(d => d.name.toLowerCase().includes(q) || d.phone.includes(q))
      .slice(0, 3)
      .forEach(d => matches.push({ type: 'Dealer', label: d.name, href: `/dealers/${d.id}` }));

    state.products
      .filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach(p => matches.push({ type: 'Product', label: p.name, href: '/products' }));

    state.invoices
      .filter(i => i.invoice_number.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach(i => matches.push({ type: 'Invoice', label: i.invoice_number, href: `/billing/${i.id}` }));

    setResults(matches);
    setShowResults(true);
  }, [query, state.dealers, state.products, state.invoices]);

  return (
    <header className="h-14 bg-white border-b border-[#E2E8F0] flex items-center gap-4 px-4 shrink-0">
      <button onClick={onMenuClick} className="md:hidden p-1.5 rounded-md hover:bg-[#F8FAFC]">
        <Menu size={18} />
      </button>

      {/* Global Search */}
      <div className="relative flex-1 max-w-md">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
        <input
          ref={inputRef}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onBlur={() => setTimeout(() => setShowResults(false), 200)}
          onFocus={() => query && setShowResults(true)}
          placeholder="Search dealers, products, invoices… (⌘K)"
          className="w-full h-9 pl-9 pr-4 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A] focus:bg-white"
        />
        {showResults && results.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-lg border border-[#E2E8F0] shadow-lg z-50 overflow-hidden">
            {results.map((r, i) => (
              <button
                key={i}
                onMouseDown={() => { router.push(r.href); setQuery(''); setShowResults(false); }}
                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-[#F8FAFC] text-left"
              >
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#E2E8F0] text-[#64748B] uppercase">{r.type}</span>
                <span className="text-sm text-[#0F172A]">{r.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 ml-auto">
        {/* Alerts bell */}
        <button className="relative p-2 rounded-lg hover:bg-[#F8FAFC] text-[#64748B]">
          <Bell size={18} />
          {alertCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] flex items-center justify-center font-bold">
              {alertCount > 9 ? '9+' : alertCount}
            </span>
          )}
        </button>

        {/* User avatar */}
        <div className="w-8 h-8 rounded-full bg-[#0F172A] text-white text-xs font-bold flex items-center justify-center uppercase">
          {state.currentUser?.name?.[0] || 'U'}
        </div>
      </div>
    </header>
  );
}
