import type { Metadata, Viewport } from 'next';
import { Outfit } from 'next/font/google';
import InstallPrompt from '@/components/InstallPrompt';
import './globals.css';

const outfit = Outfit({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'Tasks — Todos & Categories',
  description: 'A fast, beautiful todo app. Organise tasks into categories and keep them synced to your Google account.',
  applicationName: 'Tasks',
  appleWebApp: { capable: true, title: 'Tasks', statusBarStyle: 'black-translucent' },
  icons: { apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#0b0a14',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={outfit.variable}>
      <body>
        <div className="ambient" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        {children}
        <InstallPrompt />
      </body>
    </html>
  );
}
