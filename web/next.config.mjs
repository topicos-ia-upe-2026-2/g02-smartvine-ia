/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // Opcional: com BACKEND_URL definido, /backend/* é repassado ao FastAPI
  // (use NEXT_PUBLIC_API_URL=/backend para o navegador falar só com o Next).
  async rewrites() {
    const backend = process.env.BACKEND_URL
    return backend ? [{ source: "/backend/:path*", destination: `${backend.replace(/\/$/, "")}/:path*` }] : []
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ]
  },
}

export default nextConfig
