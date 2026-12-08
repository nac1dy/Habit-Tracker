import { defineConfig } from "vitest/config"
import path from "node:path"


export default defineConfig({
    resolve: {
        alias: {
            "@": path.resolve(__dirname, ".")
        },
    },
    
    
    test: {
        environment: "node",
        
        include: ["tests/integration/**/*.test.{ts,tsx}"],
        setupFiles: ["./tests/integration/setup.ts"],
        globalSetup: "./tests/integration/globalSetup.ts",
    
        testTimeout: 10000,
    
    },
});