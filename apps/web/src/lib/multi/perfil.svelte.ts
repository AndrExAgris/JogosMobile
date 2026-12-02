/** Perfil do multiplayer (apelido e imagem), salvo no aparelho. Só vai para a sala ao entrar. */
import type { Perfil } from '@ja/multi';
import { gravar, ler } from '../armazenamento.ts';

const CHAVE = 'multi:perfil';
export const CORES = 10;

export async function lerPerfil(): Promise<Perfil | null> {
  return (await ler<Perfil>('preferencias', CHAVE)) ?? null;
}

export async function salvarPerfil(p: Perfil): Promise<void> {
  await gravar('preferencias', CHAVE, $state.snapshot(p));
}

/** Reduz a foto escolhida a um quadrado pequeno (vai pela rede para cada jogador). */
export async function reduzirFoto(arquivo: File, lado = 96): Promise<string> {
  const bitmap = await createImageBitmap(arquivo);
  const c = document.createElement('canvas');
  c.width = c.height = lado;
  const k = Math.min(bitmap.width, bitmap.height);
  c.getContext('2d')!.drawImage(bitmap, (bitmap.width - k) / 2, (bitmap.height - k) / 2, k, k, 0, 0, lado, lado);
  bitmap.close();
  return c.toDataURL('image/jpeg', 0.8);
}
