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
        },
      }),
    ],
    build: {
      lib: {
        entry: 'src/index.ts',
        name: 'ReactNetworkLabViewer',
        formats: ['es', 'cjs'],
        fileName: (format) => (format === 'cjs' ? 'index.cjs' : 'index.es.js'),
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
          banner: '"use client";',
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