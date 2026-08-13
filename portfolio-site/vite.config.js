import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: '@', replacement: resolve(__dirname, 'src') }
    ]
  },
  server: {
    port: 3000,
  },
  build: {
    rollupOptions: {
      input: {
        not_found: resolve(__dirname, '404.html'),
        main: resolve(__dirname, 'index.html'),
        about: resolve(__dirname, 'about.html'),
        insights: resolve(__dirname, 'insights.html'),
        privacy: resolve(__dirname, 'privacy.html'),
        proposal: resolve(__dirname, 'proposal.html'),
        proposal_template: resolve(__dirname, 'proposal-template.html'),
        terms: resolve(__dirname, 'terms.html'),
        agencies: resolve(__dirname, 'agencies.html'),
        brands: resolve(__dirname, 'brands.html'),
        docs: resolve(__dirname, 'docs.html'),
        story: resolve(__dirname, 'story.html'),
        work: resolve(__dirname, 'work.html'),
        service_detail: resolve(__dirname, 'service-detail.html')
      }
    }
  }
});
