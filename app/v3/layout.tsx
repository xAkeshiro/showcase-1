import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Header } from './components/Header';
import { skipIntroScript } from './components/ready';
import { site } from './lib/content';
import './v3.css';

const archivo = localFont({
  src: './fonts/archivo.woff2',
  variable: '--f-archivo',
  weight: '100 900',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
  display: 'swap',
});
// CJK faces are subset to the characters the design uses (10 KB and 4 KB)
const mincho = localFont({ src: './fonts/mincho.woff2', variable: '--f-mincho', weight: '800', display: 'swap', preload: false });
const batang = localFont({ src: './fonts/batang.woff2', variable: '--f-batang', weight: '700', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: { absolute: 'Eden Redona, developer and designer', template: '%s · Eden Redona' },
  description: site.intro,
  openGraph: { title: 'Eden Redona, developer and designer', description: site.intro, type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#cdd1d6' };

export default function V3Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`v3 ${archivo.variable} ${mincho.variable} ${batang.variable}`}>
      <script dangerouslySetInnerHTML={{ __html: skipIntroScript }} />
      <a className="v3-skip" href="#v3-main">
        Skip to content
      </a>
      <Header />
      <main id="v3-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
