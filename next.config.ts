import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  env: {
    // The git commit this deploy was built from (short SHA), available to client code.
    NEXT_PUBLIC_COMMIT_REF: (process.env.COMMIT_REF || process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7),
  },
}

export default nextConfig
