"use client";

import { useEffect, useState } from "react";
import styles from "@/app/styles/paginas.module.css";
import { mensagemDeErro } from "@/app/lib/api";
import {
  buscarMaquinas,
  buscarRoteiro,
  cadastrarMaquina,
  salvarRoteiro,
  type Maquina,
  type Roteiro,
} from "@/app/lib/estrutura";
import type { Produto } from "@/app/lib/produtos";
import { formatarQuantidade } from "../../ordens/_components/StatusOrdem";

type LinhaForm = {
  descricao: string;
  maquinaId: string;
  tempo: string;
};

const linhaVazia: LinhaForm = { descricao: "", maquinaId: "", tempo: "0" };

function formatarMinutos(minutos: number) {
  if (minutos < 60) return `${formatarQuantidade(minutos)} min`;
  const horas = Math.floor(minutos / 60);
  const resto = Math.round(minutos % 60);
  return resto ? `${horas} h ${resto} min` : `${horas} h`;
}

// Aba "Roteiro" do detalhe do produto: sequência de operações de fabricação.
export default function RoteiroAba({ produto }: { produto: Produto }) {
  const [roteiro, setRoteiro] = useState<Roteiro | null>(null);
  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [editando, setEditando] = useState(false);
  const [linhas, setLinhas] = useState<LinhaForm[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState("");

  useEffect(() => {
    Promise.all([buscarRoteiro(produto.id), buscarMaquinas()])
      .then(([dadosRoteiro, listaMaquinas]) => {
        setRoteiro(dadosRoteiro);
        setMaquinas(listaMaquinas);
      })
      .catch((e) => setErro(mensagemDeErro(e, "Não foi possível carregar o roteiro.")))
      .finally(() => setCarregando(false));
  }, [produto.id]);

  function abrirEdicao() {
    const atuais = (roteiro?.operacoes ?? []).map((op) => ({
      descricao: op.descricao,
      maquinaId: op.maquinaId ? String(op.maquinaId) : "",
      tempo: String(op.tempoPadraoMinutos).replace(".", ","),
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

  // troca a operação de lugar com a de cima (-1) ou a de baixo (+1)
  function mover(index: number, direcao: -1 | 1) {
    const destino = index + direcao;
    if (destino < 0 || destino >= linhas.length) return;
    const novas = [...linhas];
    [novas[index], novas[destino]] = [novas[destino], novas[index]];
    setLinhas(novas);
  }

  async function novaMaquina(index: number) {
    const nome = window.prompt("Nome da nova máquina:");
    if (!nome?.trim()) return;
    try {
      const maquina = await cadastrarMaquina(nome.trim());
      setMaquinas([...maquinas, maquina].sort((a, b) => a.nome.localeCompare(b.nome)));
      alterarLinha(index, "maquinaId", String(maquina.id));
    } catch (e) {
      setErroForm(mensagemDeErro(e, "Não foi possível cadastrar a máquina."));
    }
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();

    const preenchidas = linhas.filter((l) => l.descricao.trim() !== "");
    const operacoes = preenchidas.map((l) => ({
      descricao: l.descricao.trim(),
      maquinaId: l.maquinaId ? Number(l.maquinaId) : null,
      tempoPadraoMinutos: Number(l.tempo.replace(",", ".")),
    }));

    if (operacoes.some((op) => Number.isNaN(op.tempoPadraoMinutos) || op.tempoPadraoMinutos < 0)) {
      setErroForm("Informe um tempo padrão válido (em minutos) para cada operação.");
      return;
    }
    if (operacoes.length === 0 && !window.confirm("Salvar sem operações remove o roteiro deste produto. Continuar?")) {
      return;
    }

    setSalvando(true);
    setErroForm("");
    try {
      setRoteiro(await salvarRoteiro(produto.id, { operacoes }));
      setEditando(false);
    } catch (e) {
      setErroForm(mensagemDeErro(e, "Não foi possível salvar o roteiro."));
    }
    setSalvando(false);
  }

  if (carregando) return <p className={styles.vazio}>Carregando...</p>;
  if (erro) return <p className={styles.erro}>{erro}</p>;

  const operacoes = roteiro?.operacoes ?? [];
  const tempoTotal = operacoes.reduce((soma, op) => soma + Number(op.tempoPadraoMinutos), 0);

  // ---------- Edição ----------
  if (editando) {
    return (
      <form className={styles.card} onSubmit={salvar}>
        <div className={styles.cardTitulo}>
          <h2>Editar roteiro</h2>
          <span className={styles.dica}>Salvar cria a versão {(roteiro?.versao ?? 0) + 1}</span>
        </div>

        {erroForm && <p className={styles.erro} style={{ marginBottom: 12 }}>{erroForm}</p>}

        <div className={styles.tabelaContainer}>
          <table className={styles.tabela}>
            <thead>
              <tr>
                <th style={{ width: 60 }}>Seq.</th>
                <th>Operação</th>
                <th>Máquina</th>
                <th style={{ width: 130 }}>Tempo (min)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((linha, index) => (
                <tr key={index}>
                  {/* a sequência final é definida pelo backend (10, 20, 30...) */}
                  <td>{(index + 1) * 10}</td>
                  <td>
                    <input
                      className={styles.inputTabela}
                      placeholder="Ex.: Injeção do corpo"
                      value={linha.descricao}
                      onChange={(e) => alterarLinha(index, "descricao", e.target.value)}
                    />
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <select
                        className={styles.inputTabela}
                        value={linha.maquinaId}
                        onChange={(e) => alterarLinha(index, "maquinaId", e.target.value)}
                      >
                        <option value="">— Sem máquina —</option>
                        {maquinas.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nome}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={styles.botaoPequeno}
                        title="Cadastrar máquina"
                        onClick={() => novaMaquina(index)}
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td>
                    <input
                      className={styles.inputTabela}
                      inputMode="decimal"
                      value={linha.tempo}
                      onChange={(e) => alterarLinha(index, "tempo", e.target.value)}
                    />
                  </td>
                  <td>
                    <div className={styles.acoesLinha}>
                      <button
                        type="button"
                        className={styles.botaoPequeno}
                        onClick={() => mover(index, -1)}
                        disabled={index === 0}
                        aria-label="Mover para cima"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className={styles.botaoPequeno}
                        onClick={() => mover(index, 1)}
                        disabled={index === linhas.length - 1}
                        aria-label="Mover para baixo"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className={`${styles.botaoPequeno} ${styles.botaoPerigo}`}
                        onClick={() => setLinhas(linhas.filter((_, i) => i !== index))}
                      >
                        Remover
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button
          type="button"
          className={styles.botaoPequeno}
          style={{ marginTop: 12 }}
          onClick={() => setLinhas([...linhas, linhaVazia])}
        >
          + Adicionar operação
        </button>

        <div className={styles.rodapeForm}>
          <button type="button" className={styles.botaoSecundario} onClick={() => setEditando(false)}>
            Cancelar
          </button>
          <button type="submit" className={styles.botao} disabled={salvando}>
            {salvando ? "Salvando..." : "Salvar roteiro"}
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
          <h2>Roteiro de fabricação</h2>
          <p className={styles.subtitulo}>
            {roteiro?.versao ? `Versão ${roteiro.versao} · ` : ""}Tempos para produzir 1 {produto.unidade}
          </p>
        </div>
        <button type="button" className={styles.botao} onClick={abrirEdicao}>
          {operacoes.length > 0 ? "Editar roteiro" : "Cadastrar roteiro"}
        </button>
      </div>

      {operacoes.length === 0 ? (
        <p className={styles.vazio}>Este produto ainda não tem roteiro de fabricação.</p>
      ) : (
        <div className={styles.tabelaContainer}>
          <table className={styles.tabela}>
            <thead>
              <tr>
                <th style={{ width: 60 }}>Seq.</th>
                <th>Operação</th>
                <th>Máquina</th>
                <th className={styles.numero}>Tempo padrão</th>
              </tr>
            </thead>
            <tbody>
              {operacoes.map((op) => (
                <tr key={op.id}>
                  <td>{op.sequencia}</td>
                  <td>{op.descricao}</td>
                  <td>{op.maquinaNome ?? "—"}</td>
                  <td className={styles.numero}>{formatarMinutos(Number(op.tempoPadraoMinutos))}</td>
                </tr>
              ))}
              <tr>
                <td></td>
                <td colSpan={2}>
                  <strong>Tempo total por unidade</strong>
                </td>
                <td className={styles.numero}>
                  <strong>{formatarMinutos(tempoTotal)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
