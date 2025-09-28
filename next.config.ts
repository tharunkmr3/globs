import type { NextConfig } from "next";
import path from "path";
import MiniCssExtractPlugin from "mini-css-extract-plugin";

const nextConfig: NextConfig = {
  experimental: {
    outputFileTracingRoot: path.join(__dirname),
  },
  webpack: (config) => {
    config.plugins = config.plugins || [];
    config.plugins.push(new MiniCssExtractPlugin());
    return config;
  },
};

export default nextConfig;
