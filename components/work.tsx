import Image from 'next/image'
import type { Project } from '@/lib/types'
import { urlFor } from '@/sanity/image'
import { ArrowUpRight, SocialIcon } from './icons'
import { Section } from './section'

function ProjectCard({ project }: { project: Project }) {
  const image = project.image?.asset ? urlFor(project.image).width(1200).height(750).url() : null
  const href = project.liveUrl || project.repoUrl

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.02] transition duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.04]">
      <div className="relative aspect-[16/10] overflow-hidden border-b border-white/5">
        {image ? (
          <Image
            src={image}
            alt={project.title}
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-violet-500/20 via-zinc-900 to-cyan-400/15">
            <span className="text-5xl font-semibold tracking-tight text-white/80">{project.title.slice(0, 1)}</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-xl font-semibold text-white">
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className="after:absolute after:inset-0">
                {project.title}
              </a>
            ) : (
              project.title
            )}
          </h3>
          {project.year && <span className="font-mono text-xs text-zinc-400">{project.year}</span>}
        </div>
        {project.summary && <p className="mt-3 leading-relaxed text-zinc-400">{project.summary}</p>}
        {project.tags && project.tags.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2">
            {project.tags.map((t) => (
              <li key={t} className="rounded-full bg-white/5 px-2.5 py-1 font-mono text-xs text-zinc-400">
                {t}
              </li>
            ))}
          </ul>
        )}
        <div className="relative z-10 mt-auto flex gap-4 pt-6 text-sm">
          {project.liveUrl && (
            <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white">
              Live <ArrowUpRight />
            </a>
          )}
          {project.repoUrl && (
            <a href={project.repoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white">
              <SocialIcon url={project.repoUrl} label="Code" /> Code
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

export function Work({ projects }: { projects: Project[] }) {
  return (
    <Section id="work" label="Work" title="Selected projects">
      <div className="grid gap-6 md:grid-cols-2">
        {projects.map((p) => (
          <ProjectCard key={p._id} project={p} />
        ))}
      </div>
    </Section>
  )
}
