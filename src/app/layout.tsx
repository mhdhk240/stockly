import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { StocklyProvider } from '@/lib/store';
import { AppShell } from '@/components/AppShell';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Stockly — Simple Shop Stock Counting',
  description: 'Count simply. Know your stock. Digital stock register for retail shops.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#FAFAF7] text-[#242824] font-sans">
        <StocklyProvider>
          <AppShell>{children}</AppShell>
        </StocklyProvider>
      </body>
    </html>
  );
}
