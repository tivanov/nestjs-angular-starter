// Example PM2 config. See docs/deployment/backend-deployment.md.
// Copied next to the build output by prepare-prod.sh and prepare-stage.sh.
// The .cjs extension is needed because package.json sets "type": "module".
module.exports = {
  apps: [
    {
      name: 'nest-angular-starter',
      script: 'src/main.js',
      // Uploads are stored relative to the working directory
      cwd: __dirname,
      // The app starts its own worker per CPU core, so PM2 runs one instance
      exec_mode: 'fork',
      instances: 1,
      env_production: {
        NODE_ENV: 'production',
      },
      env_stage: {
        NODE_ENV: 'stage',
      },
    },
  ],
};
