'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';

export default function Root() {
  const { state } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (state.currentUser) {
      router.replace('/dashboard');
    } else {
      router.replace('/login');
    }
  }, [state.currentUser, router]);

  return null;
}
