import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { site } from './lib/content';
import './v6.css';

const serif = localFont({ src: [{ path: './fonts/serif.woff2', style: 'normal' }, { path: './fonts/serif-italic.woff2', style: 'italic' }], variable: '--f-serif', display: 'swap' });
const sans = localFont({ src: './fonts/sans.woff2', variable: '--f-sans', weight: '400 700', display: 'swap' });

export const metadata: Metadata = {
  title: { absolute: site.title },
  description: site.intro,
  openGraph: { title: site.title, description: site.intro, type: 'website' },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#0000ff' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={`v6 ${serif.variable} ${sans.variable}`}>{children}</div>;
}
