"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "@/app/styles/paginas.module.css";
import { mensagemDeErro } from "@/app/lib/api";
import { formatDate } from "@/app/lib/format";
import { buscarRastreabilidade, type RastreabilidadeLote } from "@/app/lib/lotes";
import { QualidadeTag, ValidadeTag, formatarQuantidade } from "../lotes/_components/StatusLote";

function formatarDataHora(valor: string) {
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return valor;
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function RastreabilidadeConteudo() {
  const router = useRouter();
  // o código fica na URL (/rastreabilidade?codigo=L123) para dar para compartilhar o link
  const codigoUrl = useSearchParams().get("codigo") ?? "";

  const [codigo, setCodigo] = useState(codigoUrl);
  const [rastreio, setRastreio] = useState<RastreabilidadeLote | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!codigoUrl) return;
    let ativo = true;
    buscarRastreabilidade(codigoUrl)
      .then((dados) => {
        if (!ativo) return;
        setRastreio(dados);
        setErro("");
      })
      .catch((e) => {
        if (!ativo) return;
        setRastreio(null);
        setErro(mensagemDeErro(e, "Lote não encontrado."));
      })
      .finally(() => ativo && setBuscando(false));
    return () => {
      ativo = false;
    };
  }, [codigoUrl]);

  function consultar(e: React.FormEvent) {
    e.preventDefault();
    const limpo = codigo.trim();
    if (!limpo || limpo === codigoUrl) return;
    setBuscando(true);
    router.push(`/rastreabilidade?codigo=${encodeURIComponent(limpo)}`);
  }

  const lote = rastreio?.lote;
  const entradas = rastreio?.movimentacoes.filter((m) => m.tipo === "ENTRADA") ?? [];
  const saidas = rastreio?.movimentacoes.filter((m) => m.tipo === "SAIDA") ?? [];
  const soma = (lista: typeof entradas) => lista.reduce((t, m) => t + Number(m.quantidade), 0);

  return (
    <section className={styles.pagina}>
      <div className={styles.cabecalho}>
        <div>
          <h1 className={styles.titulo}>Rastreabilidade do lote</h1>
          <p className={styles.subtitulo}>
            Origem, qualidade, validade, movimentações e destinos expedidos (RN07)
          </p>
        </div>
        <Link href="/lotes" className={styles.botaoSecundario}>
          Ver todos os lotes
        </Link>
      </div>

      <form className={styles.filtros} onSubmit={consultar}>
        <input
          className={`${styles.input} ${styles.campoBusca}`}
          placeholder="Código do lote"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
        />
        <button type="submit" className={styles.botao} disabled={buscando}>
          {buscando ? "Consultando..." : "Consultar lote"}
        </button>
      </form>

      {erro && <p className={styles.erro}>{erro}</p>}

      {!codigoUrl && !rastreio && (
        <p className={styles.vazio}>Digite um código de lote para consultar a rastreabilidade.</p>
      )}

      {rastreio && lote && (
        <>
          <div className={styles.card}>
            <div className={styles.cardTitulo}>
              <h2>
                {lote.codigo} <QualidadeTag status={lote.statusQualidade} /> <ValidadeTag lote={lote} />
              </h2>
            </div>
            <dl className={styles.resumo}>
              <div>
                <dt>Produto</dt>
                <dd>
                  <Link href={`/produtos/${lote.produtoId}`} className={styles.link}>
                    {lote.produtoCodigo}
                  </Link>{" "}
                  - {lote.produtoNome}
                </dd>
              </div>
              <div>
                <dt>Ordem de origem</dt>
                <dd>
                  {lote.ordemOrigemId ? (
                    <Link href={`/ordens/${lote.ordemOrigemId}`} className={styles.link}>
                      OP-{lote.ordemOrigemId}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt>Fabricação</dt>
                <dd>{formatDate(lote.dataFabricacao)}</dd>
              </div>
              <div>
                <dt>Validade</dt>
                <dd>{formatDate(lote.dataValidade)}</dd>
              </div>
              <div>
                <dt>Registro ANVISA</dt>
                <dd>
                  {lote.registroAnvisa || "—"}
                  {lote.anvisaVencida && (
                    <>
                      {" "}
                      <span className={`${styles.tag} ${styles.tagVermelha}`}>Vencido</span>
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt>Entradas</dt>
                <dd>
                  {formatarQuantidade(soma(entradas))} {lote.unidade}
                </dd>
              </div>
              <div>
                <dt>Saídas</dt>
                <dd>
                  {formatarQuantidade(soma(saidas))} {lote.unidade}
                </dd>
              </div>
              <div>
                <dt>Saldo atual</dt>
                <dd>
                  {formatarQuantidade(rastreio.saldoAtual)} {lote.unidade}
                </dd>
              </div>
            </dl>
            {lote.observacaoQualidade && (
              <p className={styles.dica} style={{ marginTop: 12 }}>
                Observação da qualidade: {lote.observacaoQualidade}
              </p>
            )}
          </div>

          <div className={styles.card}>
            <div className={styles.cardTitulo}>
              <h2>Destinos expedidos</h2>
            </div>
            {rastreio.destinos.length === 0 ? (
              <p className={styles.dica}>Este lote ainda não foi expedido.</p>
            ) : (
              <div className={styles.acoes}>
                {rastreio.destinos.map((d) => (
                  <span key={d} className={`${styles.tag} ${styles.tagAzul}`}>
                    {d}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className={styles.tabelaContainer}>
            <table className={styles.tabela}>
              <thead>
                <tr>
                  <th>Data e hora</th>
                  <th>Tipo</th>
                  <th className={styles.numero}>Quantidade</th>
                  <th>Origem / destino</th>
                  <th>Usuário</th>
                </tr>
              </thead>
              <tbody>
                {rastreio.movimentacoes.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={styles.vazio}>
                      Nenhuma movimentação de estoque neste lote.
                    </td>
                  </tr>
                ) : (
                  rastreio.movimentacoes.map((m) => (
                    <tr key={m.id}>
                      <td>{formatarDataHora(m.dataHora)}</td>
                      <td>
                        <span className={`${styles.tag} ${m.tipo === "ENTRADA" ? styles.tagVerde : styles.tagAzul}`}>
                          {m.tipo === "ENTRADA" ? "Entrada" : m.expedicaoId ? "Expedição" : "Saída"}
                        </span>
                      </td>
                      <td className={styles.numero}>
                        {m.tipo === "SAIDA" ? "−" : "+"}
                        {formatarQuantidade(m.quantidade)} {lote.unidade}
                      </td>
                      <td>{m.origemDestino || "—"}</td>
                      <td>{m.usuario}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

// useSearchParams lê a URL, que só existe em tempo de execução: precisa de Suspense.
export default function RastreabilidadeLotePage() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Carregando...</p>}>
      <RastreabilidadeConteudo />
    </Suspense>
  );
}
