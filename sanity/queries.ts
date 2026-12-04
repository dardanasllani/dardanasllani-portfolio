import { defineQuery } from 'next-sanity'

export const portfolioQuery = defineQuery(`{
  "profile": *[_id == "profile"][0]{
    name, role, headline, intro, about, location, available, availabilityText,
    email, avatar, socials[]{label, url}, skills
  },
  "projects": *[_type == "project"] | order(featured desc, order asc, year desc){
    _id, title, summary, image, tags, liveUrl, repoUrl, year, featured
  },
  "experience": *[_type == "experience"] | order(startDate desc){
    _id, company, role, url, location, startDate, endDate, summary
  }
}`)
