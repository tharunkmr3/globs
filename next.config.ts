import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Next 15+: move from experimental.outputFileTracingRoot -> outputFileTracingRoot
  outputFileTracingRoot: path.join(__dirname),
  // Rely on Next.js built-in CSS handling. Adding custom CSS extractors like
  // mini-css-extract-plugin can cause missing chunk files (e.g., 918.css 404).
};

export default nextConfig;
