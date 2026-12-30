import type { NextConfig } from "next";
/** Fully static: deploys to Vercel as is, or to any static host from ./out */
const config: NextConfig = { output: "export", assetPrefix: process.env.ASSET_PREFIX };
export default config;
