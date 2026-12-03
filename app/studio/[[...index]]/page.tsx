"use client"
import { NextStudio } from 'next-sanity/studio'
import config from '@/sanity.config'
import { isSanityConfigured } from '@/sanity/config/sanity.api'

export default function StudioPage() {
  if (!isSanityConfigured) {
    return (
      <div className='min-h-screen grid place-items-center p-6 text-center'>
        <p>
          Sanity isn&apos;t connected yet. Set <code>NEXT_PUBLIC_SANITY_PROJECT_ID</code> and{' '}
          <code>NEXT_PUBLIC_SANITY_DATASET</code> in Netlify, then redeploy.
        </p>
      </div>
    )
  }
  return <NextStudio config={config} />
}
