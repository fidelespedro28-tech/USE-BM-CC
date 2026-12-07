import { supabase } from './supabase';

export type PeriodPreset = 'hoje' | '7d' | '30d' | 'mes_atual' | 'mes_anterior' | 'personalizado';

export function mapDbError(error: { code?: string; message?: string } | null | undefined, fallback: string): string {
  if (!error) return fallback;
  if (error.code === '23505') return 'Já existe um registro cadastrado com esses dados (ex.: SKU ou slug duplicado).';
  if (error.code === '23503') {
    return 'Este registro possui histórico vinculado e não pode ser excluído fisicamente. Desative-o para preservar os dados.';
  }
  if (error.code === '23514') return 'Dados inválidos: confira preço promocional, CEP (8 dígitos), estoque ou dimensões.';
  if (error.code === '42501') return 'Sem permissão administrativa para executar esta operação.';
  if (error.message && (
    error.message.includes('Estoque insuficiente') ||
    error.message.includes('já foi convertida') ||
    error.message.includes('já está cancelada') ||
    error.message.includes('motivo') ||
    error.message.includes('Variante') ||
    error.message.includes('Acesso administrativo negado')
  )) {
    return error.message;
  }
  return fallback;
}

export async function removeStorageImageByUrl(url: string): Promise<void> {
  if (!supabase || !url) return;
  const marker = '/storage/v1/object/public/product-images/';
  const idx = url.indexOf(marker);
  if (idx === -1) return;
  const objectPath = decodeURIComponent(url.slice(idx + marker.length));
  if (objectPath) {
    await supabase.storage.from('product-images').remove([objectPath]);
  }
}

export function getPeriodRange(
  preset: PeriodPreset,
  customStart: string,
  customEnd: string
): { startIso: string; endIso: string; label: string } {
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  if (preset === 'hoje') {
    return { startIso: startOfToday.toISOString(), endIso: endOfToday.toISOString(), label: 'Hoje' };
  }
  if (preset === '7d') {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 6);
    return { startIso: start.toISOString(), endIso: endOfToday.toISOString(), label: 'Últimos 7 dias' };
  }
  if (preset === '30d') {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 29);
    return { startIso: start.toISOString(), endIso: endOfToday.toISOString(), label: 'Últimos 30 dias' };
  }
  if (preset === 'mes_atual') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    return { startIso: start.toISOString(), endIso: endOfToday.toISOString(), label: 'Mês atual' };
  }
  if (preset === 'mes_anterior') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    return { startIso: start.toISOString(), endIso: end.toISOString(), label: 'Mês anterior' };
  }

  const parsedStart = customStart ? new Date(`${customStart}T00:00:00`) : startOfToday;
  const parsedEnd = customEnd ? new Date(`${customEnd}T23:59:59.999`) : endOfToday;
  return {
    startIso: Number.isNaN(parsedStart.getTime()) ? startOfToday.toISOString() : parsedStart.toISOString(),
    endIso: Number.isNaN(parsedEnd.getTime()) ? endOfToday.toISOString() : parsedEnd.toISOString(),
    label: 'Período personalizado',
  };
}
