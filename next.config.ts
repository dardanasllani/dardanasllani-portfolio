import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  env: {
    // Printed as the receipt's REF line: the git commit this deploy was built from.
    NEXT_PUBLIC_COMMIT_REF: (process.env.COMMIT_REF || process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7),
  },
}

export default nextConfig
