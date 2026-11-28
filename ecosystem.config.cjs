// PM2 process definition. `cwd` matters: server/db.js stores data in ./data relative to it.
module.exports = {
  apps: [
    {
      name: 'amigo-invisible',
      script: 'server/index.js',
      cwd: __dirname,
      env: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: '3000',
        PUBLIC_URL: 'https://amigo.rdono.duckdns.org',
      },
      max_memory_restart: '200M',
    },
  ],
};
