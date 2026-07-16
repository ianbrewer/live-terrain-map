import { defineConfig } from 'vite'

export default defineConfig({
  // relative asset paths so the build works at any URL
  // (GitHub Pages subpath, workers.dev, local file preview)
  base: './',
  build: {
    // Stable vendor chunks improve repeat-visit caching when application code
    // changes, and let browsers parse independent libraries in parallel.
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          postprocessing: ['postprocessing'],
          gui: ['lil-gui'],
        },
      },
    },
  },
})
