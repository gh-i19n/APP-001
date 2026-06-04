'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useSession } from '@/lib/session';

export default function OnboardingLayout({ children }: { readonly children: ReactNode }) {
  const router = useRouter();
  const { status } = useSession();

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="size-8 animate-spin rounded-full border-4 border-ink/20 border-t-ink" />
      </div>
    );
  }

  if (status === 'unauthenticated') return null;

  return (
    <main className="min-h-dvh flex items-center justify-center p-6 bg-paper">
      <div className="w-full max-w-[480px]">
        {children}
      </div>
    </main>
  );
}
