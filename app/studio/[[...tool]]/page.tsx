import { NextStudio } from 'next-sanity/studio'
import config from '@/sanity.config'
import { isSanityConfigured } from '@/sanity/env'

export const dynamic = 'force-static'
export { metadata, viewport } from 'next-sanity/studio'

export default function StudioPage() {
  if (!isSanityConfigured) {
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-2xl font-semibold">Sanity is not connected yet</h1>
          <p className="text-zinc-400">
            Set <code className="text-zinc-200">NEXT_PUBLIC_SANITY_PROJECT_ID</code> and{' '}
            <code className="text-zinc-200">NEXT_PUBLIC_SANITY_DATASET</code>, then redeploy.
          </p>
        </div>
      </main>
    )
  }
  return <NextStudio config={config} />
}
