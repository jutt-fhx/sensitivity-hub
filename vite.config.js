import { defineConfig } from 'vite';

// GitHub Pages serves project sites from /<repo-name>/. A relative base ('./')
// keeps asset URLs working no matter which repository name or custom domain
// is used. Navigation uses hash routing (#/path), so no server rewrites are
// needed after deployment.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
