import type { Metadata } from 'next';
import { Inter, Lexend, Outfit, Space_Grotesk } from 'next/font/google';
import './globals.css';
import '@/styles/isotropy-flow.css';
import '@/styles/isotropy-flow-base.css';
import '@/styles/ayu.css';
import '@/styles/ayu-launch.css';
import '@/styles/flamingo-coach.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

// The Ayu theme (home page and reports): Outfit for display, Lexend for text.
const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
  display: 'swap',
});

const lexend = Lexend({
  subsets: ['latin'],
  variable: '--font-lexend',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Ayu Plus — Movement assessments',
  description: 'Camera-based movement assessments for balance, mobility, reflex, flexibility and strength.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} ${spaceGrotesk.variable} ${outfit.variable} ${lexend.variable} min-h-screen bg-[#0A0E17]`}>
        {children}
      </body>
    </html>
  );
}
