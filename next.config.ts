import type { NextConfig } from "next";
import { ROUTES } from "./src/routes/paths";

const nextConfig: NextConfig = {
  output: "standalone",
  async redirects() {
    return [
      { source: ROUTES.ADMIN.ROOT, destination: ROUTES.ADMIN.DOCUMENTS, permanent: false },
      { source: ROUTES.ADVISOR.ROOT, destination: ROUTES.PORTAL.CHAT, permanent: false },
    ];
  },
};

export default nextConfig;
