/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['pg', '@electric-sql/pglite'],
  eslint: { ignoreDuringBuilds: true },
  devIndicators: false,
};
export default nextConfig;
