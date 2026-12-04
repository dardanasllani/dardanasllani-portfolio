import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const sans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  metadataBase: new URL('https://dardanasllani.com'),
  title: { default: 'Dardan Asllani — Software Engineer', template: '%s — Dardan Asllani' },
  description: 'Portfolio of Dardan Asllani, software engineer building web products and payment integrations.',
  openGraph: { type: 'website', url: '/', siteName: 'Dardan Asllani' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="font-sans">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-zinc-950"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  )
}
