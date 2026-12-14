/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Make sure the knowledge-graph data file is bundled with the /api/ask server
  // function when deployed (otherwise the live site would have no data to read).
  outputFileTracingIncludes: {
    "/api/ask": ["./data/careers.ttl"],
  },
};

export default nextConfig;
