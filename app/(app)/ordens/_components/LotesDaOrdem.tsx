"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "@/app/styles/paginas.module.css";
import { formatDate } from "@/app/lib/format";
import { buscarLotes, type Lote } from "@/app/lib/lotes";
import { QualidadeTag, ValidadeTag, formatarQuantidade } from "../../lotes/_components/StatusLote";

/** Card do detalhe da OP: lotes produzidos por esta ordem e atalho para registrar um novo. */
export function LotesDaOrdem({ ordemId }: { ordemId: number }) {
  const [lotes, setLotes] = useState<Lote[] | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    buscarLotes({ ordemId })
      .then(setLotes)
      .catch(() => setErro(true));
  }, [ordemId]);

  return (
    <div className={styles.card}>
      <div className={styles.cardTitulo}>
        <div>
          <h2>Lotes produzidos</h2>
          <p className={styles.subtitulo}>Lotes de produto acabado gerados por esta ordem</p>
        </div>
        <Link href={`/lotes?novo=1&ordem=${ordemId}`} className={styles.botaoSecundario}>
          + Registrar lote
        </Link>
      </div>

      {erro ? (
        <p className={styles.erro}>Não foi possível carregar os lotes da ordem.</p>
      ) : lotes === null ? (
        <p className={styles.dica}>Carregando...</p>
      ) : lotes.length === 0 ? (
        <p className={styles.dica}>Nenhum lote registrado para esta ordem.</p>
      ) : (
        <div className={styles.tabelaContainer}>
          <table className={styles.tabela}>
            <thead>
              <tr>
                <th>Lote</th>
                <th>Fabricação</th>
                <th>Validade</th>
                <th className={styles.numero}>Saldo</th>
                <th>Qualidade</th>
              </tr>
            </thead>
            <tbody>
              {lotes.map((l) => (
                <tr key={l.id}>
                  <td>
                    <Link href={`/rastreabilidade?codigo=${encodeURIComponent(l.codigo)}`} className={styles.link}>
                      {l.codigo}
                    </Link>
                  </td>
                  <td>{formatDate(l.dataFabricacao)}</td>
                  <td>
                    {formatDate(l.dataValidade)} <ValidadeTag lote={l} />
                  </td>
                  <td className={styles.numero}>
                    {formatarQuantidade(l.saldoAtual)} {l.unidade}
                  </td>
                  <td>
                    <QualidadeTag status={l.statusQualidade} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
