"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "@/app/styles/paginas.module.css";
import { mensagemDeErro } from "@/app/lib/api";
import { formatDate } from "@/app/lib/format";
import { hojeISO } from "@/app/lib/pedidosCompra";
import { listarOrdensProducao, type OrdemProducao } from "@/app/lib/ordens";
import { STATUS_ORDEM, StatusOrdemTag, rotuloPrioridade } from "./_components/StatusOrdem";

function estaAtrasada(ordem: OrdemProducao, hoje: string) {
  const encerrada = ordem.status === "CONCLUIDA" || ordem.status === "CANCELADA";
  return !encerrada && !!ordem.prazo && ordem.prazo.slice(0, 10) < hoje;
}

function OrdensConteudo() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // o filtro fica na URL (?status=LIBERADA) para o link poder ser compartilhado
  const status = searchParams.get("status") ?? "TODAS";

  const [ordens, setOrdens] = useState<OrdemProducao[]>([]);
  const [hoje, setHoje] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");

  useEffect(() => {
    listarOrdensProducao()
      .then((lista) => {
        setOrdens(lista);
        setHoje(hojeISO());
      })
      .catch((e) => setErro(mensagemDeErro(e, "Não foi possível carregar as ordens.")))
      .finally(() => setCarregando(false));
  }, []);

  function trocarStatus(novo: string) {
    router.replace(novo === "TODAS" ? "/ordens" : `/ordens?status=${novo}`, { scroll: false });
  }

  const texto = busca.toLowerCase();
  const ordensFiltradas = ordens
    .filter((o) => status === "TODAS" || o.status === status)
    .filter(
      (o) =>
        String(o.id).includes(texto) ||
        (o.codigoProduto ?? "").toLowerCase().includes(texto) ||
        (o.descricaoProduto ?? "").toLowerCase().includes(texto),
    )
    // mais recentes primeiro
    .sort((a, b) => b.id - a.id);

  const contagem = (valor: string) => ordens.filter((o) => o.status === valor).length;

  return (
    <section className={styles.pagina}>
      <div className={styles.cabecalho}>
        <div>
          <h1 className={styles.titulo}>Ordens de produção</h1>
          <p className={styles.subtitulo}>Acompanhe as ordens emitidas e o status de cada uma</p>
        </div>
        <div className={styles.acoes}>
          <Link href="/ordens/confirmar-materiais" className={styles.botaoSecundario}>
            Confirmar materiais
          </Link>
          <Link href="/ordens/nova" className={styles.botao}>
            + Emitir ordem
          </Link>
        </div>
      </div>

      <div className={styles.filtros}>
        <input
          className={`${styles.input} ${styles.campoBusca}`}
          type="search"
          placeholder="Buscar por nº da ordem, código ou nome do produto..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <select
          className={styles.select}
          style={{ width: "auto" }}
          value={status}
          onChange={(e) => trocarStatus(e.target.value)}
          aria-label="Filtrar por status"
        >
          <option value="TODAS">Todos os status ({ordens.length})</option>
          {STATUS_ORDEM.map((s) => (
            <option key={s.valor} value={s.valor}>
              {s.rotulo} ({contagem(s.valor)})
            </option>
          ))}
        </select>
      </div>

      {erro && <p className={styles.erro}>{erro}</p>}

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
              <th></th>
            </tr>
          </thead>
          <tbody>
            {ordensFiltradas.map((ordem) => (
              <tr key={ordem.id}>
                <td>
                  <Link href={`/ordens/${ordem.id}`} className={styles.link}>
                    OP-{ordem.id}
                  </Link>
                </td>
                <td>
                  {ordem.codigoProduto} - {ordem.descricaoProduto}
                </td>
                <td className={styles.numero}>{ordem.quantidade}</td>
                <td>
                  {ordem.prazo ? formatDate(ordem.prazo.slice(0, 10)) : "—"}
                  {estaAtrasada(ordem, hoje) && (
                    <span className={`${styles.tag} ${styles.tagVermelha}`} style={{ marginLeft: 6 }}>
                      Atrasada
                    </span>
                  )}
                </td>
                <td>{rotuloPrioridade(ordem.prioridade)}</td>
                <td>
                  <StatusOrdemTag status={ordem.status} />
                </td>
                <td>
                  <div className={styles.acoesLinha}>
                    <Link href={`/ordens/${ordem.id}`} className={styles.botaoPequeno}>
                      Ver
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {carregando && <p className={styles.vazio}>Carregando...</p>}
        {!carregando && ordensFiltradas.length === 0 && (
          <p className={styles.vazio}>Nenhuma ordem encontrada.</p>
        )}
      </div>
    </section>
  );
}

// useSearchParams lê a URL, que só existe em tempo de execução: precisa de Suspense.
export default function OrdensPage() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Carregando...</p>}>
      <OrdensConteudo />
    </Suspense>
  );
}
