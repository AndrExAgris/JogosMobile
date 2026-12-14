/// <reference types="svelte" />
/// <reference types="vite/client" />

declare const __VERSAO__: string;

/** Preferências do Open Design 2.0 (componentes/open-design.js). */
interface PreferenciasOD {
  familia: string;
  superficie: 'padrao' | 'ardosia' | 'oled';
  toque: 'afunda' | 'fixo';
  movimento: string;
  densidade: string;
  movimentoAplicado: 'completo' | 'reduzido' | 'nenhum';
}

interface Window {
  OpenDesign: {
    preferencias(): PreferenciasOD;
    montarAparencia(refazer?: boolean): void;
    definir(p: Partial<Record<keyof PreferenciasOD, string>>): void;
    restaurar(): void;
    toast(op: { tipo?: 'sucesso' | 'erro' | 'aviso' | 'info'; texto: string; acao?: { rotulo: string; ao?: () => void } }): void;
    abrirDialogo(id: string | HTMLElement): void;
    fecharDialogo(id: string | HTMLElement, valor?: string): void;
  };
}

// Versão do sql.js para o navegador (sem os módulos do Node); os tipos são os do pacote principal.
declare module 'sql.js/dist/sql-wasm.js' {
  import initSqlJs from 'sql.js';
  export default initSqlJs;
}

/** Textos do "Como jogar" de cada jogo, por id (plugin `regras` do vite.config.ts). */
declare module 'virtual:regras' {
  const regras: Record<string, string>;
  export default regras;
}
