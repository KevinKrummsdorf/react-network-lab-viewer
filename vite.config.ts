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
      dts({ insertTypesEntry: true, include: ['src'] }),
    ],
    build: {
      lib: {
        entry: 'src/index.ts',
        name: 'ReactNetworkLabViewer',
        formats: ['es', 'cjs'],
        fileName: (format) => `index.${format}.js`,
      },
      rollupOptions: {
        external: ['react', 'react-dom'],
        output: {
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