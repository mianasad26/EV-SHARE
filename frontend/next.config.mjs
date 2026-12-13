import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import dotenv from "dotenv";

const rootEnvPath = resolve(process.cwd(), "../.env");
const localEnvPath = resolve(process.cwd(), ".env.local");
const readMapboxToken = (path) => {
  if (!existsSync(path)) return undefined;
  return dotenv.parse(readFileSync(path)).NEXT_PUBLIC_MAPBOX_TOKEN;
};

const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  ?? readMapboxToken(localEnvPath)
  ?? readMapboxToken(rootEnvPath)
  ?? "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_MAPBOX_TOKEN: mapboxToken
  }
};

export default nextConfig;
