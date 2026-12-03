import { Metadata } from "next";
import { draftMode } from "next/headers";

import { 
  fetchHomePage, 
  fetchLatestCaseStudies, 
  fetchLatestPosts 
} from '@/sanity/lib/fetches'

import { HomePage } from '@/types/singletons/home-page'
import HomeHero from '@/components/pages/home/home-hero'
import HomeCaseStudies from '@/components/pages/home/home-case-studies'
import HomeLatestPosts from '@/components/pages/home/home-latest-posts'

import PreviewProvider from "@/providers/preview-provider"
import HomePreview from "@/components/pages/home/home-preview"

export async function generateMetadata(): Promise<Metadata> {

  const page = await fetchHomePage()
  
  return {
    title: page?.metaTitle,
    description: page?.metaDescription,
    keywords: page?.metaKeywords,
  }
}

export default async function Home() {

  const pageData = await fetchHomePage()
  const caseStudiesData = await fetchLatestCaseStudies()
  const postsData = await fetchLatestPosts()

  const [ 
    homePage, 
    caseStudies, 
    posts 
  ] = await Promise.all([pageData, caseStudiesData, postsData])

  // Empty object when the Home Page document isn't filled in yet in Sanity
  const page = homePage ?? ({} as HomePage)

  const isDraftMode = draftMode().isEnabled;

  if (isDraftMode && process.env.SANITY_API_READ_TOKEN) {
    return (
      <PreviewProvider token={process.env.SANITY_API_READ_TOKEN}>
        <HomePreview page={page} caseStudies={caseStudies} posts={posts} />
      </PreviewProvider>
    )
  }

  return (
    <>
      <HomeHero 
        heading={page.heading}
        paragraph={page.paragraph}
        image={page.image}
        btnText={page.btnText}
        btnDestination={page.btnDestination}
      />
      {caseStudies?.length > 0 && <HomeCaseStudies caseStudies={caseStudies} />}
      {posts?.length > 0 && <HomeLatestPosts posts={posts} />}
    </>
  )
}
