import { useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, AlertTriangle, Check, Clock, RefreshCw, RotateCcw } from "lucide-react";
import type { AbaFila, FilaRevisaoResponse, FiltroFila, ItemFilaRevisao } from "@prontuario/shared";
import { api } from "../lib/api";
import { marcarObsoleto } from "../lib/cacheDados";
import { getSession } from "../lib/session";
import { SkeletonCardLista } from "../components/Skeleton";
import TabBarProfessor from "../components/TabBarProfessor";
import TransferirTitularidadeModal from "../components/TransferirTitularidadeModal";
import { useDadosCache } from "../hooks/useDadosCache";
import { useIndicadorPacientes } from "../hooks/useIndicadorPacientes";
import { formatarDataBR } from "../lib/data";
import { calcularIdade, tempoRelativo } from "../lib/tempo";

const VALIDO_POR_MS = 15_000;

const ABAS: { id: AbaFila; rotulo: string }[] = [
  { id: "enviados", rotulo: "Aguardando revisão" },
  { id: "assinados", rotulo: "Assinados" },
  { id: "devolvidos", rotulo: "Devolvidos" },
];

const META_ABA = {
  enviados: {
    Icone: Clock,
    selo: "Pendente",
    seloClasse: "bg-prof-tint text-prof",
    tempo: "Enviado",
    acao: "Revisar →",
    vazioTitulo: "Fila vazia",
    vazioTexto: "Os prontuários enviados pelos alunos aparecem aqui.",
  },
  assinados: {
    Icone: Check,
    selo: "Assinado",
    seloClasse: "bg-primary-tint text-primary",
    tempo: "Assinado",
    acao: "Ver →",
    vazioTitulo: "Nenhum prontuário assinado",
    vazioTexto: "Os prontuários que você assinar aparecem aqui.",
  },
  devolvidos: {
    Icone: RotateCcw,
    selo: "Devolvido",
    seloClasse: "bg-alt-tint text-alt",
    tempo: "Devolvido",
    acao: "Ver →",
    vazioTitulo: "Nenhum prontuário devolvido",
    vazioTexto: "Os prontuários que você devolver aos alunos aparecem aqui.",
  },
} as const;

function LinhaDupla({ rotulo, nome, destaque = false }: { rotulo: string; nome: string; destaque?: boolean }) {
  return (
    <>
      <dt className="pt-px text-[10.5px] font-bold uppercase tracking-wider text-ink-faint">{rotulo}</dt>
      <dd className={`min-w-0 break-words text-[12.5px] font-medium leading-snug ${destaque ? "text-prof" : "text-ink"}`}>
        {nome}
      </dd>
    </>
  );
}

