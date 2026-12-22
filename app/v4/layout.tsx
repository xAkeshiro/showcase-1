import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { beforePaint } from './lib/colorway';
import { site } from './lib/content';
import { dyeSheet } from './lib/dyes';
import './v4.css';

const shrikhand = localFont({ src: './fonts/shrikhand.woff2', variable: '--f-shrikhand', weight: '400', display: 'swap' });
const cabin = localFont({ src: './fonts/cabin.woff2', variable: '--f-cabin', weight: '400 700', display: 'swap' });

const title = 'Eden Redona, made in Honolulu';
export const metadata: Metadata = {
  title: { absolute: title, template: '%s · Eden Redona' },
  description: site.intro,
  openGraph: { title, description: site.intro, type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#d63f2c' };

export default function V4Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`v4 ${shrikhand.variable} ${cabin.variable}`} data-cw="honolulu" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: beforePaint }} />
      <style dangerouslySetInnerHTML={{ __html: dyeSheet }} />
      <a className="v4-skip" href="#v4-main">
        Skip to content
      </a>
      {children}
    </div>
  );
}
