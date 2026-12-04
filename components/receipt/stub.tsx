import type { Profile } from '@/lib/types'
import { Basket } from './basket'
import { CopyEmail } from './controls'
import { ArrowOut } from './parts'
import { Qr } from './qr'

/** The torn-off part: it lies on the counter beside the receipt, always in reach. */
export function Stub({ profile }: { profile: Profile }) {
  const linkedin = profile.socials?.find((s) => /linkedin/i.test(s.url))
  const others = profile.socials?.filter((s) => s !== linkedin) ?? []

  return (
    <aside
      id="stub"
      aria-labelledby="stub-title"
      className="no-print mt-10 self-start lg:sticky lg:top-28 lg:mt-24 lg:max-w-[340px]"
    >
      {/* Perforation on small screens, where the stub follows the receipt */}
      <div aria-hidden className="mb-3 flex justify-between px-2 lg:hidden">
        {Array.from({ length: 22 }, (_, i) => (
          <span key={i} className="size-1.5 rounded-full bg-[#0b0c0d]" />
        ))}
      </div>

      <div className="paper tear-top relative px-6 pt-8 pb-7 text-[14px] leading-[1.6] shadow-[0_18px_30px_-6px_rgb(0_0_0/0.55),0_2px_5px_rgb(0_0_0/0.3)] stub-drop lg:[transform:rotate(-2.5deg)]">
        <h2 id="stub-title" className="font-dot text-[44px] font-black uppercase leading-none text-red">
          Capture
        </h2>
        <p className="mt-3">Email or LinkedIn reaches me directly.</p>

        <Basket />

        {profile.email && (
          <>
            <a
              href={`mailto:${profile.email}`}
              className="wide mt-5 flex items-center justify-between bg-ink px-4 py-3 font-bold uppercase tracking-[0.06em] text-[var(--paper)] transition-colors hover:bg-red"
            >
              Email Dardan
              <ArrowOut />
            </a>
            <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 text-[13px]">
              <span className="break-all">{profile.email}</span>
              <CopyEmail email={profile.email} />
            </p>
          </>
        )}

        <ul className="mt-5 space-y-1 border-t-[1.5px] border-dashed border-ink pt-4">
          {[linkedin, ...others].filter(Boolean).map((s) => (
            <li key={s!.url}>
              <a
                href={s!.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-bold uppercase tracking-[0.06em] underline decoration-[1.5px] hover:text-red"
              >
                {s!.label}
                <ArrowOut />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex items-end justify-between gap-4 border-t-[1.5px] border-dashed border-ink pt-4">
          <p className="text-[13px] uppercase leading-[1.5] tracking-[0.04em] narrow text-ink">
            {profile.location}
            <br />
            CET · UTC+1
          </p>
          {linkedin && <Qr value={linkedin.url} label="QR code linking to Dardan's LinkedIn profile" size={76} />}
        </div>
      </div>
    </aside>
  )
}
