import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Local-first tool: every page reads live state from the core over
     MCP, so pages are rendered per request (force-dynamic). Next 16's
     cacheComponents/PPR model is deliberately NOT enabled — it buys
     nothing for a single-user local app and fights the live-data
     shell. */
};

export default nextConfig;
