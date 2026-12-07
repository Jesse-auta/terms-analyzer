import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';

// Discover entry points from the src directory so each chunk can be built
// independently for Chrome extension loading.
function getEntries() {
  const srcDir = path.resolve(__dirname, 'src');
  const entries: Record<string, string> = {};

  function addEntry(name: string, file: string) {
    const fullPath = path.join(srcDir, file);
    if (fs.existsSync(fullPath)) {
      entries[name] = fullPath;
    }
  }

  addEntry('popup', 'popup/main.tsx');
  addEntry('background/service-worker', 'background/service-worker.ts');
  addEntry('content/content-script', 'content/content-script.ts');

  return entries;
}

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: getEntries(),
      output: {
        entryFileNames: (chunk) => {
          // Keep names predictable for the manifest references.
          return `assets/${chunk.name}.js`;
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
