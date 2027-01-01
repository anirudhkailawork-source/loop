import './globals.css';
import './watch.css';
import './studio.css';
import './library.css';
import './landing.css';
import './closing.css';
import './film.css';
import './page.css';
import type { Metadata, Viewport } from 'next';
import { Archivo, Hanken_Grotesk } from 'next/font/google';
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--archivo' });
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--hanken' });
export const metadata: Metadata = {
  title: { default: 'Loop: video that comes back with an answer', template: '%s | Loop' },
  description: 'Record your screen, pin a question to the moment it matters, and see who still owes you an answer.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0e091e' };
export const dynamic = 'force-dynamic';
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${hanken.variable}`}>
      <body>{children}</body>
    </html>
  );
}
