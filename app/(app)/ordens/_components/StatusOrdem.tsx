import styles from "@/app/styles/paginas.module.css";

// Rótulos e cores dos status da OP, compartilhados pelas telas de /ordens.

export const STATUS_ORDEM = [
  { valor: "EMITIDA", rotulo: "Emitida", classe: "" },
  { valor: "AGUARDANDO_MATERIAIS", rotulo: "Aguardando materiais", classe: styles.tagAmarela },
  { valor: "LIBERADA", rotulo: "Liberada", classe: styles.tagVerde },
  { valor: "EM_PRODUCAO", rotulo: "Em produção", classe: styles.tagAzul },
  { valor: "CONCLUIDA", rotulo: "Concluída", classe: styles.tagVerde },
  { valor: "CANCELADA", rotulo: "Cancelada", classe: "" },
] as const;

/** Status em que a OP ainda pode ter os materiais confirmados. */
export const STATUS_CONFIRMAVEIS = ["EMITIDA", "AGUARDANDO_MATERIAIS"];

export function rotuloStatus(status: string) {
  return STATUS_ORDEM.find((s) => s.valor === status)?.rotulo ?? status;
}

export function StatusOrdemTag({ status }: { status: string }) {
  const info = STATUS_ORDEM.find((s) => s.valor === status);
  return <span className={`${styles.tag} ${info?.classe ?? ""}`}>{info?.rotulo ?? status}</span>;
}

// Prioridade numérica do backend: 1 = alta
export const PRIORIDADES = [
  { valor: 1, rotulo: "Alta" },
  { valor: 2, rotulo: "Média" },
  { valor: 3, rotulo: "Baixa" },
];

export function rotuloPrioridade(prioridade: number | null | undefined) {
  return PRIORIDADES.find((p) => p.valor === prioridade)?.rotulo ?? String(prioridade ?? "—");
}

/** Número com até 4 casas, no formato brasileiro (quantidades da BOM). */
export function formatarQuantidade(valor: number) {
  return valor.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
}
