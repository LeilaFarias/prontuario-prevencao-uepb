import { useState } from "react";
import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { ROTULO_MOTIVO_DEVOLUCAO, type MotivoDevolucao } from "@prontuario/shared";
import type { DevolucaoRegistrada } from "../db/dexie";
import { formatarDataHoraCompleta } from "./ficha/revisao/rotulos";

interface Props {
  prontuarioId: string;
  devolucao: DevolucaoRegistrada;
}

const chaveFechado = (prontuarioId: string) => `prontuario:correcao-fechada:${prontuarioId}`;

function lerFechado(prontuarioId: string): string | null {
  try {
    return localStorage.getItem(chaveFechado(prontuarioId));
  } catch {
    return null;
  }
}

function gravarFechado(prontuarioId: string, devolvidoEm: string | null): void {
  try {
    if (devolvidoEm === null) localStorage.removeItem(chaveFechado(prontuarioId));
    else localStorage.setItem(chaveFechado(prontuarioId), devolvidoEm);
  } catch {
    return;
  }
}

export default function CardCorrecao({ prontuarioId, devolucao }: Props) {
  const marcador = devolucao.devolvidoEm ?? "";
  const [aberto, setAberto] = useState(() => lerFechado(prontuarioId) !== marcador);

  function alternar() {
    const proximo = !aberto;
    setAberto(proximo);
    gravarFechado(prontuarioId, proximo ? null : marcador);
  }
  const motivo = devolucao.motivoDevolucao
    ? (ROTULO_MOTIVO_DEVOLUCAO[devolucao.motivoDevolucao as MotivoDevolucao] ?? devolucao.motivoDevolucao)
    : "";
  const comentario = devolucao.comentarioDevolucao?.trim() ?? "";
  const quando = formatarDataHoraCompleta(devolucao.devolvidoEm);
  const autoria = [
    devolucao.devolvidoPorNome ? `Devolvido por ${devolucao.devolvidoPorNome}` : "Devolvido pelo professor",
    quando,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section aria-label="Correção solicitada" className="rounded-card border border-line bg-alt-tint">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={alternar}
        className="flex w-full items-start gap-2.5 p-3.5 text-left"
      >
        <RotateCcw size={18} className="mt-0.5 shrink-0 text-alt" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-alt">Prontuário devolvido para correção</span>
          <span className="mt-0.5 block text-[12.5px] text-ink-soft">{autoria}</span>
        </span>
        {aberto ? (
          <ChevronUp size={18} className="mt-0.5 shrink-0 text-alt" aria-hidden="true" />
        ) : (
          <ChevronDown size={18} className="mt-0.5 shrink-0 text-alt" aria-hidden="true" />
        )}
      </button>

      {aberto && (
        <div className="px-3.5 pb-3.5">
          <div className="rounded-field bg-paper p-3">
            {motivo && <p className="mb-1 text-[12.5px] font-semibold text-ink">Motivo: {motivo}</p>}
            <p className="whitespace-pre-wrap break-words text-[13.5px] text-ink">
              {comentario || "Sem comentário adicional."}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
