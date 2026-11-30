"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "@/app/styles/paginas.module.css";
import { mensagemDeErro } from "@/app/lib/api";
import { formatDate } from "@/app/lib/format";
import {
  buscarOrdemProducao,
  confirmarMateriais,
  listarOrdensProducao,
  type OrdemProducaoDetalhe,
} from "@/app/lib/ordens";
import { STATUS_CONFIRMAVEIS, StatusOrdemTag, rotuloPrioridade } from "../_components/StatusOrdem";

// Ordens que ainda precisam ter os materiais confirmados (emitidas ou aguardando),
// cada uma com o resultado da verificação pela BOM.
async function carregarPendentes(): Promise<OrdemProducaoDetalhe[]> {
  const ordens = await listarOrdensProducao();
  const pendentes = ordens.filter((o) => STATUS_CONFIRMAVEIS.includes(o.status));
  const detalhes = await Promise.all(pendentes.map((o) => buscarOrdemProducao(o.id)));
  // prioridade alta primeiro; depois o prazo mais próximo
  return detalhes.sort(
    (a, b) => a.prioridade - b.prioridade || (a.prazo || "9999").localeCompare(b.prazo || "9999"),
  );
}

function situacao(ordem: OrdemProducaoDetalhe) {
  if (!ordem.temBom) return <span className={styles.tag}>Sem BOM</span>;
  if (ordem.faltas.length > 0) {
    return (
      <span className={`${styles.tag} ${styles.tagVermelha}`}>
        {ordem.faltas.length === 1 ? "Falta 1 material" : `Faltam ${ordem.faltas.length} materiais`}
      </span>
    );
  }
  return <span className={`${styles.tag} ${styles.tagVerde}`}>Pronta para confirmar</span>;
}

export default function ConfirmarMateriaisPage() {
  const [ordens, setOrdens] = useState<OrdemProducaoDetalhe[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [confirmandoId, setConfirmandoId] = useState<number | null>(null);

  function recarregar() {
    return carregarPendentes()
      .then((lista) => {
        setOrdens(lista);
        setErro("");
      })
      .catch((e) => setErro(mensagemDeErro(e, "Não foi possível carregar as ordens.")))
      .finally(() => setCarregando(false));
  }

  useEffect(() => {
    recarregar();
  }, []);

  async function confirmar(ordem: OrdemProducaoDetalhe) {
    const pergunta =
      `Confirmar os materiais da OP-${ordem.id} (${ordem.codigoProduto})?\n\n` +
      "As quantidades da BOM serão baixadas do estoque e a ordem ficará liberada para produção.";
    if (!window.confirm(pergunta)) return;

    setConfirmandoId(ordem.id);
    setErro("");
    setMensagem("");
    try {
      const atualizada = await confirmarMateriais(ordem.id);
      setMensagem(
        atualizada.status === "LIBERADA"
          ? `OP-${ordem.id} liberada. Os materiais foram baixados do estoque.`
          : `OP-${ordem.id} ainda tem falta de materiais e ficou aguardando.`,
      );
      // o estoque mudou: as outras ordens podem ter mudado de situação
      await recarregar();
    } catch (e) {
      setErro(mensagemDeErro(e, "Não foi possível confirmar os materiais."));
    }
    setConfirmandoId(null);
  }

  const prontas = ordens.filter((o) => o.temBom && o.faltas.length === 0).length;

  return (
    <section className={styles.pagina}>
      <div className={styles.cabecalho}>
        <div>
          <h1 className={styles.titulo}>Confirmar materiais</h1>
          <p className={styles.subtitulo}>
            Ordens emitidas ou aguardando materiais. Confirmar baixa o estoque e libera a ordem para produção.
          </p>
        </div>
        <Link href="/ordens" className={styles.botaoSecundario}>
          Todas as ordens
        </Link>
      </div>

      {mensagem && <p className={styles.sucesso}>{mensagem}</p>}
      {erro && <p className={styles.erro}>{erro}</p>}

      {!carregando && ordens.length > 0 && (
        <p className={styles.dica}>
          {ordens.length} {ordens.length === 1 ? "ordem pendente" : "ordens pendentes"} · {prontas}{" "}
          {prontas === 1 ? "pronta" : "prontas"} para confirmar. Ordens com prioridade alta aparecem primeiro.
        </p>
      )}

      <div className={styles.tabelaContainer}>
        <table className={styles.tabela}>
          <thead>
            <tr>
              <th>Nº</th>
              <th>Produto</th>
              <th className={styles.numero}>Quantidade</th>
              <th>Prazo</th>
              <th>Prioridade</th>
              <th>Status</th>
              <th>Materiais</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {ordens.map((ordem) => {
              const pronta = ordem.temBom && ordem.faltas.length === 0;
              return (
                <tr key={ordem.id}>
                  <td>
                    <Link href={`/ordens/${ordem.id}`} className={styles.link}>
                      {ordem.numero}
                    </Link>
                  </td>
                  <td>
                    {ordem.codigoProduto} - {ordem.descricaoProduto}
                  </td>
                  <td className={styles.numero}>{ordem.quantidade}</td>
                  <td>{ordem.prazo ? formatDate(ordem.prazo.slice(0, 10)) : "—"}</td>
                  <td>{rotuloPrioridade(ordem.prioridade)}</td>
                  <td>
                    <StatusOrdemTag status={ordem.status} />
                  </td>
                  <td>{situacao(ordem)}</td>
                  <td>
                    <div className={styles.acoesLinha}>
                      <Link href={`/ordens/${ordem.id}`} className={styles.botaoPequeno}>
                        Ver materiais
                      </Link>
                      <button
                        type="button"
                        className={styles.botaoPequeno}
                        onClick={() => confirmar(ordem)}
                        // só dá para confirmar quando há estoque de tudo
                        disabled={!pronta || confirmandoId !== null}
                        title={pronta ? undefined : "Faltam materiais ou o produto não tem BOM"}
                      >
                        {confirmandoId === ordem.id ? "Confirmando..." : "Confirmar"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {carregando && <p className={styles.vazio}>Carregando...</p>}
        {!carregando && ordens.length === 0 && (
          <p className={styles.vazio}>Nenhuma ordem aguardando confirmação de materiais.</p>
        )}
      </div>
    </section>
  );
}
