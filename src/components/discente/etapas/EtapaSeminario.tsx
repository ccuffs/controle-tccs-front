import { LIMITES_TEXTO } from "../../../utils/limites-texto";
import { Icon, Textarea } from "../../ui";

interface EtapaSeminarioProps {
	texto: string;
	onChange: (valor: string) => void;
	/** O TCC II só avança depois da aprovação do projeto (TCC I). */
	projetoAprovado: boolean;
	/** Consulta da equipe: texto só de leitura. */
	somenteLeitura?: boolean;
}

/** Passo "Seminário de andamento" (etapa 6 do stepper, só no TCC II). */
export default function EtapaSeminario({ texto, onChange, projetoAprovado, somenteLeitura = false }: EtapaSeminarioProps) {
	const preenchido = texto.trim().length > 0;
	return (
		<>
			{projetoAprovado ? (
				<div className="readonly-box success-box" style={{ marginTop: 0 }}>
					<Icon name="verified" />
					<span>Projeto aprovado no TCC I.{!somenteLeitura && " Registre agora o andamento do trabalho."}</span>
				</div>
			) : (
				<div className="readonly-box warning-box" style={{ marginTop: 0 }}>
					<Icon name="info" />
					<span>
						{somenteLeitura
							? "O projeto não consta como aprovado; o TCC II só avança depois da aprovação."
							: "O projeto ainda não consta como aprovado. Você pode escrever e salvar o seminário, mas só poderá continuar depois da aprovação."}
					</span>
				</div>
			)}
			<div className="form-stack">
				<label>
					<span>Seminário de andamento</span>
					<Textarea
						rows={10}
						value={texto}
						onChange={(e) => onChange(e.target.value.slice(0, LIMITES_TEXTO.seminario_andamento))}
						placeholder={
							somenteLeitura
								? "Não preenchido"
								: "Descreva as atividades realizadas, a metodologia aplicada, os resultados parciais e os próximos passos..."
						}
						slotProps={somenteLeitura ? { htmlInput: { readOnly: true } } : undefined}
					/>
				</label>
				<span className="autosave" style={{ color: preenchido ? "var(--success-fg)" : "var(--muted)" }}>
					<Icon name={preenchido ? "task_alt" : "edit_note"} size={16} />
					{somenteLeitura
						? preenchido
							? "Seminário preenchido."
							: "Seminário ainda não preenchido."
						: preenchido
						? projetoAprovado
							? "Seminário preenchido. Continue para convidar a banca final."
							: "Seminário preenchido. Salve para não perder o texto."
						: "Você pode salvar um rascunho e continuar depois."}
				</span>
			</div>
		</>
	);
}
