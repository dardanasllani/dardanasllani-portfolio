import { portfolio } from '@/lib/content'
import { SiteHeader } from '@/components/site/header'
import { SitePage } from '@/components/site/sections'
import { ScannerLayer } from '@/components/scanner/scanner-layer'

// The page is static HTML from lib/content.ts and reads fully without JS.
// ScannerLayer adds the lens on top once WebGL2 is confirmed.
export default function HomePage() {
  return (
    <>
      <SiteHeader profile={portfolio.profile} />
      <main id="surface" tabIndex={-1}>
        <SitePage data={portfolio} />
      </main>
      <ScannerLayer stack={portfolio.profile.stack ?? []} />
    </>
  )
}
