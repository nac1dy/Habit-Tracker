import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@': '/src/walking_skel/walking-skel/app',
        },
        dedupe: ['react', 'react-dom'],
    },
    test: {
        environment: "node",
        include: ["tests/unit/**/*.test.{ts,tsx}"],
        setupFiles: ["./tests/setup.ts"],
    },
});