// Chamadas da API de lotes (backend Spring em ValeViva_Financeiro).
// O "/backend" é redirecionado para o localhost:8080 no next.config.ts

import { falharComMensagem } from "./api";

export type StatusQualidade = "QUARENTENA" | "APROVADO" | "REPROVADO";

export const STATUS_QUALIDADE: StatusQualidade[] = ["QUARENTENA", "APROVADO", "REPROVADO"];

export const nomesStatusQualidade: Record<StatusQualidade, string> = {
  QUARENTENA: "Quarentena",
  APROVADO: "Aprovado",
  REPROVADO: "Reprovado",
};

export type Lote = {
  id: number;
  codigo: string;
  produtoId: number;
  produtoCodigo: string | null;
  produtoNome: string | null;
  unidade: string | null;
  registroAnvisa: string | null;
  vencimentoAnvisa: string | null;
  ordemOrigemId: number | null;
  dataFabricacao: string;
  dataValidade: string;
  vencido: boolean;
  anvisaVencida: boolean;
  statusQualidade: StatusQualidade;
  observacaoQualidade: string | null;
  saldoAtual: number;
  criadoEm: string | null;
};

export type LoteInput = {
  codigo: string;
  produtoId: number;
  ordemOrigemId: number | null;
  dataFabricacao: string;
  dataValidade: string;
};

export type EntradaLoteInput = {
  quantidade: number;
  origemDestino?: string;
  usuarioId?: number;
};

export type MovimentacaoLote = {
  id: number;
  tipo: "ENTRADA" | "SAIDA" | string;
  quantidade: number;
  dataHora: string;
  usuario: string;
  origemDestino: string | null;
  expedicaoId: number | null;
};

export type RastreabilidadeLote = {
  lote: Lote;
  saldoAtual: number;
  movimentacoes: MovimentacaoLote[];
  destinos: string[];
};

const url = (codigo: string) => `/backend/lotes/${encodeURIComponent(codigo)}`;

const json = (body: unknown): RequestInit => ({
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export async function buscarLotes(filtros?: {
  produtoId?: number;
  ordemId?: number;
  status?: StatusQualidade;
}): Promise<Lote[]> {
  const params = new URLSearchParams();
  if (filtros?.produtoId != null) params.set("produtoId", String(filtros.produtoId));
  if (filtros?.ordemId != null) params.set("ordemId", String(filtros.ordemId));
  if (filtros?.status) params.set("status", filtros.status);
  const qs = params.toString();

  const resposta = await fetch(`/backend/lotes${qs ? `?${qs}` : ""}`, { cache: "no-store" });
  if (!resposta.ok) await falharComMensagem(resposta, "Não foi possível carregar os lotes.");
  return resposta.json();
}

export async function buscarLote(codigo: string): Promise<Lote> {
  const resposta = await fetch(url(codigo), { cache: "no-store" });
  if (!resposta.ok) await falharComMensagem(resposta, "Lote não encontrado.");
  return resposta.json();
}

export async function cadastrarLote(dados: LoteInput): Promise<Lote> {
  const resposta = await fetch("/backend/lotes", { method: "POST", ...json(dados) });
  if (!resposta.ok) await falharComMensagem(resposta, "Não foi possível cadastrar o lote.");
  return resposta.json();
}

export async function atualizarLote(codigo: string, dados: LoteInput): Promise<Lote> {
  const resposta = await fetch(url(codigo), { method: "PUT", ...json(dados) });
  if (!resposta.ok) await falharComMensagem(resposta, "Não foi possível salvar o lote.");
  return resposta.json();
}

export async function excluirLote(codigo: string): Promise<void> {
  const resposta = await fetch(url(codigo), { method: "DELETE" });
  if (!resposta.ok) await falharComMensagem(resposta, "Não foi possível excluir o lote.");
}

export async function atualizarQualidadeLote(
  codigo: string,
  statusQualidade: StatusQualidade,
  observacao?: string,
): Promise<Lote> {
  const resposta = await fetch(`${url(codigo)}/qualidade`, {
    method: "PATCH",
    ...json({ statusQualidade, observacao: observacao?.trim() || null }),
  });
  if (!resposta.ok) await falharComMensagem(resposta, "Não foi possível atualizar a qualidade.");
  return resposta.json();
}

export async function registrarEntradaLote(codigo: string, dados: EntradaLoteInput): Promise<Lote> {
  const resposta = await fetch(`${url(codigo)}/entradas`, { method: "POST", ...json(dados) });
  if (!resposta.ok) await falharComMensagem(resposta, "Não foi possível registrar a entrada.");
  return resposta.json();
}

export async function buscarRastreabilidade(codigo: string): Promise<RastreabilidadeLote> {
  const resposta = await fetch(`${url(codigo)}/rastreabilidade`, { cache: "no-store" });
  if (!resposta.ok) await falharComMensagem(resposta, "Lote não encontrado.");
  return resposta.json();
}
