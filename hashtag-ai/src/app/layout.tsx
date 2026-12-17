import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
import { ToastProvider } from '@/components/ui';

export const metadata: Metadata = {
  title: { default: 'Hashtag AI — Şəxsi biznes köməkçin', template: '%s · Hashtag AI' },
  description: 'Biznesini sən qur, idarə etməyə Hashtag kömək etsin! Mikro və fərdi sahibkarlar üçün Azərbaycan dilində süni intellekt əsaslı biznes köməkçisi.',
  icons: { icon: '/favicon.svg' },
};
export const viewport: Viewport = { themeColor: '#1451BA', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="az">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
