import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Life RPG — Turn Your Life Into a Character Sheet',
  description:
    'A gamified personal dashboard that turns real habits into quests, boss battles, and stat growth — built with Next.js, Zustand, and Supabase.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ink-950 font-sans text-parchment antialiased">{children}</body>
    </html>
  );
}
