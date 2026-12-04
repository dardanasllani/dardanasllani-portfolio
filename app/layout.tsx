import type { Metadata, Viewport } from 'next'
import { Doto, Martian_Mono } from 'next/font/google'
import './globals.css'

const dot = Doto({ subsets: ['latin', 'latin-ext'], variable: '--font-doto', axes: ['ROND'] })
const mono = Martian_Mono({ subsets: ['latin', 'latin-ext'], variable: '--font-martian', axes: ['wdth'] })

export const metadata: Metadata = {
  metadataBase: new URL('https://dardanasllani.com'),
  title: { default: 'Dardan Asllani, Senior Software Engineer', template: '%s · Dardan Asllani' },
  description:
    'Senior software engineer in Prishtina, Kosovo, working on payments and e-commerce: Stripe Connect, Adyen for Platforms, Shopify and WooCommerce integrations.',
  openGraph: { type: 'profile', url: '/', siteName: 'Dardan Asllani' },
}

export const viewport: Viewport = { themeColor: '#1e2124' }

// Applies the saved paper stock before first paint, so the merchant copy never flashes white.
const paperScript = `try{var c=localStorage.getItem('copy');if(c==='merchant')document.documentElement.dataset.copy=c}catch(e){}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dot.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: paperScript }} />
      </head>
      <body>
        <a
          href="#content"
          className="no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-[var(--paper)] focus:px-4 focus:py-2 focus:text-sm focus:text-ink"
        >
          Skip to the receipt
        </a>
        {children}
      </body>
    </html>
  )
}
