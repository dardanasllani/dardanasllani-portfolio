export function Nav({ name, links }: { name: string; links: { href: string; label: string }[] }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/5 bg-zinc-950/70 backdrop-blur-xl">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <a href="#top" className="group flex items-center gap-3">
          <span aria-hidden className="grid size-9 place-items-center rounded-xl border border-white/10 bg-white/5 font-mono text-sm font-semibold text-white transition group-hover:border-accent/50">
            {initials}
          </span>
          <span className="sr-only text-sm font-medium text-zinc-300 sm:not-sr-only">{name}</span>
        </a>
        <ul className="flex items-center gap-1 text-sm">
          {links
            .filter((l) => l.href !== '#contact')
            .map((l) => (
              <li key={l.href} className="hidden sm:block">
                <a href={l.href} className="rounded-full px-3 py-2 text-zinc-400 transition hover:text-white">
                  {l.label}
                </a>
              </li>
            ))}
          <li>
            <a
              href="#contact"
              className="ml-2 rounded-full bg-white px-4 py-2 font-medium text-zinc-950 transition hover:bg-zinc-200"
            >
              Let&apos;s talk
            </a>
          </li>
        </ul>
      </nav>
    </header>
  )
}
