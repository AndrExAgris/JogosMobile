// Testes da lógica do app (sem o Vite do app, que tem plugins de build). O plugin do Svelte compila as
// runas dos arquivos .svelte.ts (Sessao, Relogio).
import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({ plugins: [svelte()], test: { include: ['src/**/*.test.ts'], environment: 'node' } });
