import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { site } from './lib/content';
import './v4.css';

const geologica = localFont({
  src: './fonts/geologica.woff2',
  variable: '--f-geo',
  weight: '100 900',
  display: 'swap',
});
// three characters each: black star in Japanese and Chinese, and in Korean
const dela = localFont({ src: './fonts/dela.woff2', variable: '--f-dela', weight: '400', display: 'swap', preload: false });
const han = localFont({ src: './fonts/han.woff2', variable: '--f-han', weight: '400', display: 'swap', preload: false });

const title = 'Eden Redona, from Oahu';
export const metadata: Metadata = {
  title: { absolute: title },
  description: site.intro,
  openGraph: { title, description: site.intro, type: 'website' },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#f3f4f6' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={`v4 ${geologica.variable} ${dela.variable} ${han.variable}`}>{children}</div>;
}
