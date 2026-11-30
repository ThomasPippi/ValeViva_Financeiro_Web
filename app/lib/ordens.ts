import { falharComMensagem } from "./api";

export type StatusOrdem =
  | "EMITIDA"
  | "AGUARDANDO_MATERIAIS"
  | "LIBERADA"
  | "EM_PRODUCAO"
  | "CONCLUIDA"
  | "CANCELADA";

export type ItemNecessidade = {
  materialId?: number;
  codigoMaterial?: string;
  descricaoMaterial?: string;
  necessario: number;
  disponivel: number;
  falta: number;
};

export type OrdemProducao = {
  id: number;
  numero?: string;
  produtoId?: number;
  codigoProduto?: string;
  descricaoProduto?: string;
  quantidade: number;
  prazo: string;
  prioridade: number;
  status: StatusOrdem | string;
  emitidaEm?: string;
  faltas?: ItemNecessidade[];
};

export type EmitirOrdemInput = {
  produtoId: number;
  quantidade: number;
  prazo: string;
  prioridade: number;
};

// "/backend" é redirecionado para a API Spring no next.config.ts (evita erro de CORS)
const API_BASE_URL = "/backend";

async function parseResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const texto = await res.text().catch(() => "");
    throw new Error(texto || `Erro HTTP ${res.status}`);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export async function listarOrdensProducao(
  status?: StatusOrdem | "TODAS"
): Promise<OrdemProducao[]> {
  const res = await fetch(`${API_BASE_URL}/ordens-producao`, { cache: "no-store" });
  const dados = await parseResponse<OrdemProducao[] | { content?: OrdemProducao[] }>(res);
  const ordens = Array.isArray(dados) ? dados : dados.content ?? [];
  // o backend não filtra por status, então filtra aqui
  if (status && status !== "TODAS") {
    return ordens.filter((ordem) => ordem.status === status);
  }
  return ordens;
}

export async function emitirOrdemProducao(
  payload: EmitirOrdemInput
): Promise<OrdemProducao> {
  const res = await fetch(`${API_BASE_URL}/ordens-producao`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<OrdemProducao>(res);
}

// ---------- Detalhe da OP (verificação de materiais pela BOM) ----------

export type NecessidadeMaterial = {
  materialId: number;
  codigoMaterial: string;
  descricaoMaterial: string;
  unidade: string;
  necessario: number;
  disponivel: number;
  falta: number;
};

export type OrdemProducaoDetalhe = {
  id: number;
  numero: string;
  produtoId: number;
  codigoProduto: string;
  descricaoProduto: string;
  quantidade: number;
  prazo: string;
  prioridade: number;
  status: StatusOrdem | string;
  emitidaEm: string | null;
  /** false quando o produto não tem BOM: não dá para verificar materiais. */
  temBom: boolean;
  necessidades: NecessidadeMaterial[];
  faltas: NecessidadeMaterial[];
};

/** GET /ordens-producao/{id}: só leitura, não altera status nem estoque. */
export async function buscarOrdemProducao(id: number | string): Promise<OrdemProducaoDetalhe> {
  const res = await fetch(`${API_BASE_URL}/ordens-producao/${id}`, { cache: "no-store" });
  if (!res.ok) await falharComMensagem(res, "Não foi possível carregar a ordem");
  return res.json();
}

/**
 * POST /ordens-producao/{id}/confirmar-materiais: se falta material a OP fica
 * AGUARDANDO_MATERIAIS; se tem tudo, baixa o estoque e a OP fica LIBERADA.
 */
export async function confirmarMateriais(id: number | string): Promise<OrdemProducaoDetalhe> {
  const res = await fetch(`${API_BASE_URL}/ordens-producao/${id}/confirmar-materiais`, {
    method: "POST",
  });
  if (!res.ok) await falharComMensagem(res, "Não foi possível confirmar os materiais");
  return res.json();
}
