import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // Use relative paths for better compatibility with GitHub Pages
  server: {
    open: true
  }
});
