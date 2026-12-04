export type Social = { label: string; url: string }
export type StackGroup = { label: string; items?: string[] }
export type School = { school: string; course?: string; place?: string; years?: string }

export type Profile = {
  name: string
  role?: string
  focus?: string
  location?: string
  intro?: string
  email?: string
  socials?: Social[]
  stack?: StackGroup[]
  education?: School[]
  notes?: string[]
  certifications?: string[]
}

export type Project = {
  _id: string
  title: string
  summary?: string
  tags?: string[]
  liveUrl?: string
  repoUrl?: string
  years?: string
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
}

export type Portfolio = { profile: Profile; projects: Project[]; experience: Experience[] }
