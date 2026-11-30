"use client";

// Página de máquinas: layout do Gustavo (src/frontend/maquinas.html no backend),
// ligado à API. A máquina no backend só tem nome; o status mostra se ela está
// em uso em algum roteiro ativo (as colunas tipo/localização do protótipo saíram).

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  buscarMaquinas,
  cadastrarMaquina,
  excluirMaquina,
  type Maquina,
} from "@/app/lib/estrutura";
import { mensagemDeErro } from "@/app/lib/api";
import styles from "./maquinas.module.css";

function codigoMaquina(id: number) {
  return `MAQ${String(id).padStart(3, "0")}`;
}

export default function MaquinasPage() {
  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState("");
  const [excluindoId, setExcluindoId] = useState<number | null>(null);

  const [formAberto, setFormAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState("");

  /** Busca os dados; só altera o estado depois da resposta (seguro dentro de useEffect). */
  const buscar = useCallback(async () => {
    try {
      const lista = await buscarMaquinas().catch((erro: unknown) => {
        setErroLista(mensagemDeErro(erro, "Não foi possível carregar as máquinas."));
        return null;
      });
      if (lista) {
        setMaquinas(lista);
        setErroLista("");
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
    setNome("");
    setErroForm("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErroForm("");
    if (!nome.trim()) {
      setErroForm("Informe o nome da máquina.");
      return;
    }

    setSalvando(true);
    try {
      await cadastrarMaquina(nome.trim());
      fecharFormulario();
      await buscar();
    } catch (erro) {
      setErroForm(mensagemDeErro(erro, "Não foi possível cadastrar a máquina."));
    } finally {
      setSalvando(false);
    }
  }

  async function excluir(maquina: Maquina) {
    if (!window.confirm(`Excluir a máquina "${maquina.nome}"?`)) return;

    setExcluindoId(maquina.id);
    try {
      await excluirMaquina(maquina.id);
      await buscar();
    } catch (erro) {
      window.alert(mensagemDeErro(erro, "Não foi possível excluir a máquina."));
    } finally {
      setExcluindoId(null);
    }
  }

  const emUso = maquinas.filter((m) => m.emUso).length;

  return (
    <div className={styles.page}>
      {/* TÍTULO E BOTÃO */}
      <section className={styles.pageHeader}>
        <div>
          <h1>Máquinas</h1>
          <p>Gerencie e acompanhe as máquinas utilizadas na produção.</p>
        </div>

        {!formAberto && (
          <button className={styles.btn} type="button" onClick={() => setFormAberto(true)}>
            + Nova máquina
          </button>
        )}
      </section>

      {/* FORMULÁRIO DE NOVA MÁQUINA */}
      {formAberto && (
        <form className={styles.form} onSubmit={handleSubmit}>
          <label>
            Nome da máquina
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Injetora 01"
              autoFocus
            />
          </label>

          {erroForm && <p className={styles.erro}>{erroForm}</p>}

          <div className={styles.formAcoes}>
            <button className={styles.btnSecundario} type="button" onClick={fecharFormulario}>
              Cancelar
            </button>
            <button className={styles.btn} type="submit" disabled={salvando}>
              {salvando ? "Salvando..." : "Cadastrar máquina"}
            </button>
          </div>
        </form>
      )}

      {/* CARDS DE INFORMAÇÕES */}
      <section className={styles.cards}>
        <div className={styles.card}>
          <p>Total de máquinas</p>
          <h2>{carregando ? "—" : maquinas.length}</h2>
        </div>

        <div className={styles.card}>
          <p>Disponíveis</p>
          <h2>{carregando ? "—" : maquinas.length - emUso}</h2>
        </div>

        <div className={styles.card}>
          <p>Em uso em roteiros</p>
          <h2>{carregando ? "—" : emUso}</h2>
        </div>
      </section>

      {/* TABELA DE MÁQUINAS */}
      <section className={styles.tableContainer}>
        <div className={styles.tableHeader}>
          <h2>Lista de máquinas</h2>
        </div>

        <table className={styles.tabela}>
          <thead>
            <tr>
              <th>Código</th>
              <th>Nome da máquina</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {carregando ? (
              <tr>
                <td colSpan={4} className={styles.vazio}>
                  Carregando...
                </td>
              </tr>
            ) : erroLista ? (
              <tr>
                <td colSpan={4} className={styles.vazio}>
                  {erroLista}
                </td>
              </tr>
            ) : maquinas.length === 0 ? (
              <tr>
                <td colSpan={4} className={styles.vazio}>
                  Nenhuma máquina cadastrada.
                </td>
              </tr>
            ) : (
              maquinas.map((m) => (
                <tr key={m.id}>
                  <td>{codigoMaquina(m.id)}</td>
                  <td>{m.nome}</td>
                  <td>
                    {m.emUso ? (
                      <span className={`${styles.status} ${styles.operacao}`}>Em uso</span>
                    ) : (
                      <span className={`${styles.status} ${styles.disponivel}`}>Disponível</span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className={styles.btnExcluir}
                      onClick={() => excluir(m)}
                      disabled={excluindoId === m.id}
                    >
                      {excluindoId === m.id ? "Excluindo..." : "Excluir"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* RODAPÉ */}
      <footer className={styles.footer}>
        PCP ValeViva - Sistema de Planejamento e Controle da Produção
      </footer>
    </div>
  );
}
