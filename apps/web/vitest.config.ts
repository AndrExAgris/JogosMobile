// Testes da lógica pura do app (sem o Vite do app, que tem plugins de build).
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['src/**/*.test.ts'], environment: 'node' } });
