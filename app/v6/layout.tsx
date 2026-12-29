import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { site } from './lib/content';
import './v6.css';

const serif = localFont({ src: [{ path: '../v5/fonts/serif.woff2', style: 'normal' }, { path: '../v5/fonts/serif-italic.woff2', style: 'italic' }], variable: '--f-serif', display: 'swap' });
const sans = localFont({ src: '../v4/fonts/geologica.woff2', variable: '--f-geo', weight: '100 900', display: 'swap' });
const mono = localFont({ src: '../v5/fonts/mono.woff2', variable: '--f-mono', weight: '400', display: 'swap' });

export const metadata: Metadata = {
  title: { absolute: site.title },
  description: site.intro,
  openGraph: { title: site.title, description: site.intro, type: 'website' },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#f7f6f2' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={`v6 ${serif.variable} ${sans.variable} ${mono.variable}`}>{children}</div>;
}
