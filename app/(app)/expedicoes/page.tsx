"use client";

// Página de expedições: layout do Gustavo (src/frontend/expedicoes.html no backend),
// ligado à API. Cada expedição registrada já baixou o estoque, então não há
// status "pendente": a coluna de status do protótipo deu lugar à quantidade.

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  listarExpedicoes,
  listarSaldosEstoque,
  registrarExpedicao,
  type Expedicao,
  type SaldoEstoqueItem,
} from "@/app/lib/estoque";
import { mensagemDeErro } from "@/app/lib/api";
import styles from "./expedicoes.module.css";

// Ainda não existe login: o backend só exige um id de usuário.
const USUARIO_ID = 1;

const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 });
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

function codigoExpedicao(id: number) {
  return `EXP${String(id).padStart(3, "0")}`;
}

/** Saldos de onde dá para expedir: lote aprovado pela qualidade e com quantidade. */
function saldosExpediveis(saldos: SaldoEstoqueItem[]) {
  return saldos.filter(
    (s) =>
      s.produtoId != null &&
      s.loteId != null &&
      s.statusQualidade === "APROVADO" &&
      Number(s.quantidade) > 0,
  );
}

export default function ExpedicoesPage() {
  const [expedicoes, setExpedicoes] = useState<Expedicao[]>([]);
  const [saldos, setSaldos] = useState<SaldoEstoqueItem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState("");

  const [formAberto, setFormAberto] = useState(false);
  const [saldoId, setSaldoId] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [destino, setDestino] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState("");

  /** Busca os dados; só altera o estado depois da resposta (seguro dentro de useEffect). */
  const buscar = useCallback(async () => {
    try {
      const resultado = await Promise.all([listarExpedicoes(), listarSaldosEstoque()]).catch(
        () => null,
      );
      if (resultado) {
        const [listaExpedicoes, listaSaldos] = resultado;
        setExpedicoes(listaExpedicoes);
        setSaldos(saldosExpediveis(listaSaldos));
        setErroLista("");
      } else {
        setErroLista("Não foi possível carregar as expedições.");
      }
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void buscar();
  }, [buscar]);

  function fecharFormulario() {
    setFormAberto(false);
    setSaldoId("");
    setQuantidade("");
    setDestino("");
    setErroForm("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErroForm("");

    const saldo = saldos.find((s) => String(s.id) === saldoId);
    const qtd = Number(quantidade.replace(",", "."));

    if (!saldo || saldo.produtoId == null || saldo.loteId == null) {
      setErroForm("Escolha o lote que será expedido.");
      return;
    }
    if (Number.isNaN(qtd) || qtd <= 0) {
      setErroForm("Informe uma quantidade maior que zero.");
      return;
    }
    if (qtd > Number(saldo.quantidade)) {
      setErroForm(`O lote só tem ${numero.format(Number(saldo.quantidade))} em estoque.`);
      return;
    }
    if (!destino.trim()) {
      setErroForm("Informe o destino da expedição.");
      return;
    }

    setSalvando(true);
    try {
      await registrarExpedicao({
        produtoId: saldo.produtoId,
        loteId: saldo.loteId,
        quantidade: qtd,
        destino: destino.trim(),
        usuarioId: USUARIO_ID,
      });
      fecharFormulario();
      await buscar();
    } catch (erro) {
      setErroForm(mensagemDeErro(erro, "Não foi possível registrar a expedição."));
    } finally {
      setSalvando(false);
    }
  }

  const quantidadeTotal = expedicoes.reduce((soma, e) => soma + Number(e.quantidade), 0);
  const destinos = new Set(expedicoes.map((e) => e.destino.trim().toLowerCase())).size;

  return (
    <div className={styles.page}>
      {/* TÍTULO E BOTÃO DE NOVA EXPEDIÇÃO */}
      <section className={styles.pageHeader}>
        <div>
          <h1>Expedições</h1>
          <p>Gerencie e acompanhe as expedições de produtos.</p>
        </div>

        {!formAberto && (
          <button className={styles.btn} type="button" onClick={() => setFormAberto(true)}>
            + Nova expedição
          </button>
        )}
      </section>

      {/* FORMULÁRIO DE NOVA EXPEDIÇÃO */}
      {formAberto && (
        <form className={styles.form} onSubmit={handleSubmit}>
          <label>
            Lote em estoque
            <select value={saldoId} onChange={(e) => setSaldoId(e.target.value)}>
              <option value="">Selecione...</option>
              {saldos.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.codigoLote} · {s.codigoProduto} {s.descricaoProduto} (
                  {numero.format(Number(s.quantidade))} {s.unidade ?? ""})
                </option>
              ))}
            </select>
          </label>

          <label>
            Quantidade
            <input
              type="text"
              inputMode="decimal"
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              placeholder="0"
            />
          </label>

          <label>
            Destino
            <input
              type="text"
              value={destino}
              onChange={(e) => setDestino(e.target.value)}
              placeholder="Cliente, cidade ou empresa"
              maxLength={150}
            />
          </label>

          {saldos.length === 0 && (
            <p className={styles.aviso}>Nenhum lote aprovado com saldo em estoque para expedir.</p>
          )}
          <p className={styles.aviso}>
            Aparecem só lotes aprovados pela qualidade. O lote também precisa estar dentro da
            validade e com registro ANVISA vigente.
          </p>
          {erroForm && <p className={styles.erro}>{erroForm}</p>}

          <div className={styles.formAcoes}>
            <button className={styles.btnSecundario} type="button" onClick={fecharFormulario}>
              Cancelar
            </button>
            <button className={styles.btn} type="submit" disabled={salvando}>
              {salvando ? "Registrando..." : "Registrar expedição"}
            </button>
          </div>
        </form>
      )}

      {/* CARDS COM RESUMO DAS EXPEDIÇÕES */}
      <section className={styles.cards}>
        <div className={styles.card}>
          <p>Total de expedições</p>
          <h2>{carregando ? "—" : expedicoes.length}</h2>
        </div>

        <div className={styles.card}>
          <p>Quantidade expedida</p>
          <h2>{carregando ? "—" : numero.format(quantidadeTotal)}</h2>
        </div>

        <div className={styles.card}>
          <p>Destinos atendidos</p>
          <h2>{carregando ? "—" : destinos}</h2>
        </div>
      </section>

      {/* LISTAGEM DAS EXPEDIÇÕES */}
      <section className={styles.tableContainer}>
        <div className={styles.tableHeader}>
          <h2>Lista de expedições</h2>
        </div>

        <table className={styles.tabela}>
          <thead>
            <tr>
              <th>Código</th>
              <th>Produto</th>
              <th>Lote</th>
              <th>Quantidade</th>
              <th>Destino</th>
              <th>Data</th>
            </tr>
          </thead>

          <tbody>
            {carregando ? (
              <tr>
                <td colSpan={6} className={styles.vazio}>
                  Carregando...
                </td>
              </tr>
            ) : erroLista ? (
              <tr>
                <td colSpan={6} className={styles.vazio}>
                  {erroLista}
                </td>
              </tr>
            ) : expedicoes.length === 0 ? (
              <tr>
                <td colSpan={6} className={styles.vazio}>
                  Nenhuma expedição registrada.
                </td>
              </tr>
            ) : (
              expedicoes.map((e) => (
                <tr key={e.id}>
                  <td>{codigoExpedicao(e.id)}</td>
                  <td>
                    {e.codigoProduto ? `${e.codigoProduto} - ${e.nomeProduto}` : "—"}
                  </td>
                  <td>{e.codigoLote}</td>
                  <td>{numero.format(Number(e.quantidade))}</td>
                  <td>{e.destino}</td>
                  <td>{dataHora.format(new Date(e.dataHora))}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* RODAPÉ DA PÁGINA */}
      <footer className={styles.footer}>
        PCP ValeViva - Sistema de Planejamento e Controle da Produção
      </footer>
    </div>
  );
}
