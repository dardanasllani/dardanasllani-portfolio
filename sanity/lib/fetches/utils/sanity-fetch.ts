import type { QueryParams } from '@sanity/client'
import { client } from "../../../config/sanity.client";
import { isSanityConfigured } from "../../../config/sanity.api";

export async function sanityFetch<QueryResponse>({ 
  query, 
  params = {} as QueryParams, 
  tags = [] as string[]
}: {
  query: string
  params?: QueryParams
  tags: string[]
}): Promise<QueryResponse> {
  if (!isSanityConfigured) return null as QueryResponse
  return client.fetch<QueryResponse>(query, params, {
    next: { tags }
  })
}