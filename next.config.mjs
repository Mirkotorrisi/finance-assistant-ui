/** @type {import('next').NextConfig} */

// The browser only talks to this server: `/api/*` and `/gateway/*` are proxied to the other two services by
// `proxy.ts`, which reads API_INTERNAL_URL / GATEWAY_INTERNAL_URL at request time (a `rewrites()` entry here would
// freeze the URLs of the build machine into the image). Output is the standalone Node server, the only mode the
// proxy works in; the browser-side overrides NEXT_PUBLIC_API_BASE_URL / NEXT_PUBLIC_LLM_API_BASE_URL remain for a
// deployment that reaches the services directly.
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
}

export default nextConfig
