"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "@/app/styles/paginas.module.css";
import { mensagemDeErro } from "@/app/lib/api";
import { buscarBom, type Bom } from "@/app/lib/estrutura";
import { emitirOrdemProducao } from "@/app/lib/ordens";
import { buscarProdutos, type Produto } from "@/app/lib/produtos";
import { PRIORIDADES, formatarQuantidade } from "../_components/StatusOrdem";

function NovaOrdemConteudo() {
  const router = useRouter();
  // vem preenchido quando a tela é aberta pelo detalhe do produto
  const produtoInicial = useSearchParams().get("produto") ?? "";

  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [produtoId, setProdutoId] = useState(produtoInicial);
  const [quantidade, setQuantidade] = useState("1");
  const [prazo, setPrazo] = useState("");
  const [prioridade, setPrioridade] = useState("2");

  // BOM do produto escolhido, para a prévia de materiais
  const [bom, setBom] = useState<Bom | null>(null);
  const [carregandoBom, setCarregandoBom] = useState(produtoInicial !== "");

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    buscarProdutos()
      // só o que é fabricado: produto final e componente
      .then((lista) => setProdutos(lista.filter((p) => p.is_ativo && p.tipo !== "MATERIA_PRIMA")))
      .catch(() => setErro("Erro ao carregar os produtos."));
  }, []);

  useEffect(() => {
    if (!produtoId) return;
    let ativo = true;
    buscarBom(produtoId)
      .then((dados) => {
        if (ativo) setBom(dados);
      })
      .catch(() => {
        if (ativo) setBom(null);
      })
      .finally(() => {
        if (ativo) setCarregandoBom(false);
      });
    return () => {
      ativo = false;
    };
  }, [produtoId]);

  function escolherProduto(id: string) {
    setProdutoId(id);
    setBom(null);
    setCarregandoBom(id !== "");
  }

  const qtd = Number(quantidade) || 0;
  const previa = (bom?.itens ?? []).map((item) => {
    const necessario = item.quantidadePorUnidade * qtd;
    return { ...item, necessario, falta: Math.max(0, necessario - item.estoqueAtual) };
  });
  const qtdFaltando = previa.filter((p) => p.falta > 0).length;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();

    if (produtoId === "") {
      setErro("Escolha o produto.");
      return;
    }
    if (!Number.isInteger(qtd) || qtd < 1) {
      setErro("A quantidade deve ser um número inteiro maior que zero.");
      return;
    }

    setSalvando(true);
    setErro("");
    try {
      const ordem = await emitirOrdemProducao({
        produtoId: Number(produtoId),
        quantidade: qtd,
        prazo,
        prioridade: Number(prioridade),
      });
      // abre o detalhe, que já mostra a verificação de materiais
      router.push(`/ordens/${ordem.id}`);
    } catch (e) {
      setErro(mensagemDeErro(e, "Não foi possível emitir a ordem."));
      setSalvando(false);
    }
  }

  return (
    <section className={styles.pagina}>
      <div className={styles.cabecalho}>
        <div>
          <h1 className={styles.titulo}>Emitir ordem de produção</h1>
          <p className={styles.subtitulo}>Escolha o produto, a quantidade e o prazo</p>
        </div>
        <Link href="/ordens" className={styles.botaoSecundario}>
          Voltar
        </Link>
      </div>

      {erro && <p className={styles.erro}>{erro}</p>}

      <form className={styles.card} onSubmit={salvar}>
        <div className={styles.formulario}>
          <label className={`${styles.campo} ${styles.campoInteiro}`}>
            Produto *
            <select className={styles.select} value={produtoId} onChange={(e) => escolherProduto(e.target.value)}>
              <option value="">Selecione...</option>
              {produtos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} - {p.nome}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.campo}>
            Quantidade *
            <input
              className={styles.input}
              type="number"
              min="1"
              step="1"
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
            />
          </label>

          <label className={styles.campo}>
            Prazo
            <input className={styles.input} type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
          </label>

          <label className={styles.campo}>
            Prioridade
            <select className={styles.select} value={prioridade} onChange={(e) => setPrioridade(e.target.value)}>
              {PRIORIDADES.map((p) => (
                <option key={p.valor} value={p.valor}>
                  {p.rotulo}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={styles.rodapeForm}>
          <button type="submit" className={styles.botao} disabled={salvando}>
            {salvando ? "Emitindo..." : "Emitir ordem"}
          </button>
        </div>
      </form>

      {/* Prévia: o que a ordem vai precisar, com o estoque de agora */}
      {produtoId !== "" && (
        <div className={styles.card}>
          <div className={styles.cardTitulo}>
            <div>
              <h2>Prévia de materiais</h2>
              <p className={styles.subtitulo}>Calculada pela BOM do produto com o estoque atual</p>
            </div>
          </div>

          {carregandoBom && <p className={styles.vazio}>Carregando BOM...</p>}

          {!carregandoBom && previa.length === 0 && (
            <p className={styles.erro}>
              Este produto não tem BOM cadastrada, então a ordem não poderá ter os materiais confirmados.{" "}
              <Link href={`/produtos/${produtoId}?aba=bom`} className={styles.link}>
                Cadastrar BOM
              </Link>
            </p>
          )}

          {!carregandoBom && previa.length > 0 && (
            <>
              {qtdFaltando > 0 ? (
                <p className={styles.erro} style={{ marginBottom: 12 }}>
                  {qtdFaltando === 1 ? "1 material não tem" : `${qtdFaltando} materiais não têm`} estoque suficiente.
                  A ordem pode ser emitida, mas ficará aguardando materiais.
                </p>
              ) : (
                <p className={styles.sucesso} style={{ marginBottom: 12 }}>
                  Há estoque de todos os materiais para essa quantidade.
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
                    </tr>
                  </thead>
                  <tbody>
                    {previa.map((item) => (
                      <tr key={item.id}>
                        <td>
                          {item.codigoMaterial} - {item.nomeMaterial}
                        </td>
                        <td className={styles.numero}>
                          {formatarQuantidade(item.necessario)} {item.unidade}
                        </td>
                        <td className={styles.numero}>
                          {item.estoqueAtual} {item.unidade}
                        </td>
                        <td className={`${styles.numero} ${item.falta > 0 ? styles.textoFalta : ""}`}>
                          {item.falta > 0 ? `${formatarQuantidade(item.falta)} ${item.unidade}` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

// useSearchParams lê a URL, que só existe em tempo de execução: precisa de Suspense.
export default function NovaOrdemPage() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Carregando...</p>}>
      <NovaOrdemConteudo />
    </Suspense>
  );
}
