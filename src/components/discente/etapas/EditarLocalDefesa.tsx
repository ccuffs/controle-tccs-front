import { useState } from "react";

import { horarioPassou } from "../../../utils/prazos";
import { Button, Input, ModalDialog } from "../../ui";

interface EditarLocalDefesaProps {
	/** data_defesa da fase: horário local gravado como UTC (ver utils/dataDefesa.ts). */
	iso: string;
	local?: string | null;
	/** Grava o local; devolve se gravou. Sem ele (ou em consulta), nada é exibido. */
	onSalvar?: (local: string) => Promise<boolean>;
	somenteLeitura?: boolean;
}

/**
 * Botão "Editar local" do cartão da defesa agendada, com o diálogo de edição. O discente altera o
 * local até a data e hora da defesa (a API recusa depois disso).
 */
export default function EditarLocalDefesa({ iso, local, onSalvar, somenteLeitura = false }: EditarLocalDefesaProps) {
	const [aberto, setAberto] = useState(false);
	const [valor, setValor] = useState("");
	const [salvando, setSalvando] = useState(false);

	if (somenteLeitura || !onSalvar || horarioPassou(iso.slice(0, 10), iso.slice(11, 16))) return null;

	const salvar = async () => {
		setSalvando(true);
		const ok = await onSalvar(valor);
		setSalvando(false);
		if (ok) setAberto(false);
	};

	return (
		<>
			<Button
				variant="secondary"
				icon="edit"
				onClick={() => {
					setValor(local ?? "");
					setAberto(true);
				}}
			>
				Editar local
			</Button>
			<ModalDialog
				open={aberto}
				onClose={() => !salvando && setAberto(false)}
				icon="location_on"
				title="Local da defesa"
				description="Informe a sala ou o link da videoconferência. O orientador e a banca são avisados da alteração."
				actions={
					<>
						<Button variant="secondary" onClick={() => setAberto(false)} disabled={salvando}>
							Cancelar
						</Button>
						<Button icon="save" onClick={() => void salvar()} disabled={salvando}>
							{salvando ? "Salvando…" : "Salvar"}
						</Button>
					</>
				}
			>
				<div className="form-grid dialog-form" style={{ marginTop: 16 }}>
					<label className="full">
						<span>Local</span>
						<Input value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Sala ou link da videoconferência" maxLength={255} />
					</label>
				</div>
			</ModalDialog>
		</>
	);
}
