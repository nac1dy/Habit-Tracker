import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { loadEnv } from 'vite';

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, '.'),
        },
        dedupe: ['react', 'react-dom'],
    },
    test: {
        environment: "node",
        env:loadEnv("test", process.cwd(), ""),

        include: ["tests/unit/**/*.test.{ts,tsx}"],
        setupFiles: ["./tests/setup.ts"],
    },
});