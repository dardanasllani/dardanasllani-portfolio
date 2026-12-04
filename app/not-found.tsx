import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="font-mono text-sm text-accent">404</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white">Page not found</h1>
        <p className="mt-3 text-zinc-400">This page doesn&apos;t exist (anymore).</p>
        <Link
          href="/"
          className="mt-8 inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200"
        >
          Back home
        </Link>
      </div>
    </main>
  )
}
