// Estrutura do produto: BOM (lista de materiais) e roteiro de fabricação.
// Os dois são versionados no backend: salvar cria uma versão nova e desativa a anterior.
//   GET/PUT /produtos/{id}/bom
//   GET/PUT /produtos/{id}/roteiro
//   GET/POST /maquinas, DELETE /maquinas/{id}

import { falharComMensagem } from "./api";

export type ItemBom = {
  id: number;
  materialId: number;
  codigoMaterial: string;
  nomeMaterial: string;
  unidade: string;
  quantidadePorUnidade: number;
  estoqueAtual: number;
};

export type Bom = {
  produtoId: number;
  versao: number | null; // null = produto ainda sem BOM
  itens: ItemBom[];
};

export type NovaBom = {
  itens: { materialId: number; quantidadePorUnidade: number }[];
};

export type Operacao = {
  id: number;
  sequencia: number;
  descricao: string;
  maquinaId: number | null;
  maquinaNome: string | null;
  tempoPadraoMinutos: number;
};

export type Roteiro = {
  id: number | null;
  produtoId: number;
  versao: number | null; // null = produto ainda sem roteiro
  operacoes: Operacao[];
};

export type NovoRoteiro = {
  operacoes: { descricao: string; maquinaId: number | null; tempoPadraoMinutos: number }[];
};

export type Maquina = {
  id: number;
  nome: string;
  /** true quando a máquina aparece em alguma operação de um roteiro ativo. */
  emUso: boolean;
};

export async function buscarBom(produtoId: number | string): Promise<Bom> {
  const resposta = await fetch(`/backend/produtos/${produtoId}/bom`);
  if (!resposta.ok) {
    await falharComMensagem(resposta, "Não foi possível carregar a BOM");
  }
  return resposta.json();
}

export async function salvarBom(produtoId: number | string, bom: NovaBom): Promise<Bom> {
  const resposta = await fetch(`/backend/produtos/${produtoId}/bom`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bom),
  });
  if (!resposta.ok) {
    await falharComMensagem(resposta, "Erro ao salvar a BOM");
  }
  return resposta.json();
}

export async function buscarRoteiro(produtoId: number | string): Promise<Roteiro> {
  const resposta = await fetch(`/backend/produtos/${produtoId}/roteiro`);
  if (!resposta.ok) {
    await falharComMensagem(resposta, "Não foi possível carregar o roteiro");
  }
  return resposta.json();
}

export async function salvarRoteiro(produtoId: number | string, roteiro: NovoRoteiro): Promise<Roteiro> {
  const resposta = await fetch(`/backend/produtos/${produtoId}/roteiro`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(roteiro),
  });
  if (!resposta.ok) {
    await falharComMensagem(resposta, "Erro ao salvar o roteiro");
  }
  return resposta.json();
}

export async function buscarMaquinas(): Promise<Maquina[]> {
  const resposta = await fetch("/backend/maquinas");
  if (!resposta.ok) {
    await falharComMensagem(resposta, "Não foi possível carregar as máquinas");
  }
  return resposta.json();
}

export async function cadastrarMaquina(nome: string): Promise<Maquina> {
  const resposta = await fetch("/backend/maquinas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nome }),
  });
  if (!resposta.ok) {
    await falharComMensagem(resposta, "Erro ao cadastrar a máquina");
  }
  return resposta.json();
}

/** DELETE /maquinas/{id}: o backend recusa (409) máquina usada em roteiro. */
export async function excluirMaquina(id: number): Promise<void> {
  const resposta = await fetch(`/backend/maquinas/${id}`, { method: "DELETE" });
  if (!resposta.ok) {
    await falharComMensagem(resposta, "Erro ao excluir a máquina");
  }
}
