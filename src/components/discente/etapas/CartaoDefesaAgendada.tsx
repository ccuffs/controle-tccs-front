import type { ReactNode } from "react";

import { DateTile, Icon } from "../../ui";
import EditarLocalDefesa from "./EditarLocalDefesa";

/** "2026-12-07" → "Segunda-feira, 7 de dezembro". */
export const dataLonga = (iso: string) => {
	const texto = new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
	return texto.charAt(0).toUpperCase() + texto.slice(1);
};

interface CartaoDefesaAgendadaProps {
	/** data_defesa da fase: horário local gravado como UTC (ver utils/dataDefesa.ts). */
	iso: string;
	local?: string | null;
	/** Chip de situação ("Agendada", "Avaliada"...). */
	chip: ReactNode;
	onSalvarLocal?: (local: string) => Promise<boolean>;
	somenteLeitura?: boolean;
}

/**
 * Cartão da defesa agendada do discente (etapas "Agendar defesa" e "Defesa e resultado"): data, hora,
 * local, situação e "Editar local". Hora e local ficam em elementos próprios: o local (às vezes um link
 * longo) quebra em qualquer ponto sem empurrar o cartão; no celular, chip e botão descem para a linha de baixo.
 */
export default function CartaoDefesaAgendada({ iso, local, chip, onSalvarLocal, somenteLeitura }: CartaoDefesaAgendadaProps) {
	return (
		<div className="status-card defesa-agendada">
			<DateTile data={iso.slice(0, 10)} />
			<div>
				<strong>{dataLonga(iso)}</strong>
				<span>
					<span className="defesa-hora">
						<Icon name="schedule" size={14} />
						{iso.slice(11, 16)} ·
					</span>
					<span className="defesa-local">
						<Icon name="location_on" size={14} />
						{local || "Local a definir"}
					</span>
				</span>
			</div>
			{chip}
			<EditarLocalDefesa iso={iso} local={local} onSalvar={onSalvarLocal} somenteLeitura={somenteLeitura} />
		</div>
	);
}
