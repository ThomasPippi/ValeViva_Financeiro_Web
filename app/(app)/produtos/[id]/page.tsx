"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import styles from "@/app/styles/paginas.module.css";
import { mensagemDeErro } from "@/app/lib/api";
import { formatCurrency } from "@/app/lib/format";
import { buscarProduto, nomesTipo, type Produto } from "@/app/lib/produtos";
import ProdutoModal from "../ProdutoModal";
import BomAba from "./BomAba";
import RoteiroAba from "./RoteiroAba";

const ABAS = [
  { valor: "bom", rotulo: "BOM" },
  { valor: "roteiro", rotulo: "Roteiro" },
];

function DetalheProdutoConteudo() {
  const params = useParams();
  const id = params.id as string;
  // a aba fica na URL (?aba=roteiro) para dar para compartilhar o link
  const aba = useSearchParams().get("aba") === "roteiro" ? "roteiro" : "bom";

  const [produto, setProduto] = useState<Produto | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [editando, setEditando] = useState(false);

  function carregar() {
    buscarProduto(id)
      .then((dados) => {
        setProduto(dados);
        setErro(dados ? "" : "Produto não encontrado.");
      })
      .catch((e) => setErro(mensagemDeErro(e, "Não foi possível carregar o produto.")))
      .finally(() => setCarregando(false));
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <section className={styles.pagina}>
      <Link href="/produtos" className={styles.voltar}>
        ← Produtos
      </Link>

      {carregando && <p className={styles.vazio}>Carregando...</p>}
      {erro && <p className={styles.erro}>{erro}</p>}

      {produto && (
        <>
          <div className={styles.cabecalho}>
            <div>
              <h1 className={styles.titulo}>{produto.nome}</h1>
              <p className={styles.subtitulo}>
                {produto.codigo} · {nomesTipo[produto.tipo] ?? produto.tipo}
                {produto.descricao ? ` · ${produto.descricao}` : ""}
              </p>
            </div>
            <div className={styles.acoes}>
              {produto.tipo !== "MATERIA_PRIMA" && (
                <Link href={`/ordens/nova?produto=${produto.id}`} className={styles.botaoSecundario}>
                  Emitir ordem
                </Link>
              )}
              <button type="button" className={styles.botao} onClick={() => setEditando(true)}>
                Editar produto
              </button>
            </div>
          </div>

          <dl className={`${styles.card} ${styles.resumo}`}>
            <div>
              <dt>Unidade</dt>
              <dd>{produto.unidade}</dd>
            </div>
            <div>
              <dt>Preço</dt>
              <dd>{formatCurrency(produto.preco ?? 0)}</dd>
            </div>
            <div>
              <dt>Estoque</dt>
              <dd>
                {produto.quantidade_estoque} {produto.unidade}
                {produto.quantidade_estoque < produto.estoque_minimo && (
                  <span className={`${styles.tag} ${styles.tagAmarela}`} style={{ marginLeft: 6 }}>
                    Baixo
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>Estoque mínimo</dt>
              <dd>
                {produto.estoque_minimo} {produto.unidade}
              </dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                {produto.is_ativo ? (
                  <span className={`${styles.tag} ${styles.tagVerde}`}>Ativo</span>
                ) : (
                  <span className={styles.tag}>Inativo</span>
                )}
              </dd>
            </div>
          </dl>

          <nav className={styles.abas} aria-label="Seções do produto">
            {ABAS.map((a) => (
              <Link
                key={a.valor}
                href={`/produtos/${id}?aba=${a.valor}`}
                className={styles.aba}
                aria-current={aba === a.valor ? "page" : undefined}
                scroll={false}
              >
                {a.rotulo}
              </Link>
            ))}
          </nav>

          {aba === "bom" ? <BomAba produto={produto} /> : <RoteiroAba produto={produto} />}

          {editando && (
            <ProdutoModal
              produto={produto}
              onFechar={() => setEditando(false)}
              onSalvo={() => {
                setEditando(false);
                carregar();
              }}
            />
          )}
        </>
      )}
    </section>
  );
}

// useParams/useSearchParams leem a URL, que só existe em tempo de execução: precisa de Suspense.
export default function DetalheProdutoPage() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Carregando...</p>}>
      <DetalheProdutoConteudo />
    </Suspense>
  );
}
