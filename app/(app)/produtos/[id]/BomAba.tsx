"use client";

import { useEffect, useState } from "react";
import styles from "@/app/styles/paginas.module.css";
import { mensagemDeErro } from "@/app/lib/api";
import { buscarBom, salvarBom, type Bom } from "@/app/lib/estrutura";
import { buscarProdutos, type Produto } from "@/app/lib/produtos";
import { formatarQuantidade } from "../../ordens/_components/StatusOrdem";

type LinhaForm = {
  materialId: string;
  quantidade: string;
};

const linhaVazia: LinhaForm = { materialId: "", quantidade: "1" };

// Aba "BOM" do detalhe do produto: lista de materiais por unidade produzida.
export default function BomAba({ produto }: { produto: Produto }) {
  const [bom, setBom] = useState<Bom | null>(null);
  const [materiais, setMateriais] = useState<Produto[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [editando, setEditando] = useState(false);
  const [linhas, setLinhas] = useState<LinhaForm[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState("");

  useEffect(() => {
    Promise.all([buscarBom(produto.id), buscarProdutos()])
      .then(([dadosBom, produtos]) => {
        setBom(dadosBom);
        // material = matéria-prima ou componente, e nunca o próprio produto
        setMateriais(produtos.filter((p) => p.id !== produto.id && p.tipo !== "PRODUTO_FINAL"));
      })
      .catch((e) => setErro(mensagemDeErro(e, "Não foi possível carregar a BOM.")))
      .finally(() => setCarregando(false));
  }, [produto.id]);

  function abrirEdicao() {
    const atuais = (bom?.itens ?? []).map((item) => ({
      materialId: String(item.materialId),
      quantidade: String(item.quantidadePorUnidade).replace(".", ","),
    }));
    setLinhas(atuais.length > 0 ? atuais : [linhaVazia]);
    setErroForm("");
    setEditando(true);
  }

  function alterarLinha(index: number, campo: keyof LinhaForm, valor: string) {
    const novas = [...linhas];
    novas[index] = { ...novas[index], [campo]: valor };
    setLinhas(novas);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();

    const preenchidas = linhas.filter((l) => l.materialId !== "");
    const itens = preenchidas.map((l) => ({
      materialId: Number(l.materialId),
      quantidadePorUnidade: Number(l.quantidade.replace(",", ".")),
    }));

    if (itens.some((i) => !(i.quantidadePorUnidade > 0))) {
      setErroForm("A quantidade por unidade deve ser maior que zero.");
      return;
    }
    if (new Set(itens.map((i) => i.materialId)).size !== itens.length) {
      setErroForm("Cada material só pode aparecer uma vez.");
      return;
    }
    if (itens.length === 0 && !window.confirm("Salvar sem materiais remove a BOM deste produto. Continuar?")) {
      return;
    }

    setSalvando(true);
    setErroForm("");
    try {
      setBom(await salvarBom(produto.id, { itens }));
      setEditando(false);
    } catch (e) {
      setErroForm(mensagemDeErro(e, "Não foi possível salvar a BOM."));
    }
    setSalvando(false);
  }

  if (carregando) return <p className={styles.vazio}>Carregando...</p>;
  if (erro) return <p className={styles.erro}>{erro}</p>;

  const itens = bom?.itens ?? [];

  // ---------- Edição ----------
  if (editando) {
    return (
      <form className={styles.card} onSubmit={salvar}>
        <div className={styles.cardTitulo}>
          <h2>Editar lista de materiais</h2>
          <span className={styles.dica}>Salvar cria a versão {(bom?.versao ?? 0) + 1}</span>
        </div>

        {erroForm && <p className={styles.erro} style={{ marginBottom: 12 }}>{erroForm}</p>}

        {linhas.map((linha, index) => {
          const material = materiais.find((m) => m.id === Number(linha.materialId));
          return (
            <div key={index} className={styles.linhaItem}>
              <label className={styles.campo}>
                Material
                <select
                  className={styles.select}
                  value={linha.materialId}
                  onChange={(e) => alterarLinha(index, "materialId", e.target.value)}
                >
                  <option value="">Selecione...</option>
                  {materiais.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.codigo} - {m.nome}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.campo}>
                Quantidade por unidade
                <input
                  className={styles.input}
                  inputMode="decimal"
                  value={linha.quantidade}
                  onChange={(e) => alterarLinha(index, "quantidade", e.target.value)}
                />
              </label>

              <label className={styles.campo}>
                Unidade
                <input className={styles.input} value={material?.unidade ?? "—"} disabled />
              </label>

              <button
                type="button"
                className={styles.botaoSecundario}
                onClick={() => setLinhas(linhas.filter((_, i) => i !== index))}
              >
                Remover
              </button>
            </div>
          );
        })}

        <button type="button" className={styles.botaoPequeno} onClick={() => setLinhas([...linhas, linhaVazia])}>
          + Adicionar material
        </button>

        {materiais.length === 0 && (
          <p className={styles.dica} style={{ marginTop: 12 }}>
            Nenhuma matéria-prima ou componente cadastrado. Cadastre em Produtos antes de montar a BOM.
          </p>
        )}

        <div className={styles.rodapeForm}>
          <button type="button" className={styles.botaoSecundario} onClick={() => setEditando(false)}>
            Cancelar
          </button>
          <button type="submit" className={styles.botao} disabled={salvando}>
            {salvando ? "Salvando..." : "Salvar BOM"}
          </button>
        </div>
      </form>
    );
  }

  // ---------- Visualização ----------
  return (
    <div className={styles.card}>
      <div className={styles.cardTitulo}>
        <div>
          <h2>Lista de materiais (BOM)</h2>
          <p className={styles.subtitulo}>
            {bom?.versao ? `Versão ${bom.versao} · ` : ""}Quantidades para produzir 1 {produto.unidade}
          </p>
        </div>
        <button type="button" className={styles.botao} onClick={abrirEdicao}>
          {itens.length > 0 ? "Editar BOM" : "Cadastrar BOM"}
        </button>
      </div>

      {itens.length === 0 ? (
        <p className={styles.vazio}>
          Este produto ainda não tem BOM. Sem ela, as ordens de produção não conseguem verificar os materiais.
        </p>
      ) : (
        <div className={styles.tabelaContainer}>
          <table className={styles.tabela}>
            <thead>
              <tr>
                <th>Código</th>
                <th>Material</th>
                <th className={styles.numero}>Qtd. por unidade</th>
                <th className={styles.numero}>Estoque atual</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((item) => (
                <tr key={item.id}>
                  <td>{item.codigoMaterial}</td>
                  <td>{item.nomeMaterial}</td>
                  <td className={styles.numero}>
                    {formatarQuantidade(item.quantidadePorUnidade)} {item.unidade}
                  </td>
                  <td className={styles.numero}>
                    {item.estoqueAtual} {item.unidade}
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
