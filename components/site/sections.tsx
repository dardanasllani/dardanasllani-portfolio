// The surface page: every section, server-rendered from lib/content.ts.
// Sections that have a machine under them carry `scan` + `data-scan` (the lens
// readout label) and an id the scanner anchors its machine to.
import type { Experience, Portfolio, Project } from '@/lib/types'
import { ArrowIcon, DownloadIcon, MailIcon, OutIcon } from './icons'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function Month({ date }: { date: string }) {
  const [y, m] = date.split('-')
  return <time dateTime={`${y}-${m}`}>{`${MONTHS[Number(m) - 1]} ${y}`}</time>
}

function Note({ text }: { text?: string }) {
  if (!text) return null
  return (
    <p className="note">
      <span className="note-k">Inside</span>
      {text}
    </p>
  )
}

const capitalise = (s: string) => s[0].toUpperCase() + s.slice(1)

function Job({ job }: { job: Experience }) {
  const id = job._id
  return (
    <article className="job grid scan" id={id} data-scan={job.company.toLowerCase()} aria-labelledby={`${id}-h`}>
      <header className="job-head">
        <h3 className="company" id={`${id}-h`}>{job.company}</h3>
        <p className="job-role">{job.role}</p>
      </header>
      <dl className="job-meta">
        <dt>Dates</dt>
        <dd className="when">
          <Month date={job.startDate} /> – {job.endDate ? <Month date={job.endDate} /> : 'now'}
        </dd>
        {job.location && (
          <>
            <dt>Location</dt>
            <dd>{job.location}</dd>
          </>
        )}
        {job.via && (
          <>
            <dt>Engagement</dt>
            <dd>{capitalise(job.via)}</dd>
          </>
        )}
      </dl>
      <div className="job-text">
        {job.summary && <p className="summary">{job.summary}</p>}
        {job.highlights && job.highlights.length > 0 && (
          <ul className="highlights">
            {job.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        )}
        <Note text={job.inside} />
      </div>
    </article>
  )
}

function ProjectEntry({ project }: { project: Project }) {
  const id = project._id
  return (
    <article className="job grid scan" id={id} data-scan={project.title.toLowerCase()} aria-labelledby={`${id}-h`}>
      <header className="job-head">
        <h3 className="company" id={`${id}-h`}>{project.title}</h3>
        {project.tags && project.tags.length > 0 && <p className="job-role">{project.tags.join(', ')}</p>}
      </header>
      <dl className="job-meta">
        {project.years && (
          <>
            <dt>Years</dt>
            <dd className="when">{project.years}</dd>
          </>
        )}
      </dl>
      <div className="job-text">
        {project.summary && <p className="summary">{project.summary}</p>}
        <Note text={project.inside} />
      </div>
    </article>
  )
}

export function SitePage({ data }: { data: Portfolio }) {
  const p = data.profile
  const mail = p.email ? `mailto:${p.email}` : undefined
  const linkedin = p.socials?.find((s) => s.label === 'LinkedIn')
  const [first, ...rest] = p.name.split(' ')
  const intro = (p.intro ?? '').split(/\n\n+/).filter(Boolean)

  return (
    <>
      <section className="intro scan" id="intro" data-scan="intro" aria-labelledby="name">
        <div className="wrap">
          <h1 className="name" id="name">
            <span>{first}</span> <span>{rest.join(' ')}</span>
          </h1>
          <div className="intro-grid grid">
            <p className="lede">
              {p.role && <span>{p.role}</span>}
              {p.focus && <span>{p.focus}</span>}
              {p.location && <span className="lede-sub">{p.location}</span>}
            </p>
            <div className="intro-copy">
              {intro.map((t, i) => (
                <p key={i} className={i === 0 ? 'lead' : undefined}>
                  {t}
                </p>
              ))}
              <p className="actions">
                {mail && (
                  <a className="btn" href={mail} data-email={p.email}>
                    <MailIcon />
                    Email Dardan
                  </a>
                )}
                {p.cv && (
                  <a className="text-link" href={p.cv} download>
                    Download CV <DownloadIcon />
                  </a>
                )}
                {linkedin && (
                  <a className="text-link" href={linkedin.url} rel="me noopener">
                    LinkedIn <OutIcon />
                  </a>
                )}
              </p>
              <Note text={p.inside?.intro} />
            </div>
          </div>
        </div>
      </section>

      <section className="sec work" aria-labelledby="work-h">
        <div className="wrap">
          <div className="sec-head grid">
            <h2 className="sec-title" id="work-h">Experience</h2>
          </div>
          {data.experience.map((job) => (
            <Job key={job._id} job={job} />
          ))}
        </div>
      </section>

      {data.projects.length > 0 && (
        <section className="sec work projects" id="projects" aria-labelledby="projects-h">
          <div className="wrap">
            <div className="sec-head grid">
              <h2 className="sec-title" id="projects-h">Projects</h2>
            </div>
            {data.projects.map((project) => (
              <ProjectEntry key={project._id} project={project} />
            ))}
          </div>
        </section>
      )}

      {p.stack && (
        <section className="sec stack scan" id="stack" data-scan="stack" aria-labelledby="stack-h">
          <div className="wrap">
            <div className="sec-head grid">
              <h2 className="sec-title" id="stack-h">Stack</h2>
            </div>
            <div className="stack-rows">
              {p.stack.map((g) => (
                <div className="stack-row grid" key={g.label}>
                  <h3>{g.label}</h3>
                  <ul>
                    {(g.items ?? []).map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="grid">
              <Note text={p.inside?.stack} />
            </div>
          </div>
        </section>
      )}

      {p.education && (
        <section className="sec edu scan" id="education" data-scan="education" aria-labelledby="edu-h">
          <div className="wrap edu-wrap">
            <div className="sec-head grid">
              <h2 className="sec-title" id="edu-h">Education</h2>
            </div>
            {p.education.map((e) => (
              <div className="edu-row grid" key={e.school}>
                <p className="edu-meta">
                  {e.years && <span className="when">{e.years}</span>}
                  {e.place && (
                    <>
                      <br />
                      {e.place}
                    </>
                  )}
                </p>
                <div className="edu-body">
                  <h3>{e.school}</h3>
                  {e.course && <p>{e.course}</p>}
                </div>
              </div>
            ))}
            <div className="grid">
              <div className="edu-extra">
                {p.notes?.map((n) => <p key={n}>{n}.</p>)}
                {p.certifications && p.certifications.length > 0 && (
                  <p>
                    <span className="k">Certifications:</span> {p.certifications.join(', ')}.
                  </p>
                )}
              </div>
              <Note text={p.inside?.education} />
            </div>
          </div>
        </section>
      )}

      <section className="sec contact scan" id="contact" data-scan="contact" aria-labelledby="contact-h">
        <div className="wrap">
          <div className="sec-head grid">
            <h2 className="sec-title" id="contact-h">Contact</h2>
          </div>
          <div className="grid">
            <div className="contact-body">
              {p.contactLine && <p className="contact-line">{p.contactLine}</p>}
              {mail && (
                <a className="contact-big" href={mail}>
                  Email Dardan{' '}
                  <span className="arrow">
                    <ArrowIcon />
                  </span>
                </a>
              )}
              {p.email && <p className="contact-addr">{p.email}</p>}
              {(p.cv || linkedin) && (
                <p className="contact-alt">
                  {p.cv && (
                    <a className="text-link" href={p.cv} download>
                      Download CV <DownloadIcon />
                    </a>
                  )}
                  {linkedin && (
                    <a className="text-link" href={linkedin.url} rel="me noopener">
                      LinkedIn <OutIcon />
                    </a>
                  )}
                </p>
              )}
            </div>
            <Note text={p.inside?.contact} />
          </div>
        </div>
      </section>

      <footer className="wrap">
        <div className="foot">
          <span>
            {p.name}
            {p.location ? `, ${p.location}` : ''}
          </span>
          {p.role && <span>{p.role}</span>}
        </div>
      </footer>
    </>
  )
}
