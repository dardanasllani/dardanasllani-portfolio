export type Social = { label: string; url: string }
export type StackGroup = { label: string; items?: string[] }
export type School = { school: string; course?: string; place?: string; years?: string }

/**
 * Plain-words notes on how a piece of work was built. They show on the page as
 * quiet "Inside" footnotes and light up under the scanner lens. Each one only
 * restates facts already given for that section; never a new claim.
 */
export type InsideNotes = {
  intro?: string
  stack?: string
  education?: string
  contact?: string
}

export type Profile = {
  name: string
  role?: string
  focus?: string
  location?: string
  intro?: string
  email?: string
  /** Path of the downloadable CV PDF in public/ */
  cv?: string
  socials?: Social[]
  stack?: StackGroup[]
  education?: School[]
  notes?: string[]
  certifications?: string[]
  /** One line above the contact link. */
  contactLine?: string
  inside?: InsideNotes
}

export type Project = {
  _id: string
  title: string
  summary?: string
  tags?: string[]
  liveUrl?: string
  repoUrl?: string
  years?: string
  /** Plain-words note on how it was built (see InsideNotes). */
  inside?: string
}

export type Experience = {
  _id: string
  company: string
  via?: string
  role: string
  url?: string
  location?: string
  startDate: string
  endDate?: string
  summary?: string
  highlights?: string[]
  /** Plain-words note on how it was built (see InsideNotes). */
  inside?: string
}

export type Portfolio = { profile: Profile; projects: Project[]; experience: Experience[] }
