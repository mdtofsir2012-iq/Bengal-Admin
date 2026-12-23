import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  devIndicators: false,
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/features",
        destination: "/pages_link/features",
      },
      {
        source: "/docs",
        destination: "/pages_link/docs",
      },
      {
        source: "/dashboard",
        destination: "/pages_link/auth_done/dashboard",
      },
      {
          source: "/profile",
          destination: "/pages_link/auth_done/profile",
      },
      {
          source: "/projects/create-project",
          destination: "/pages_link/auth_done/projects/create_project",
      },
      {
          source: "/projects/:project_id/dashboard",
          destination: "/pages_link/auth_done/projects/:project_id/dashboard",
      },

      {
          source: "/projects/:project_id/settings/web-sdk",
          destination: "/pages_link/auth_done/projects/:project_id/settings/web_sdk",
      },
      {
          source: "/projects/:project_id/settings/web-sdk/:subpage*",
          destination: "/pages_link/auth_done/projects/:project_id/settings/web_sdk/:subpage*",
      },
      {
          source: "/projects/:project_id/settings/verify-sdk",
          destination: "/pages_link/auth_done/projects/:project_id/settings/verify_sdk",
      },
      {
          source: "/projects/:project_id/settings/verify-sdk/:subpage*",
          destination: "/pages_link/auth_done/projects/:project_id/settings/verify_sdk/:subpage*",
      },
      {
          source: "/projects/:project_id/settings/danger-zone",
          destination: "/pages_link/auth_done/projects/:project_id/settings/danger-zone",
      },
      {
          source: "/projects/:project_id/settings/danger-zone/:subpage*",
          destination: "/pages_link/auth_done/projects/:project_id/settings/danger-zone/:subpage*",
      },
      {
          source: "/projects/:project_id/settings/notification",
          destination: "/pages_link/auth_done/projects/:project_id/settings/notification",
      },
      {
          source: "/projects/:project_id/settings/notification/:subpage*",
          destination: "/pages_link/auth_done/projects/:project_id/settings/notification/:subpage*",
      },
      {
          source: "/projects/:project_id/add-controller",
          destination: "/pages_link/auth_done/projects/:project_id/add-controller",
      },
      {
          source: "/projects/:project_id/add-controller/list",
          destination: "/pages_link/auth_done/projects/:project_id/add-controller/list",
      },
      {
          source: "/projects/:project_id/:controller_slug*",
          destination: "/pages_link/auth_done/projects/:project_id/:controller_slug*",
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
