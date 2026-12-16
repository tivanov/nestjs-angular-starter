import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Node has its own `localStorage` global, unusable without a file flag, and it hides jsdom's.
    execArgv: ['--no-experimental-webstorage'],
  },
});
