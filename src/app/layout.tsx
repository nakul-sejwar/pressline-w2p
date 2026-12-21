import type { Metadata } from 'next';
import { Space_Grotesk, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import { ToastProvider } from '@/components/ToastProvider';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['500', '600', '700'],
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Pressline — Custom Web-to-Print Platform',
  description:
    'Six print divisions, one owned platform. Instant pricing, constrained in-browser designer, versioned proofs, and automated production output.',
  icons: {
    icon: '/pressline-logo.svg',
    shortcut: '/pressline-logo.svg',
    apple: '/pressline-logo.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F7F6F2] text-[#141619] font-sans antialiased selection:bg-[#D95D39]/20 selection:text-[#141619]">
        <ToastProvider>
          <Navbar />
          <main>{children}</main>
        </ToastProvider>
        <footer className="border-t border-[#E2E4E8] bg-white mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-neutral-500">
            <div>
              <span className="font-display font-bold text-[#141619] tracking-tight text-sm">
                PRESSLINE PRINTWORKS
              </span>
              <span className="ml-3 font-mono">
                6 DIVISIONS · PARAMETER-DRIVEN W2P ENGINE
              </span>
            </div>
            <div className="flex items-center gap-6 font-mono">
              <span>VAT-INCLUSIVE PRICING</span>
              <span>300 DPI + BLEED OUTPUT</span>
              <span>XERO-READY</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
