import type { Metadata } from 'next';
import './globals.css';
import { Providers } from './providers';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Eventorch Portal',
  description: 'Your event planning portal',
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
