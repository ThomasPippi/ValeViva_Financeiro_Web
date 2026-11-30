import styles from "@/app/styles/paginas.module.css";
import { nomesStatusQualidade, type Lote, type StatusQualidade } from "@/app/lib/lotes";

// Tags de qualidade e validade, compartilhadas por /lotes e /rastreabilidade.

const classesQualidade: Record<StatusQualidade, string> = {
  QUARENTENA: styles.tagAmarela,
  APROVADO: styles.tagVerde,
  REPROVADO: styles.tagVermelha,
};

export function QualidadeTag({ status }: { status: StatusQualidade }) {
  return (
    <span className={`${styles.tag} ${classesQualidade[status] ?? ""}`}>
      {nomesStatusQualidade[status] ?? status}
    </span>
  );
}

/** Dias até a validade (negativo = vencido). */
export function diasParaVencer(dataValidade: string) {
  const hoje = new Date();
  const inicioHoje = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const validade = Date.parse(`${dataValidade}T00:00:00Z`);
  return Math.round((validade - inicioHoje) / 86_400_000);
}

/** Aviso de validade: vencido, vence em até 30 dias, ou nada. */
export function ValidadeTag({ lote }: { lote: Pick<Lote, "vencido" | "dataValidade"> }) {
  if (lote.vencido) return <span className={`${styles.tag} ${styles.tagVermelha}`}>Vencido</span>;
  const dias = diasParaVencer(lote.dataValidade);
  if (dias <= 30) {
    return (
      <span className={`${styles.tag} ${styles.tagAmarela}`}>
        {dias === 0 ? "Vence hoje" : `Vence em ${dias}d`}
      </span>
    );
  }
  return null;
}

/** Quantidade com até 4 casas no formato brasileiro. */
export function formatarQuantidade(valor: number | null | undefined) {
  return Number(valor ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
}
