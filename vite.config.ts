import { copyFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';

export default defineConfig(({ command }) => {
  if (command === 'serve') {
    return {
      plugins: [react()],
      root: 'dev',
      server: {
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        watch: {
          usePolling: true,
        },
      },
    };
  }

  return {
    plugins: [
      react(),
      dts({
        rollupTypes: true,
        include: ['src'],
        afterBuild: () => {
          copyFileSync('dist/index.d.ts', 'dist/index.d.cts');
          copyFileSync('dist/core.d.ts', 'dist/core.d.cts');
        },
      }),
    ],
    build: {
      lib: {
        entry: {
          index: 'src/index.ts',
          core: 'src/core.ts',
        },
        formats: ['es', 'cjs'],
        fileName: (format, entryName) =>
          format === 'cjs' ? `${entryName}.cjs` : `${entryName}.es.js`,
      },
      rollupOptions: {
        external: [
          'react',
          'react-dom',
          'react/jsx-runtime',
          'react/jsx-dev-runtime',
          /^react\/.*/,
          /^react-dom\/.*/,
        ],
        output: {
          banner: (chunk) => (chunk.isEntry && chunk.name === 'index' ? '"use client";' : ''),
          globals: {
            react: 'React',
            'react-dom': 'ReactDOM',
          },
          assetFileNames: (assetInfo) => {
            if (assetInfo.name?.endsWith('.css')) return 'style.css';
            return assetInfo.name || 'assets/[name]-[hash][extname]';
          },
        },
      },
    },
  };
});