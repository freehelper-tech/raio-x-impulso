import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // mssql (tedious) usa APIs de Node; garante que fique no runtime Node e não
  // seja empacotado indevidamente no bundle serverless.
  serverExternalPackages: ["mssql", "tedious"],
  // Este projeto é a raiz do tracing (evita confundir com outros lockfiles no ~).
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
