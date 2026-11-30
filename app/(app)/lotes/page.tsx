"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import styles from "@/app/styles/paginas.module.css";
import { mensagemDeErro } from "@/app/lib/api";
import { formatDate } from "@/app/lib/format";
import { buscarProdutos, type Produto } from "@/app/lib/produtos";
import { listarOrdensProducao, type OrdemProducao } from "@/app/lib/ordens";
import {
  STATUS_QUALIDADE,
  atualizarLote,
  atualizarQualidadeLote,
  buscarLotes,
  cadastrarLote,
  excluirLote,
  nomesStatusQualidade,
  registrarEntradaLote,
  type Lote,
  type StatusQualidade,
} from "@/app/lib/lotes";
import { QualidadeTag, ValidadeTag, formatarQuantidade } from "./_components/StatusLote";

const hoje = () => new Date().toISOString().slice(0, 10);

/** Sugestão de código: L + data de fabricação + código do produto (ex.: L20261130-PA001). */
function sugerirCodigo(fabricacao: string, produto?: Produto) {
  const data = (fabricacao || hoje()).replaceAll("-", "");
  return produto?.codigo ? `L${data}-${produto.codigo}` : `L${data}`;
}

type Modal = { tipo: "qualidade" | "entrada"; lote: Lote } | null;

