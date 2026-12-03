export const useCdn = false
export const studioUrl = '/studio'

export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'

export const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || ''

export const apiVersion = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2023-06-21'

// False until NEXT_PUBLIC_SANITY_PROJECT_ID is set. Until then the site skips
// all Sanity calls and renders with empty content instead of failing the build.
export const isSanityConfigured = projectId !== ''

export const readToken = process.env.SANITY_API_READ_TOKEN || ''
export const revalidateSecret = process.env.SANITY_REVALIDATE_SECRET