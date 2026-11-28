import { useEffect, useState } from "react";
import { AlertTriangle, Check, Loader2, PenLine } from "lucide-react";
import type { ResultadoEnvio } from "../../hooks/useEdicaoSecoesProfessor";
import BottomSheet from "../BottomSheet";
import { formatarDataHoraCompleta } from "../ficha/revisao/rotulos";
import { Detalhes, IconeModal } from "./ModalPartes";

interface Props {
  open: boolean;
  onClose: () => void;
  pacienteNome: string;
  offline: boolean;
  onEnviar: () => Promise<ResultadoEnvio>;
  onSucesso: () => void;
}

type Estado = "formulario" | "enviando" | "sucesso" | "erro";

const MENSAGENS_POR_RESULTADO: Record<Exclude<ResultadoEnvio, "salvo">, string> = {
  sem_conexao:
    "Sem conexão com o servidor. Suas alterações ainda não foram enviadas e continuam nesta tela. Não feche nem recarregue.",
  servidor: "O servidor não conseguiu salvar agora. Suas alterações continuam nesta tela. Tente novamente em instantes.",
  erro: "O servidor não aceitou a edição. Confira o aviso na tela e tente novamente.",
};

export default function ConcluirEdicaoModal({ open, onClose, pacienteNome, offline, onEnviar, onSucesso }: Props) {
  const [estado, setEstado] = useState<Estado>("formulario");
  const [erro, setErro] = useState(MENSAGENS_POR_RESULTADO.erro);
  const [concluidoEm, setConcluidoEm] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEstado("formulario");
    setConcluidoEm(null);
  }, [open]);

  async function enviar() {
    setEstado("enviando");
    try {
      const resultado = await onEnviar();
      if (resultado === "salvo") {
        setConcluidoEm(new Date().toISOString());
        setEstado("sucesso");
        onSucesso();
        return;
      }
      setErro(MENSAGENS_POR_RESULTADO[resultado]);
    } catch {
      setErro(MENSAGENS_POR_RESULTADO.erro);
    }
    setEstado("erro");
  }

  if (estado === "enviando") {
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        bloqueado
        centralizado
        title="Enviando alterações…"
        icone={<Loader2 size={44} className="animate-spin text-prof" aria-hidden="true" />}
      >
        <div role="status" aria-live="polite" className="sr-only">
          Enviando as alterações do prontuário
        </div>
      </BottomSheet>
    );
  }

  if (estado === "sucesso") {
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        centralizado
        title="Edição concluída"
        subtitle="As alterações foram salvas no servidor e registradas no histórico de auditoria."
        icone={
          <IconeModal tom="primary">
            <Check size={30} />
          </IconeModal>
        }
      >
        <div className="flex flex-col gap-3">
          <Detalhes
            linhas={[
              ["Paciente", pacienteNome],
              ["Salvo em", formatarDataHoraCompleta(concluidoEm)],
            ]}
          />
          <button type="button" className="btn-prof" onClick={onClose}>
            Voltar ao prontuário
          </button>
        </div>
      </BottomSheet>
    );
  }

  if (estado === "erro") {
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        centralizado
        title="Não foi possível enviar"
        subtitle={erro}
        icone={
          <IconeModal tom="alt">
            <AlertTriangle size={28} />
          </IconeModal>
        }
      >
        <div className="flex flex-col gap-3">
          <button type="button" className="btn-prof" onClick={() => setEstado("formulario")}>
            Tentar novamente
          </button>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Continuar editando
          </button>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      centralizado
      title="Concluir edição"
      subtitle={
        offline
          ? "Você está sem conexão. As alterações só serão enviadas quando a internet voltar."
          : "As alterações serão enviadas ao servidor e registradas no histórico de auditoria."
      }
      icone={
        <IconeModal tom={offline ? "alt" : "prof"}>
          <PenLine size={26} />
        </IconeModal>
      }
    >
      <div className="flex flex-col gap-3">
        <Detalhes
          linhas={[
            ["Paciente", pacienteNome],
            ["Conexão", offline ? "Sem conexão" : "Conectado"],
          ]}
        />
        <button type="button" className="btn-prof" onClick={() => void enviar()}>
          Enviar alterações
        </button>
        <button type="button" className="btn-ghost" onClick={onClose}>
          Continuar editando
        </button>
      </div>
    </BottomSheet>
  );
}