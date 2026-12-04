import type { Portfolio } from '@/lib/types'
import { YearChart } from './chart'
import { PrintTime } from './controls'
import { duration, monthYear, months } from './dates'
import { ArrowOut, Band, Leader, Rule } from './parts'
import { Qr } from './qr'

export function Receipt({ profile, experience, projects }: Portfolio) {
  const [first, ...rest] = profile.name.toUpperCase().split(/\s+/)
  const ref = process.env.NEXT_PUBLIC_COMMIT_REF || 'LOCAL'
  const linkedin = profile.socials?.find((s) => /linkedin/i.test(s.url))
  const intro = (profile.intro ?? '').split(/\n\s*\n/).filter((p) => p.trim())
  const since = experience.length ? [...experience].sort((a, b) => a.startDate.localeCompare(b.startDate))[0].startDate : undefined

  return (
    <article
      id="top"
      aria-label={`Receipt: ${profile.name}`}
      className="paper feed tear-bottom print-flat relative z-0 -mt-2 px-5 pt-10 pb-16 text-[clamp(12.5px,0.3vw+11.4px,15px)] leading-[1.6] shadow-[0_22px_40px_-8px_rgb(0_0_0/0.55),0_2px_6px_rgb(0_0_0/0.35)] [container-type:inline-size] sm:px-9"
    >
      {/* Merchant header */}
      <header className="text-center">
        <h1 className="font-dot text-[19.5cqi] font-black uppercase leading-[0.86] tracking-[-0.02em] print:text-[34pt]">
          <span className="block">{first}</span>
          {rest.length > 0 && <span className="block">{rest.join(' ')}</span>}
        </h1>
        <p className="wide mt-6 font-bold uppercase tracking-[0.06em]">{profile.role}</p>
        {profile.focus && <p className="uppercase tracking-[0.06em]">{profile.focus}</p>}
        {profile.location && <p className="uppercase tracking-[0.06em] narrow text-ink">{profile.location}</p>}
      </header>

      <Rule kind="double" />

      <div className="space-y-0.5 uppercase">
        <Leader label="Terminal" value="dardanasllani.com" />
        <Leader label="Ref" value={ref} />
        <Leader label="Date" value={<PrintTime />} />
        <Leader label="Type" value="Hire · senior engineer" />
      </div>

      <div className="avoid-break mt-6 text-center">
        <p className="wide bg-red py-2 text-[1.4em] font-bold uppercase tracking-[0.18em] text-[var(--paper)] print:bg-transparent print:text-black print:border-2 print:border-black">
          Authorized
        </p>
        <p className="mt-2">
          <span className="print:hidden">Awaiting capture. </span>
          <a href="#stub" className="no-print font-bold underline decoration-[1.5px] hover:text-red">
            Tear off the stub
          </a>
          <span className="hidden print:inline">
            Contact: {profile.email} · {linkedin?.url.replace(/^https?:\/\/(www\.)?/, '')}
          </span>
        </p>
      </div>

      {intro.length > 0 && (
        <div className="mt-8 space-y-4">
          {intro.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}

      {/* Experience */}
      {experience.length > 0 && (
        <section aria-labelledby="items">
          <Band id="items">Line items</Band>
          <ol className="space-y-9">
            {experience.map((job, i) => {
              const current = !job.endDate
              return (
                <li key={job._id} className="avoid-break" data-scan={job._id} data-scan-label={job.company} data-scan-tag="+ In basket">
                  <Leader
                    label={
                      <span className="flex items-baseline gap-3">
                        <span className="tabular-nums narrow text-ink">{String(i + 1).padStart(2, '0')}</span>
                        <h3 className="wide text-[1.08em] font-bold uppercase">
                          {job.url ? (
                            <a href={job.url} target="_blank" rel="noopener noreferrer" className="hover:text-red">
                              {job.company}
                            </a>
                          ) : (
                            job.company
                          )}
                        </h3>
                      </span>
                    }
                    value={<span className="font-bold">{duration(months(job.startDate, job.endDate))}</span>}
                  />
                  <div className="pl-[calc(2ch+0.75rem)]">
                    <p>
                      {job.role}
                      {job.via && <span className="narrow text-ink"> · {job.via}</span>}
                    </p>
                    <p className="text-[0.85em] uppercase tracking-[0.04em] narrow text-ink">
                      {monthYear(job.startDate)} – {monthYear(job.endDate)}
                      {job.location && ` · ${job.location}`}
                    </p>
                    {job.summary && <p className="mt-2">{job.summary}</p>}
                    {job.highlights && job.highlights.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {job.highlights.map((h) => (
                          <li key={h} className="pl-[2ch] -indent-[2ch]">
                            - {h}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-3 text-right">
                      <span className={`stamp text-[0.8em] uppercase ${current ? 'text-red' : 'text-ink'}`}>
                        {current ? 'Authorized · in progress' : 'Captured'}
                      </span>
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>

          <Band id="years">Items by year</Band>
          <div data-scan="years" data-scan-label="Timeline" data-scan-tag="+ In basket">
            <YearChart items={experience} />
          </div>
        </section>
      )}

      {/* Stack */}
      {profile.stack && profile.stack.length > 0 && (
        <section aria-labelledby="stack">
          <Band id="stack">Scanned items</Band>
          <dl className="space-y-3" data-scan="stack" data-scan-label="Stack" data-scan-tag="+ In basket">
            {profile.stack.map((g) => (
              <div key={g.label} className="avoid-break grid gap-x-4 sm:grid-cols-[12ch_1fr]">
                <dt className="wide font-bold uppercase">{g.label}</dt>
                <dd>{g.items?.join(' · ')}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Projects */}
      {projects.length > 0 && (
        <section aria-labelledby="projects">
          <Band id="projects">Add-ons</Band>
          <ul className="space-y-7">
            {projects.map((p) => {
              const href = p.liveUrl || p.repoUrl
              return (
                <li key={p._id} className="avoid-break" data-scan={p._id} data-scan-label={p.title} data-scan-tag="+ In basket">
                  <Leader
                    label={
                      <h3 className="wide font-bold uppercase">
                        {href ? (
                          <a href={href} target="_blank" rel="noopener noreferrer" data-print-url={href} className="inline-flex items-center gap-1 hover:text-red">
                            {p.title}
                            <ArrowOut />
                          </a>
                        ) : (
                          p.title
                        )}
                      </h3>
                    }
                    value={p.years ?? ''}
                  />
                  {p.summary && <p className="mt-1">{p.summary}</p>}
                  {p.tags && p.tags.length > 0 && (
                    <p className="mt-1 text-[0.85em] uppercase tracking-[0.04em] narrow text-ink">{p.tags.join(' / ')}</p>
                  )}
                  {p.liveUrl && p.repoUrl && (
                    <p className="mt-1 text-[0.85em]">
                      <a href={p.repoUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-red">
                        Source
                      </a>
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {/* Education and the rest */}
      {(profile.education?.length || profile.certifications?.length || profile.notes?.length) && (
        <section aria-labelledby="education">
          <Band id="education">Education</Band>
          {profile.education && (
            <ul className="space-y-3" data-scan="education" data-scan-label="Education" data-scan-tag="+ In basket">
              {profile.education.map((e) => (
                <li key={e.school} className="avoid-break">
                  <Leader label={<span className="wide font-bold uppercase">{e.school}</span>} value={e.years ?? ''} />
                  <p>
                    {e.course}
                    {e.place && <span className="narrow text-ink"> · {e.place}</span>}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {profile.notes?.map((n) => (
            <p key={n} className="mt-4 border-[1.5px] border-dashed border-ink px-3 py-2">
              {n}
            </p>
          ))}
          {profile.certifications && profile.certifications.length > 0 && (
            <div className="mt-6">
              <h3 className="wide font-bold uppercase">Certificates</h3>
              <ul className="mt-1">
                {profile.certifications.map((c) => (
                  <li key={c} className="pl-[2ch] -indent-[2ch]">
                    - {c}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Total */}
      <section aria-labelledby="total" className="avoid-break">
        <Band id="total">Total</Band>
        <div className="space-y-0.5 uppercase">
          <Leader label="Roles" value={experience.length} />
          {since && <Leader label="First line item" value={monthYear(since)} />}
        </div>
        <Rule kind="dash" />
        <p className="flex items-end justify-between gap-4">
          <span className="wide pb-2 font-bold uppercase">Years in production</span>
          <span className="font-dot text-[16cqi] font-black leading-none text-red print:text-[28pt]">5+</span>
        </p>
        <Rule kind="dash" />
        <div className="uppercase">
          <Leader
            label="Pay with"
            value={
              <span className="flex gap-3">
                {profile.email && (
                  <a href={`mailto:${profile.email}`} className="font-bold underline decoration-[1.5px] hover:text-red">
                    Email
                  </a>
                )}
                {linkedin && (
                  <a href={linkedin.url} target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-[1.5px] hover:text-red">
                    LinkedIn
                  </a>
                )}
              </span>
            }
          />
        </div>
      </section>

      {/* Foot */}
      <footer className="mt-12 flex flex-col items-center text-center">
        {linkedin && (
          <div className="no-print">
            <Qr value={linkedin.url} label="QR code linking to Dardan's LinkedIn profile" size={128} />
          </div>
        )}
        <p className="wide mt-6 font-bold uppercase tracking-[0.1em]">Faleminderit · Thank you</p>
        <p className="mt-1 text-[0.8em] uppercase tracking-[0.12em] narrow text-ink">
          <span className="copy-customer">Customer copy</span>
          <span className="copy-merchant">Merchant copy</span>
          {' · '}keep for your records
        </p>
      </footer>
    </article>
  )
}
