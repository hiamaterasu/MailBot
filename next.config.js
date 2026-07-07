/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  // nodemailer is a server-only dependency; keep it external to the bundle
  experimental: {
    serverComponentsExternalPackages: ["nodemailer"],
  },
};

module.exports = nextConfig;
