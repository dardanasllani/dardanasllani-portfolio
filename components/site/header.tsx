import type { Profile } from '@/lib/types'
import { ScanToggle } from '@/components/scanner/scan-toggle'

export function SiteHeader({ profile }: { profile: Profile }) {
  const linkedin = profile.socials?.find((s) => s.label === 'LinkedIn')
  return (
    <header className="bar">
      <a className="bar-name" href="#intro">
        {profile.name}
      </a>
      <nav className="bar-actions" aria-label="Contact">
        <ScanToggle />
        {linkedin && (
          <a className="bar-link" href={linkedin.url} rel="me noopener">
            LinkedIn
          </a>
        )}
        {profile.email && (
          <a className="btn btn-small" href={`mailto:${profile.email}`}>
            Email Dardan
          </a>
        )}
      </nav>
    </header>
  )
}
