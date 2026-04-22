import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  server: {
    port: 3000,
  },
  build: {
    rollupOptions: {
      input: {
        not_found: resolve(__dirname, '404.html'),
        main: resolve(__dirname, 'index.html'),
        about: resolve(__dirname, 'about.html'),
        admin: resolve(__dirname, 'admin.html'),
        insights: resolve(__dirname, 'insights.html'),
        privacy: resolve(__dirname, 'privacy.html'),
        proposal: resolve(__dirname, 'proposal.html'),
        proposal_template: resolve(__dirname, 'proposal-template.html'),
        terms: resolve(__dirname, 'terms.html'),
        work: resolve(__dirname, 'work.html')
      }
    }
  }
});
