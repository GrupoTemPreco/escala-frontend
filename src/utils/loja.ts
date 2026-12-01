import type { Store } from '@/types';

/** "13" → "Loja 13", "02" → "Loja 2". Código que não é número (ex.: ESC) fica como está. */
export function numeroLoja(store: Pick<Store, 'code' | 'name'> | undefined): string {
  if (!store) return 'Loja';
  const code = (store.code ?? '').trim();
  if (/^\d+$/.test(code)) return `Loja ${Number(code)}`;
  return code || store.name;
}

/** "Loja 13 · Drogarias Tempreço - Farrula" (para textos corridos e listas simples). */
export function rotuloLoja(store: Pick<Store, 'code' | 'name'> | undefined): string {
  if (!store) return '';
  const numero = numeroLoja(store);
  return numero === store.name ? store.name : `${numero} · ${store.name}`;
}

/** Ordena pelo número da loja (lojas sem número vão para o fim). */
export function ordenarLojas<T extends Pick<Store, 'code' | 'name'>>(lojas: T[]): T[] {
  const chave = (s: T) => (/^\d+$/.test((s.code ?? '').trim()) ? Number(s.code) : Number.POSITIVE_INFINITY);
  return [...lojas].sort((a, b) => chave(a) - chave(b) || a.name.localeCompare(b.name, 'pt-BR'));
}
