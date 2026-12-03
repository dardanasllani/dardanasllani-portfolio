import 'server-only'

import { groq } from 'next-sanity'
import { client } from '../sanity/config/sanity.client'
import { isSanityConfigured, readToken } from '../sanity/config/sanity.api'

export async function generateStaticSlugs(type: string) {
  if (!isSanityConfigured) return []
  return client
    .withConfig({ token: readToken, perspective: 'published' })
    .fetch<string[]>(
      groq`*[_type == $type && defined(slug.current)]{"slug": slug.current}`,
      { type },
      { 
        next: { 
          tags: [type] 
        } 
      },
    )
}