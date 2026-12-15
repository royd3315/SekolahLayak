import type { NextConfig } from "next";

const config: NextConfig = {
  outputFileTracingIncludes: {
    "/api/*": ["./node_modules/@prisma/client/**/*", "./node_modules/.prisma/client/**/*"],
  },
};

export default config;