function LotesConteudo() {
  const searchParams = useSearchParams();

  const [lotes, setLotes] = useState<Lote[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [ordens, setOrdens] = useState<OrdemProducao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<StatusQualidade | "TODOS">("TODOS");

  // formulário de cadastro/edição (editando null = cadastrando um novo)
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editando, setEditando] = useState<Lote | null>(null);
  const [codigo, setCodigo] = useState("");
  const [produtoId, setProdutoId] = useState("");
  const [ordemId, setOrdemId] = useState("");
  const [fabricacao, setFabricacao] = useState(hoje());
  const [validade, setValidade] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState("");

  const [modal, setModal] = useState<Modal>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);

  function carregarLotes() {
    return buscarLotes()
      .then((lista) => {
        setLotes(lista);
        setErro("");
      })
      .catch((e) => setErro(mensagemDeErro(e, "Não foi possível carregar os lotes.")));
  }

  // Vindo da OP ("Registrar lote"): /lotes?novo=1&ordem=12 abre o form já preenchido
  const novoParam = searchParams.get("novo");
  const ordemParam = searchParams.get("ordem");

  useEffect(() => {
    Promise.all([
      carregarLotes(),
      buscarProdutos().catch(() => [] as Produto[]),
      listarOrdensProducao().catch(() => [] as OrdemProducao[]),
    ])
      .then(([, listaProdutos, listaOrdens]) => {
        setProdutos(listaProdutos);
        setOrdens(listaOrdens);
        if (novoParam === "1") {
          const ordem = listaOrdens.find((o) => String(o.id) === ordemParam);
          const produto = listaProdutos.find((p) => p.id === ordem?.produtoId);
          setProdutoId(ordem?.produtoId ? String(ordem.produtoId) : "");
          setOrdemId(ordem ? String(ordem.id) : "");
          setCodigo(sugerirCodigo(hoje(), produto));
          setMostrarForm(true);
        }
      })
      .finally(() => setCarregando(false));
  }, [novoParam, ordemParam]);

  function limparFormulario() {
    setEditando(null);
    setCodigo("");
    setProdutoId("");
    setOrdemId("");
    setFabricacao(hoje());
    setValidade("");
    setErroForm("");
  }

  function fecharFormulario() {
    limparFormulario();
    setMostrarForm(false);
  }

  function abrirEdicao(lote: Lote) {
    setEditando(lote);
    setCodigo(lote.codigo);
    setProdutoId(String(lote.produtoId));
    setOrdemId(lote.ordemOrigemId ? String(lote.ordemOrigemId) : "");
    setFabricacao(lote.dataFabricacao);
    setValidade(lote.dataValidade);
    setErroForm("");
    setMostrarForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function trocarProduto(id: string) {
    setProdutoId(id);
    // a OP de origem tem que produzir o mesmo produto
    if (ordemId && !ordens.some((o) => String(o.id) === ordemId && String(o.produtoId) === id)) {
      setOrdemId("");
    }
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!codigo.trim() || !produtoId || !fabricacao || !validade) {
      setErroForm("Preencha código, produto, fabricação e validade.");
      return;
    }
    if (validade < fabricacao) {
      setErroForm("A validade não pode ser anterior à fabricação.");
      return;
    }

    setSalvando(true);
    setErroForm("");
    const dados = {
      codigo: codigo.trim(),
      produtoId: Number(produtoId),
      ordemOrigemId: ordemId ? Number(ordemId) : null,
      dataFabricacao: fabricacao,
      dataValidade: validade,
    };

    try {
      if (editando) {
        await atualizarLote(editando.codigo, dados);
        setAviso(`Lote ${dados.codigo} atualizado.`);
      } else {
        await cadastrarLote(dados);
        setAviso(`Lote ${dados.codigo} cadastrado em quarentena. Registre a entrada de estoque e a inspeção de qualidade.`);
      }
      fecharFormulario();
      await carregarLotes();
    } catch (e) {
      setErroForm(mensagemDeErro(e, "Não foi possível salvar o lote."));
    }
    setSalvando(false);
  }

  async function excluir(lote: Lote) {
    if (!window.confirm(`Excluir o lote ${lote.codigo}?\n\nSó é possível excluir lotes sem movimentações de estoque.`)) {
      return;
    }
    setExcluindo(lote.codigo);
    setErro("");
    setAviso("");
    try {
      await excluirLote(lote.codigo);
      if (editando?.id === lote.id) fecharFormulario();
      setAviso(`Lote ${lote.codigo} excluído.`);
      await carregarLotes();
    } catch (e) {
      setErro(mensagemDeErro(e, "Não foi possível excluir o lote."));
    }
    setExcluindo(null);
  }

  /** Substitui na lista o lote que voltou dos modais. */
  function aplicarAtualizacao(atualizado: Lote, mensagem: string) {
    setLotes((lista) => lista.map((l) => (l.id === atualizado.id ? atualizado : l)));
    setModal(null);
    setErro("");
    setAviso(mensagem);
  }

  const produtoSelecionado = produtos.find((p) => String(p.id) === produtoId);
  const ordensDoProduto = ordens.filter((o) => String(o.produtoId) === produtoId);
  // depois de movimentado, o lote fica preso ao produto (o backend também bloqueia)
  const produtoTravado = !!editando && editando.saldoAtual > 0;

  const termo = busca.trim().toLowerCase();
  const lotesFiltrados = lotes.filter((l) => {
    if (filtroStatus !== "TODOS" && l.statusQualidade !== filtroStatus) return false;
    if (!termo) return true;
    return [l.codigo, l.produtoCodigo, l.produtoNome, l.ordemOrigemId ? `op-${l.ordemOrigemId}` : ""].some((t) =>
      (t ?? "").toLowerCase().includes(termo),
    );
  });

  const contagem = (s: StatusQualidade) => lotes.filter((l) => l.statusQualidade === s).length;

  return (
    <section className={styles.pagina}>
      <div className={styles.cabecalho}>
        <div>
          <h1 className={styles.titulo}>Lotes</h1>
          <p className={styles.subtitulo}>
            Cadastro, entrada de estoque, inspeção de qualidade (RN06) e rastreabilidade (RN07)
          </p>
        </div>
        {!mostrarForm && (
          <button
            className={styles.botao}
            onClick={() => {
              limparFormulario();
              setMostrarForm(true);
            }}
          >
            + Novo lote
          </button>
        )}
      </div>

      {mostrarForm && (
        <form className={styles.card} onSubmit={salvar}>
          <h2 className={styles.modalTitulo}>{editando ? `Editar lote ${editando.codigo}` : "Novo lote"}</h2>

          {erroForm && <p className={styles.erro} style={{ marginBottom: 12 }}>{erroForm}</p>}

          <div className={styles.formulario}>
            <label className={styles.campo}>
              Produto *
              <select
                className={styles.select}
                value={produtoId}
                onChange={(e) => trocarProduto(e.target.value)}
                disabled={produtoTravado}
              >
                <option value="">Selecione...</option>
                {produtos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.codigo} - {p.nome}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.campo}>
              Código do lote *
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  className={styles.input}
                  value={codigo}
                  maxLength={100}
                  onChange={(e) => setCodigo(e.target.value)}
                />
                <button
                  type="button"
                  className={styles.botaoPequeno}
                  onClick={() => setCodigo(sugerirCodigo(fabricacao, produtoSelecionado))}
                  title="Gera um código a partir da data de fabricação e do produto"
                >
                  Gerar
                </button>
              </div>
            </label>

            <label className={`${styles.campo} ${styles.campoInteiro}`}>
              Ordem de produção de origem
              <select
                className={styles.select}
                value={ordemId}
                onChange={(e) => setOrdemId(e.target.value)}
                disabled={!produtoId}
              >
                <option value="">
                  {produtoId ? "Nenhuma (compra ou entrada avulsa)" : "Escolha o produto primeiro"}
                </option>
                {ordensDoProduto.map((o) => (
                  <option key={o.id} value={o.id}>
                    OP-{o.id} · {o.quantidade} un · {o.status}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.campo}>
              Data de fabricação *
              <input
                className={styles.input}
                type="date"
                value={fabricacao}
                onChange={(e) => setFabricacao(e.target.value)}
              />
            </label>

            <label className={styles.campo}>
              Data de validade *
              <input
                className={styles.input}
                type="date"
                min={fabricacao}
                value={validade}
                onChange={(e) => setValidade(e.target.value)}
              />
            </label>
          </div>

          <p className={styles.dica} style={{ marginTop: 12 }}>
            {editando
              ? produtoTravado
                ? "O produto não pode ser trocado: o lote já tem estoque."
                : "Qualidade e estoque são alterados pelas ações da tabela."
              : "O lote começa em quarentena e só pode ser expedido depois de aprovado pela qualidade."}
          </p>

          <div className={styles.rodapeForm}>
            <button type="button" className={styles.botaoSecundario} onClick={fecharFormulario}>
              Cancelar
            </button>
            <button type="submit" className={styles.botao} disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      )}

      <div className={styles.filtros}>
        <input
          className={`${styles.input} ${styles.campoBusca}`}
          type="search"
          placeholder="Buscar por lote, produto ou OP..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <select
          className={styles.select}
          style={{ width: "auto" }}
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value as StatusQualidade | "TODOS")}
        >
          <option value="TODOS">Todas as qualidades ({lotes.length})</option>
          {STATUS_QUALIDADE.map((s) => (
            <option key={s} value={s}>
              {nomesStatusQualidade[s]} ({contagem(s)})
            </option>
          ))}
        </select>
      </div>

      {erro && <p className={styles.erro}>{erro}</p>}
      {aviso && <p className={styles.sucesso}>{aviso}</p>}

      <div className={styles.tabelaContainer}>
        <table className={styles.tabela}>
          <thead>
            <tr>
              <th>Lote</th>
              <th>Produto</th>
              <th>Origem</th>
              <th>Fabricação</th>
              <th>Validade</th>
              <th className={styles.numero}>Saldo</th>
              <th>Qualidade</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {carregando ? (
              <tr>
                <td colSpan={8} className={styles.vazio}>
                  Carregando...
                </td>
              </tr>
            ) : lotesFiltrados.length === 0 ? (
              <tr>
                <td colSpan={8} className={styles.vazio}>
                  {lotes.length === 0 ? "Nenhum lote cadastrado." : "Nenhum lote encontrado com esses filtros."}
                </td>
              </tr>
            ) : (
              lotesFiltrados.map((l) => (
                <tr key={l.id}>
                  <td>
                    <Link href={`/rastreabilidade?codigo=${encodeURIComponent(l.codigo)}`} className={styles.link}>
                      {l.codigo}
                    </Link>
                  </td>
                  <td>
                    {l.produtoCodigo} - {l.produtoNome}
                    {l.anvisaVencida && (
                      <>
                        {" "}
                        <span
                          className={`${styles.tag} ${styles.tagVermelha}`}
                          title="Registro ANVISA do produto vencido"
                        >
                          ANVISA
                        </span>
                      </>
                    )}
                  </td>
                  <td>
                    {l.ordemOrigemId ? (
                      <Link href={`/ordens/${l.ordemOrigemId}`} className={styles.link}>
                        OP-{l.ordemOrigemId}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{formatDate(l.dataFabricacao)}</td>
                  <td>
                    {formatDate(l.dataValidade)} <ValidadeTag lote={l} />
                  </td>
                  <td className={styles.numero}>
                    {formatarQuantidade(l.saldoAtual)} {l.unidade}
                  </td>
                  <td title={l.observacaoQualidade ?? undefined}>
                    <QualidadeTag status={l.statusQualidade} />
                  </td>
                  <td>
                    <div className={styles.acoesLinha}>
                      <button className={styles.botaoPequeno} onClick={() => setModal({ tipo: "qualidade", lote: l })}>
                        Qualidade
                      </button>
                      <button
                        className={styles.botaoPequeno}
                        onClick={() => setModal({ tipo: "entrada", lote: l })}
                        disabled={l.statusQualidade === "REPROVADO"}
                        title={l.statusQualidade === "REPROVADO" ? "Lote reprovado não recebe entradas" : undefined}
                      >
                        Entrada
                      </button>
                      <button className={styles.botaoPequeno} onClick={() => abrirEdicao(l)}>
                        Editar
                      </button>
                      <button
                        className={`${styles.botaoPequeno} ${styles.botaoPerigo}`}
                        onClick={() => excluir(l)}
                        disabled={excluindo === l.codigo}
                      >
                        {excluindo === l.codigo ? "Excluindo..." : "Excluir"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modal?.tipo === "qualidade" && (
        <ModalQualidade
          lote={modal.lote}
          onFechar={() => setModal(null)}
          onSalvo={(l) =>
            aplicarAtualizacao(l, `Qualidade do lote ${l.codigo}: ${nomesStatusQualidade[l.statusQualidade]}.`)
          }
        />
      )}
      {modal?.tipo === "entrada" && (
        <ModalEntrada
          lote={modal.lote}
          onFechar={() => setModal(null)}
          onSalvo={(l) =>
            aplicarAtualizacao(
              l,
              `Entrada registrada. Saldo do lote ${l.codigo}: ${formatarQuantidade(l.saldoAtual)} ${l.unidade ?? ""}.`,
            )
          }
        />
      )}
    </section>
  );
}

type PropsModal = {
  lote: Lote;
  onFechar: () => void;
  onSalvo: (l: Lote) => void;
};

function ModalQualidade({ lote, onFechar, onSalvo }: PropsModal) {
  const [status, setStatus] = useState<StatusQualidade>(lote.statusQualidade);
  const [observacao, setObservacao] = useState(lote.observacaoQualidade ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (status === "REPROVADO" && !observacao.trim()) {
      setErro("Informe o motivo da reprovação.");
      return;
    }
    setSalvando(true);
    setErro("");
    try {
      onSalvo(await atualizarQualidadeLote(lote.codigo, status, observacao));
    } catch (e) {
      setErro(mensagemDeErro(e, "Não foi possível atualizar a qualidade."));
      setSalvando(false);
    }
  }

  return (
    <div className={styles.fundoModal} onClick={onFechar}>
      <form className={styles.modal} onSubmit={salvar} onClick={(e) => e.stopPropagation()}>
        <h2 className={styles.modalTitulo}>Inspeção de qualidade · {lote.codigo}</h2>
        <p className={styles.dica} style={{ marginBottom: 12 }}>
          {lote.produtoCodigo} - {lote.produtoNome} · validade {formatDate(lote.dataValidade)}
        </p>

        {erro && <p className={styles.erro} style={{ marginBottom: 12 }}>{erro}</p>}
        {lote.vencido && (
          <p className={styles.erro} style={{ marginBottom: 12 }}>
            Lote vencido: não pode ser aprovado.
          </p>
        )}

        <div className={styles.formulario}>
          <label className={`${styles.campo} ${styles.campoInteiro}`}>
            Resultado
            <select
              className={styles.select}
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusQualidade)}
            >
              {STATUS_QUALIDADE.map((s) => (
                <option key={s} value={s} disabled={s === "APROVADO" && lote.vencido}>
                  {nomesStatusQualidade[s]}
                </option>
              ))}
            </select>
          </label>
          <label className={`${styles.campo} ${styles.campoInteiro}`}>
            Observação {status === "REPROVADO" && "*"}
            <textarea
              className={styles.input}
              rows={3}
              maxLength={255}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Laudo, motivo da reprovação..."
            />
          </label>
        </div>

        <div className={styles.rodapeForm}>
          <button type="button" className={styles.botaoSecundario} onClick={onFechar}>
            Cancelar
          </button>
          <button type="submit" className={styles.botao} disabled={salvando}>
            {salvando ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}

function ModalEntrada({ lote, onFechar, onSalvo }: PropsModal) {
  const [quantidade, setQuantidade] = useState("");
  const [origem, setOrigem] = useState(lote.ordemOrigemId ? `OP-${lote.ordemOrigemId}` : "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const valor = Number(quantidade.replace(",", "."));
    if (!(valor > 0)) {
      setErro("Informe uma quantidade maior que zero.");
      return;
    }
    setSalvando(true);
    setErro("");
    try {
      onSalvo(await registrarEntradaLote(lote.codigo, { quantidade: valor, origemDestino: origem }));
    } catch (e) {
      setErro(mensagemDeErro(e, "Não foi possível registrar a entrada."));
      setSalvando(false);
    }
  }

  return (
    <div className={styles.fundoModal} onClick={onFechar}>
      <form className={styles.modal} onSubmit={salvar} onClick={(e) => e.stopPropagation()}>
        <h2 className={styles.modalTitulo}>Entrada de estoque · {lote.codigo}</h2>
        <p className={styles.dica} style={{ marginBottom: 12 }}>
          {lote.produtoCodigo} - {lote.produtoNome} · saldo atual {formatarQuantidade(lote.saldoAtual)} {lote.unidade}
        </p>

        {erro && <p className={styles.erro} style={{ marginBottom: 12 }}>{erro}</p>}

        <div className={styles.formulario}>
          <label className={styles.campo}>
            Quantidade ({lote.unidade ?? "un"}) *
            <input
              className={styles.input}
              inputMode="decimal"
              autoFocus
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
            />
          </label>
          <label className={styles.campo}>
            Origem
            <input
              className={styles.input}
              value={origem}
              maxLength={150}
              placeholder="OP, nota fiscal, fornecedor..."
              onChange={(e) => setOrigem(e.target.value)}
            />
          </label>
        </div>

        <div className={styles.rodapeForm}>
          <button type="button" className={styles.botaoSecundario} onClick={onFechar}>
            Cancelar
          </button>
          <button type="submit" className={styles.botao} disabled={salvando}>
            {salvando ? "Registrando..." : "Registrar entrada"}
          </button>
        </div>
      </form>
    </div>
  );
}

// useSearchParams lê a URL, que só existe em tempo de execução: precisa de Suspense.
export default function LotesPage() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Carregando...</p>}>
      <LotesConteudo />
    </Suspense>
  );
}
