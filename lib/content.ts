import { client } from '@/sanity/client'
import { isSanityConfigured } from '@/sanity/env'
import { portfolioQuery } from '@/sanity/queries'
import { fallback } from './fallback'
import type { Portfolio, Profile } from './types'

const REVALIDATE_SECONDS = 60

/** Drops null/empty values so they don't overwrite the fallback. */
function filled<T extends object>(obj: T | null | undefined): Partial<T> {
  if (!obj) return {}
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)),
  ) as Partial<T>
}

export async function getPortfolio(): Promise<Portfolio> {
  if (!isSanityConfigured) return fallback

  try {
    const data = await client.fetch<{ profile: Profile | null; projects: Portfolio['projects'] | null; experience: Portfolio['experience'] | null }>(
      portfolioQuery,
      {},
      { next: { revalidate: REVALIDATE_SECONDS } },
    )
    return {
      profile: { ...fallback.profile, ...filled(data.profile) },
      projects: data.projects ?? [],
      experience: data.experience ?? [],
    }
  } catch (error) {
    // Never take the site down because the CMS is unreachable.
    console.error('Sanity fetch failed, using fallback content', error)
    return fallback
  }
}