function CardFila({
  item,
  aba,
  meu,
  mostrarProfessor,
  onAbrir,
  onAvaliarTransferencia,
}: {
  item: ItemFilaRevisao;
  aba: AbaFila;
  meu: boolean;
  mostrarProfessor: boolean;
  onAbrir: () => void;
  onAvaliarTransferencia: () => void;
}) {
  const meta = META_ABA[aba];
  const duplicado = item.sinalizadoDuplicidade;
  const acaoBloqueada = duplicado && !meu;
  const idade = calcularIdade(item.pacienteDataNascimento ?? undefined);
  const tempo = tempoRelativo(new Date(item.atualizadoEm).getTime());
  const inicial = item.pacienteNome.trim().charAt(0).toUpperCase() || "?";

  function aoClicar() {
    if (!duplicado) return onAbrir();
    if (!acaoBloqueada) onAvaliarTransferencia();
  }

  function aoTeclar(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    aoClicar();
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-disabled={acaoBloqueada}
      onClick={aoClicar}
      onKeyDown={aoTeclar}
      className={`w-full cursor-pointer rounded-card border border-line bg-raised p-4 text-left transition active:bg-paper ${
        acaoBloqueada ? "cursor-not-allowed" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-prof-tint font-display text-[16px] font-semibold text-prof">
          {inicial}
        </div>
        <div className="min-w-0 flex-1">
          <div className="break-words text-[14.5px] font-semibold leading-snug text-ink">{item.pacienteNome}</div>
          {idade !== null && <div className="mt-0.5 text-[12px] text-ink-soft">{idade} anos</div>}
        </div>
        {duplicado ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-pill bg-alt-tint px-2.5 py-1 text-[11px] font-semibold text-alt">
            <AlertTriangle size={10} aria-hidden="true" />
            Possível duplicidade
          </span>
        ) : (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-pill px-2.5 py-1 text-[11px] font-semibold ${meta.seloClasse}`}
          >
            <meta.Icone size={10} aria-hidden="true" />
            {meta.selo}
          </span>
        )}
      </div>

      <dl className="mt-3 grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5 rounded-field bg-paper px-3 py-2.5">
        {item.alunoOperador || item.alunoAuxiliar ? (
          <>
            {item.alunoOperador && <LinhaDupla rotulo="Operador" nome={item.alunoOperador} />}
            {item.alunoAuxiliar && <LinhaDupla rotulo="Auxiliar" nome={item.alunoAuxiliar} />}
          </>
        ) : (
          <LinhaDupla rotulo="Aluno" nome={item.alunoNome} />
        )}
        {mostrarProfessor && (
          <LinhaDupla rotulo="Professor" nome={item.professorSupervisorNome ?? "Não definido"} destaque={meu} />
        )}
      </dl>

      {duplicado && (
        <div className="mt-3 flex items-start gap-2.5 rounded-field bg-alt-tint p-3">
          <AlertCircle size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-alt" />
          <p className="text-[11.5px] text-ink-soft">
            Já existe outro prontuário para este paciente com a dupla{" "}
            <span className="font-semibold text-ink">{item.duplaAnteriorNome ?? "outra dupla"}</span>. Avalie a
            transferência de titularidade.
          </p>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2.5 border-t border-line-soft pt-2.5">
        <span className="text-[11.5px] text-ink-faint">
          {meta.tempo} {tempo}
        </span>
        <span
          className={`shrink-0 text-[12.5px] font-semibold ${duplicado ? "text-alt" : "text-prof"} ${
            acaoBloqueada ? "opacity-50" : ""
          }`}
        >
          {duplicado ? "Avaliar transferência →" : meta.acao}
        </span>
      </div>
    </div>
  );
}

