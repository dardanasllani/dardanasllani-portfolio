import type { Metadata, Viewport } from 'next'
import { Archivo, Martian_Mono } from 'next/font/google'
import './globals.css'

// Latin only: every character on the site (Albanian ë and ç included) is in the
// latin subset, so the latin-ext files would be preloaded for nothing.
// Archivo across its width axis: condensed for the name and headings, normal for text.
const archivo = Archivo({ subsets: ['latin'], variable: '--font-archivo', axes: ['wdth'], display: 'swap' })
// Martian Mono only for scanner readouts and Inside tags.
const mono = Martian_Mono({ subsets: ['latin'], variable: '--font-martian', axes: ['wdth'], display: 'swap' })

const description =
  'Senior software engineer in Prishtina, Kosovo. Payments and e-commerce systems on Stripe, Adyen, Shopify and WooCommerce, built and run end to end.'

export const metadata: Metadata = {
  metadataBase: new URL('https://dardanasllani.com'),
  title: { default: 'Dardan Asllani, Senior Software Engineer', template: '%s · Dardan Asllani' },
  description,
  openGraph: {
    type: 'profile',
    url: '/',
    siteName: 'Dardan Asllani',
    title: 'Dardan Asllani, Senior Software Engineer',
    description,
  },
  twitter: { card: 'summary', title: 'Dardan Asllani, Senior Software Engineer', description },
}

export const viewport: Viewport = { themeColor: '#edf1f3', colorScheme: 'light' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>
        <a className="skip" href="#surface">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  )
}
