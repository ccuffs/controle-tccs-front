import { useState } from "react";
import { desfazerDesistencia, marcarDesistencia } from "../../services/trabalho-conclusao-service";
import { getErrorMessage } from "../../utils/apiError";
import { Button, ConfirmDialog, StatusChip, Textarea, useNotice } from "../ui";

const LIMITE_MOTIVO = 1000;

/** Data da desistência (timestamp) no fuso do navegador: "07/12/2026". */
export function dataDesistencia(iso: string | null | undefined): string {
	if (!iso) return "—";
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("pt-BR");
}

/** Chip "Desistente" das listas (com a data e o motivo no título). */
export function ChipDesistente({ desistenteEm, motivo }: { desistenteEm?: string | null; motivo?: string | null }) {
	const titulo = [`Desistência registrada em ${dataDesistencia(desistenteEm)}`, motivo].filter(Boolean).join(" · ");
	return (
		<span title={titulo}>
			<StatusChip type="neutral">Desistente</StatusChip>
		</span>
	);
}

interface Props {
	idTcc: number;
	nome: string;
	desistente: boolean;
	/** Chamado depois de marcar ou desfazer com sucesso. */
	onAlterado: () => void;
	className?: string;
}

/**
 * Botão "Marcar como desistente" / "Desfazer desistência" com a confirmação. Usado pelo orientador
 * (Meus orientandos) e pela coordenação (Orientações). A API remove as bancas futuras, devolve os
 * horários dos docentes, encerra os convites de banca da fase e para os avisos de pendência.
 */
export default function AcaoDesistencia({ idTcc, nome, desistente, onAlterado, className }: Props) {
	const notificar = useNotice();
	const [aberto, setAberto] = useState(false);
	const [motivo, setMotivo] = useState("");
	const [ocupado, setOcupado] = useState(false);

	const fechar = () => {
		if (ocupado) return;
		setAberto(false);
		setMotivo("");
	};

	const confirmar = async () => {
		setOcupado(true);
		try {
			if (desistente) {
				await desfazerDesistencia(idTcc);
				notificar("Desistência desfeita.");
			} else {
				await marcarDesistencia(idTcc, motivo);
				notificar("TCC marcado como desistente.");
			}
			setAberto(false);
			setMotivo("");
			onAlterado();
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível alterar a desistência."), "error");
		} finally {
			setOcupado(false);
		}
	};

	return (
		<>
			<Button
				variant={desistente ? "secondary" : "danger"}
				icon={desistente ? "undo" : "person_off"}
				className={className}
				onClick={() => setAberto(true)}
			>
				{desistente ? "Desfazer desistência" : "Marcar como desistente"}
			</Button>
			<ConfirmDialog
				open={aberto}
				title={desistente ? "Desfazer desistência" : "Marcar como desistente"}
				icon={desistente ? "undo" : "person_off"}
				description={
					desistente
						? `Reativar o TCC de ${nome}? As bancas desmarcadas e os convites encerrados não voltam: o discente precisará convidar a banca e agendar a defesa novamente.`
						: `${nome} desistiu do TCC e não vai defender? As defesas futuras serão desmarcadas, os horários dos docentes voltam a ficar livres, os convites de banca da fase são encerrados e o discente deixa de receber avisos de pendência.`
				}
				confirmLabel={desistente ? "Desfazer desistência" : "Marcar como desistente"}
				danger={!desistente}
				busy={ocupado}
				onConfirm={confirmar}
				onClose={fechar}
			>
				{!desistente && (
					<label className="textarea-label">
						<span>Motivo (opcional)</span>
						<Textarea
							rows={3}
							value={motivo}
							placeholder="Ex.: trancou a matrícula"
							onChange={(e) => setMotivo(e.target.value.slice(0, LIMITE_MOTIVO))}
						/>
						<small>
							{motivo.length} / {LIMITE_MOTIVO.toLocaleString("pt-BR")} · visível ao discente e à equipe
						</small>
					</label>
				)}
			</ConfirmDialog>
		</>
	);
}
