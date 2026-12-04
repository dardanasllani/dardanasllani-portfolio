import type { SanityImageSource } from '@sanity/image-url'

export type Social = { label: string; url: string }

export type Profile = {
  name: string
  role?: string
  headline?: string
  intro?: string
  about?: string
  location?: string
  available?: boolean
  availabilityText?: string
  email?: string
  avatar?: SanityImageSource & { asset?: unknown }
  socials?: Social[]
  skills?: string[]
}

export type Project = {
  _id: string
  title: string
  summary?: string
  image?: SanityImageSource & { asset?: unknown }
  tags?: string[]
  liveUrl?: string
  repoUrl?: string
  year?: number
  featured?: boolean
}

export type Experience = {
  _id: string
  role: string
  company: string
  url?: string
  location?: string
  startDate: string
  endDate?: string
  summary?: string
}

export type Portfolio = { profile: Profile; projects: Project[]; experience: Experience[] }