function Chip({
  ativo,
  rotulo,
  total,
  onClick,
}: {
  ativo: boolean;
  rotulo: string;
  total: number | null;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-pill px-4 py-2 text-[12.5px] ${
        ativo ? "bg-prof font-semibold text-white" : "border border-line bg-raised font-medium text-ink-soft"
      }`}
    >
      {rotulo}
      {total !== null && (
        <span
          className={`ml-1 rounded-full px-1.5 text-[11px] font-bold ${
            ativo ? "bg-white/25 text-white" : "bg-paper text-ink-soft"
          }`}
        >
          {total}
        </span>
      )}
    </button>
  );
}

export default function Fila() {
  const navigate = useNavigate();
  const usuario = getSession()?.user;
  const [aba, setAba] = useState<AbaFila>("enviados");
  const [escopo, setEscopo] = useState<FiltroFila>("meus");
  const { data: indicador } = useIndicadorPacientes(escopo);
  const [transferindo, setTransferindo] = useState<ItemFilaRevisao | null>(null);

  const filtroApi = aba === "enviados" && escopo === "todos" ? "todos" : aba;
  const prefixoCache = usuario ? `${usuario.id}:fila:` : null;

  const { dados, erro, carregando, atualizando, recarregar } = useDadosCache<FilaRevisaoResponse>(
    prefixoCache ? `${prefixoCache}${filtroApi}` : null,
    () => api.get<FilaRevisaoResponse>(`/fila-revisao?filtro=${filtroApi}`),
    { validoPorMs: VALIDO_POR_MS },
  );

  const ultimosContadores = useRef<FilaRevisaoResponse["contadores"] | null>(null);
  if (dados) ultimosContadores.current = dados.contadores;
  const contadores = dados?.contadores ?? ultimosContadores.current;
  const itens = dados?.prontuarios ?? [];

  const aoTransferir = () => {
    if (prefixoCache) marcarObsoleto(prefixoCache);
    void recarregar();
  };

  const pendentes = contadores?.meus ?? 0;
  const subtitulo = [usuario?.nome, contadores ? `${pendentes} ${pendentes === 1 ? "pendente" : "pendentes"}` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-1 flex-col">
      <header className="px-5 pb-2 pt-5">
        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.07em] text-prof">
          Clínica de Prevenção em Saúde Bucal · UEPB
        </p>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-[26px] font-semibold leading-[1.15] text-ink">Fila de revisão</h1>
            <p className="mt-0.5 text-[12.5px] text-ink-soft">{subtitulo}</p>
          </div>
          <button
            type="button"
            onClick={() => void recarregar()}
            disabled={atualizando}
            aria-label="Atualizar fila"
            className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-raised text-prof disabled:opacity-60"
          >
            <RefreshCw size={18} className={atualizando ? "animate-spin" : ""} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div role="tablist" aria-label="Status dos prontuários" className="mx-5 flex border-b border-line">
        {ABAS.map(({ id, rotulo }) => {
          const ativa = aba === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={ativa}
              onClick={() => setAba(id)}
              className={`-mb-px flex-1 whitespace-nowrap border-b-2 px-2 py-2.5 text-[12.5px] ${
                ativa ? "border-prof font-semibold text-prof" : "border-transparent font-medium text-ink-soft"
              }`}
            >
              {rotulo}
            </button>
          );
        })}
      </div>

      {aba === "enviados" && (
        <div className="flex gap-2 px-5 py-3" role="group" aria-label="Filtrar fila">
          <Chip ativo={escopo === "meus"} rotulo="Meus alunos" total={contadores?.meus ?? null} onClick={() => setEscopo("meus")} />
          <Chip ativo={escopo === "todos"} rotulo="Todos" total={contadores?.todos ?? null} onClick={() => setEscopo("todos")} />
        </div>
      )}

      {indicador && (
        <div className="mx-5 mb-3 flex items-center gap-4 rounded-card border border-line bg-raised p-4">
          <div className="font-display text-[38px] font-semibold leading-none text-prof">{indicador.total}</div>
          <div className="min-w-0 flex-1">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-faint">Pacientes atendidos</div>
            {indicador.periodo ? (
              <>
                <div className="mt-0.5 text-[12px] font-medium text-ink-soft">
                  no semestre {indicador.periodo.inicio.slice(0, 4)}
                </div>
                <div className="mt-0.5 text-[11.5px] text-ink-faint">
                  Período de {formatarDataBR(indicador.periodo.inicio)} a {formatarDataBR(indicador.periodo.fim)}
                </div>
              </>
            ) : (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px] text-alt">
                Configure o semestre para calcular
                <button type="button" onClick={() => navigate("/perfil")} className="font-semibold text-prof">
                  Configurar →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <main className="flex flex-1 flex-col px-5 pb-4 pt-1">
        {dados && erro && (
          <p role="alert" className="banner-erro mb-2.5">
            Não foi possível atualizar agora. {erro.mensagem}
          </p>
        )}

        {carregando && (
          <ul className="flex flex-col gap-2.5" aria-busy="true" aria-label="Carregando fila">
            {[0, 1, 2].map((i) => (
              <li key={i}>
                <SkeletonCardLista />
              </li>
            ))}
          </ul>
        )}

        {!dados && erro && (
          <div className="flex flex-col gap-3">
            <p role="alert" className="banner-erro">
              {erro.mensagem}
            </p>
            <button type="button" className="btn-ghost" onClick={() => void recarregar()}>
              Tentar novamente
            </button>
          </div>
        )}

        {dados && itens.length === 0 && (
          <div className="my-auto rounded-card border border-line-soft bg-raised px-6 py-10 text-center">
            <p className="font-display text-[18px] font-medium text-ink">{META_ABA[aba].vazioTitulo}</p>
            <p className="mt-1.5 text-[13px] text-ink-soft">{META_ABA[aba].vazioTexto}</p>
          </div>
        )}

        {dados && itens.length > 0 && (
          <ul className="flex flex-col gap-2.5">
            {itens.map((item) => (
              <li key={item.id}>
                <CardFila
                  item={item}
                  aba={aba}
                  meu={item.professorSupervisorId === usuario?.id}
                  mostrarProfessor={aba === "enviados" && escopo === "todos"}
                  onAbrir={() => navigate(`/fila/${item.id}`)}
                  onAvaliarTransferencia={() => setTransferindo(item)}
                />
              </li>
            ))}
          </ul>
        )}
      </main>

      {transferindo && (
        <TransferirTitularidadeModal
          open
          onClose={() => setTransferindo(null)}
          prontuarioId={transferindo.id}
          pacienteNome={transferindo.pacienteNome}
          onSucesso={aoTransferir}
        />
      )}

      <TabBarProfessor ativa="fila" />
    </div>
  );
}
