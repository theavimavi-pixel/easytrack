// OpenNext adapter configuration for deploying apps/web-next on Cloudflare Workers.
// Install adapter before first Cloudflare deploy:
//   npm --prefix apps/web-next install -D @opennextjs/cloudflare wrangler
// Then run:
//   npx --prefix apps/web-next opennextjs-cloudflare build
//   npx --prefix apps/web-next wrangler deploy

const config = {
  default: {
    override: {
      wrapper: 'cloudflare-node',
      converter: 'edge',
      proxyExternalRequest: 'fetch',
      incrementalCache: 'dummy',
      tagCache: 'dummy',
      queue: 'dummy',
    },
  },
  edgeExternals: ['node:crypto'],
};

export default config;
