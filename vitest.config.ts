/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    test: {
        environment: 'jsdom',
        setupFiles: ['./vitest.setup.ts'],
        globals: true,
        // .agent/ holds installed agent skills with their own node:test suites,
        // which vitest cannot run — keep them out of the project test gate
        exclude: ['**/node_modules/**', '**/dist/**', '.agent/**'],
    },
});
