'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Eye, EyeOff } from 'lucide-react';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export default function LoginPage() {
  const { state, dispatch } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    await new Promise(r => setTimeout(r, 300));

    const user = state.users.find(
      u => u.email === email.trim() && u.password === password && u.active
    );

    if (!user) {
      setError('Invalid email or password');
      setLoading(false);
      return;
    }

    dispatch({ type: 'LOGIN', payload: user });
    toast(`Welcome back, ${user.name}!`);
    router.push('/dashboard');
  }

  const demoAccounts = [
    { role: 'Admin', email: 'admin@erp.com', password: 'admin123' },
    { role: 'Accountant', email: 'accountant@erp.com', password: 'acc123' },
    { role: 'Salesman', email: 'salesman@erp.com', password: 'sales123' },
    { role: 'Warehouse', email: 'warehouse@erp.com', password: 'wh123' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Left panel */}
      <div className="hidden lg:flex w-1/2 bg-[#0F172A] flex-col justify-between p-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F59E0B] flex items-center justify-center">
            <ShoppingCart size={20} className="text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-lg">Distribution ERP</p>
            <p className="text-white/50 text-xs">Snacks & Sweets</p>
          </div>
        </div>

        <div>
          <h1 className="text-4xl font-bold text-white leading-tight mb-6">
            Manage your<br />
            <span className="text-[#F59E0B]">distribution</span><br />
            end-to-end
          </h1>
          <div className="space-y-4">
            {['GST & Non-GST Billing', 'Smart Pricing Engine', 'Inventory & Expiry Tracking', 'Tally Export Ready'].map(f => (
              <div key={f} className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-[#F59E0B] flex items-center justify-center shrink-0">
                  <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                    <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <span className="text-white/80 text-sm">{f}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-white/30 text-xs">© 2024 Distribution ERP</p>
      </div>

      {/* Right panel — login form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-[#0F172A] flex items-center justify-center">
              <ShoppingCart size={14} className="text-white" />
            </div>
            <span className="font-bold text-[#0F172A]">Distribution ERP</span>
          </div>

          <h2 className="text-2xl font-bold text-[#0F172A] mb-1">Sign in</h2>
          <p className="text-sm text-[#64748B] mb-8">Access your distribution dashboard</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              label="Email"
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoFocus
            />
            <div>
              <Input
                label="Password"
                type={showPwd ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                className="mt-1 text-xs text-[#64748B] hover:text-[#0F172A] flex items-center gap-1"
              >
                {showPwd ? <EyeOff size={12} /> : <Eye size={12} />}
                {showPwd ? 'Hide' : 'Show'} password
              </button>
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" loading={loading}>
              Sign In
            </Button>
          </form>

          {/* Demo accounts */}
          <div className="mt-8">
            <p className="text-xs text-[#64748B] mb-3 font-medium">Demo accounts:</p>
            <div className="grid grid-cols-2 gap-2">
              {demoAccounts.map(acc => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => { setEmail(acc.email); setPassword(acc.password); }}
                  className="text-left p-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
                >
                  <p className="text-xs font-semibold text-[#0F172A]">{acc.role}</p>
                  <p className="text-[10px] text-[#64748B] truncate">{acc.email}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
