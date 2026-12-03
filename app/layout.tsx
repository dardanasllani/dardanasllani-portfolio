import './globals.css'
import { Metadata } from 'next';
import { fetchSettings } from '@/sanity/lib/fetches'
import { defaultMetadata } from '@/utils/default-metadata';
import ClientLayout from '@/components/global/client-layout';
import { Settings } from '@/types/singletons/settings';

import { Inter } from 'next/font/google'
const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = defaultMetadata

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {

  // Empty object when the Settings document isn't filled in yet in Sanity
  const settings = (await fetchSettings()) ?? ({} as Settings)

  return (
    <html lang="en">
      <body className={`${inter.className} bg-[#F6F6F2]`}>
        <ClientLayout settings={settings}>
          {children}
        </ClientLayout>
      </body>
    </html>
  )
}