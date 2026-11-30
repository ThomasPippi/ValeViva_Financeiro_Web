"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import styles from "@/app/styles/paginas.module.css";
import { mensagemDeErro } from "@/app/lib/api";
import { formatDate } from "@/app/lib/format";
import { buscarOrdemProducao, confirmarMateriais, type OrdemProducaoDetalhe } from "@/app/lib/ordens";
import {
  STATUS_CONFIRMAVEIS,
  StatusOrdemTag,
  formatarQuantidade,
  rotuloPrioridade,
} from "../_components/StatusOrdem";
import { LotesDaOrdem } from "../_components/LotesDaOrdem";

function DetalheOrdemConteudo() {
  const params = useParams();
  const id = params.id as string;

  const [ordem, setOrdem] = useState<OrdemProducaoDetalhe | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [confirmando, setConfirmando] = useState(false);
  const [resultado, setResultado] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(null);

  useEffect(() => {
    buscarOrdemProducao(id)
      .then((dados) => setOrdem(dados))
      .catch((e) => setErro(mensagemDeErro(e, "Não foi possível carregar a ordem.")))
      .finally(() => setCarregando(false));
  }, [id]);

  async function confirmar() {
    if (!ordem) return;
    const temTudo = ordem.faltas.length === 0;
    const pergunta = temTudo
      ? `Confirmar os materiais da OP-${ordem.id}?\n\nAs quantidades da BOM serão baixadas do estoque e a ordem ficará liberada para produção.`
      : `Ainda faltam materiais para a OP-${ordem.id}.\n\nConfirmar mesmo assim? Nada é baixado do estoque e a ordem fica aguardando materiais.`;
    if (!window.confirm(pergunta)) return;

    setConfirmando(true);
    setResultado(null);
    try {
      const atualizada = await confirmarMateriais(ordem.id);
      setOrdem(atualizada);
      setResultado(
        atualizada.status === "LIBERADA"
          ? { tipo: "sucesso", texto: "Materiais confirmados e baixados do estoque. A ordem está liberada." }
          : { tipo: "erro", texto: "Ainda faltam materiais. A ordem ficou aguardando materiais." },
      );
    } catch (e) {
      setResultado({ tipo: "erro", texto: mensagemDeErro(e, "Não foi possível confirmar os materiais.") });
    }
    setConfirmando(false);
  }

  const podeConfirmar = !!ordem && STATUS_CONFIRMAVEIS.includes(ordem.status) && ordem.temBom;

  return (
    <section className={styles.pagina}>
      <Link href="/ordens" className={styles.voltar}>
        ← Ordens de produção
      </Link>

      {carregando && <p className={styles.vazio}>Carregando...</p>}
      {erro && <p className={styles.erro}>{erro}</p>}

      {ordem && (
        <>
          <div className={styles.cabecalho}>
            <div>
              <h1 className={styles.titulo}>
                {ordem.numero} <StatusOrdemTag status={ordem.status} />
              </h1>
              <p className={styles.subtitulo}>
                {ordem.codigoProduto} - {ordem.descricaoProduto}
              </p>
            </div>
            {podeConfirmar && (
              <button type="button" className={styles.botao} onClick={confirmar} disabled={confirmando}>
                {confirmando ? "Confirmando..." : "Confirmar materiais"}
              </button>
            )}
          </div>

          {resultado && <p className={resultado.tipo === "sucesso" ? styles.sucesso : styles.erro}>{resultado.texto}</p>}

          <dl className={`${styles.card} ${styles.resumo}`}>
            <div>
              <dt>Produto</dt>
              <dd>
                <Link href={`/produtos/${ordem.produtoId}`} className={styles.link}>
                  {ordem.codigoProduto}
                </Link>
              </dd>
            </div>
            <div>
              <dt>Quantidade</dt>
              <dd>{ordem.quantidade}</dd>
            </div>
            <div>
              <dt>Prazo</dt>
              <dd>{ordem.prazo ? formatDate(ordem.prazo.slice(0, 10)) : "—"}</dd>
            </div>
            <div>
              <dt>Prioridade</dt>
              <dd>{rotuloPrioridade(ordem.prioridade)}</dd>
            </div>
            <div>
              <dt>Emitida em</dt>
              <dd>{ordem.emitidaEm ? formatDate(ordem.emitidaEm.slice(0, 10)) : "—"}</dd>
            </div>
          </dl>

          <div className={styles.card}>
            <div className={styles.cardTitulo}>
              <div>
                <h2>Verificação de materiais</h2>
                <p className={styles.subtitulo}>Necessidade calculada pela BOM do produto × quantidade da ordem</p>
              </div>
            </div>

            {!ordem.temBom ? (
              <p className={styles.erro}>
                O produto não tem BOM cadastrada, então não dá para verificar nem confirmar os materiais.{" "}
                <Link href={`/produtos/${ordem.produtoId}?aba=bom`} className={styles.link}>
                  Cadastrar BOM
                </Link>
              </p>
            ) : (
              <>
                {/* depois de confirmada, o estoque já foi baixado: os números abaixo são do estoque atual */}
                {STATUS_CONFIRMAVEIS.includes(ordem.status) ? (
                  ordem.faltas.length > 0 ? (
                    <p className={styles.erro} style={{ marginBottom: 12 }}>
                      {ordem.faltas.length === 1
                        ? "1 material não tem estoque suficiente."
                        : `${ordem.faltas.length} materiais não têm estoque suficiente.`}
                    </p>
                  ) : (
                    <p className={styles.sucesso} style={{ marginBottom: 12 }}>
                      Há estoque de todos os materiais. A ordem pode ser confirmada.
                    </p>
                  )
                ) : (
                  <p className={styles.dica} style={{ marginBottom: 12 }}>
                    Os materiais desta ordem já foram confirmados e baixados do estoque. A coluna &quot;Em
                    estoque&quot; mostra o saldo atual.
                  </p>
                )}

                <div className={styles.tabelaContainer}>
                  <table className={styles.tabela}>
                    <thead>
                      <tr>
                        <th>Material</th>
                        <th className={styles.numero}>Necessário</th>
                        <th className={styles.numero}>Em estoque</th>
                        <th className={styles.numero}>Falta</th>
                        {STATUS_CONFIRMAVEIS.includes(ordem.status) && <th>Situação</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {ordem.necessidades.map((item) => (
                        <tr key={item.materialId}>
                          <td>
                            <Link href={`/produtos/${item.materialId}`} className={styles.link}>
                              {item.codigoMaterial}
                            </Link>{" "}
                            - {item.descricaoMaterial}
                          </td>
                          <td className={styles.numero}>
                            {formatarQuantidade(item.necessario)} {item.unidade}
                          </td>
                          <td className={styles.numero}>
                            {formatarQuantidade(item.disponivel)} {item.unidade}
                          </td>
                          <td className={`${styles.numero} ${item.falta > 0 ? styles.textoFalta : ""}`}>
                            {item.falta > 0 ? `${formatarQuantidade(item.falta)} ${item.unidade}` : "—"}
                          </td>
                          {STATUS_CONFIRMAVEIS.includes(ordem.status) && (
                            <td>
                              {item.falta > 0 ? (
                                <span className={`${styles.tag} ${styles.tagVermelha}`}>Falta</span>
                              ) : (
                                <span className={`${styles.tag} ${styles.tagVerde}`}>OK</span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {ordem.faltas.length > 0 && STATUS_CONFIRMAVEIS.includes(ordem.status) && (
                  <div className={styles.rodapeForm}>
                    <Link href="/pedidos-compra/novo" className={styles.botaoSecundario}>
                      Novo pedido de compra
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>

          <LotesDaOrdem ordemId={ordem.id} />
        </>
      )}
    </section>
  );
}

// useParams lê o [id] da URL, que só existe em tempo de execução: precisa de Suspense.
export default function DetalheOrdemPage() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Carregando...</p>}>
      <DetalheOrdemConteudo />
    </Suspense>
  );
}
