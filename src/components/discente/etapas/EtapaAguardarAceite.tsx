import type { Convite } from "../../../types/convite";
import { dataBr } from "../../../utils/formatos";
import { Avatar, EmptyState, Icon, PlainButton, StatusChip, type StatusTone } from "../../ui";

interface EtapaAguardarAceiteProps {
	/** Convites de orientação do TCC, do mais recente para o mais antigo. */
	convites: Convite[];
	/** Abre o convite enviado (só o discente, com convite pendente). */
	onVerConvite?: () => void;
	/** Consulta da equipe: textos em terceira pessoa e sem ações. */
	somenteLeitura?: boolean;
}

type Situacao = "aceito" | "pendente" | "recusado";
const situacao = (c: Convite): Situacao => (c.aceito ? "aceito" : c.data_feedback ? "recusado" : "pendente");
const CHIP: Record<Situacao, [StatusTone, string]> = {
	aceito: ["success", "Aceito"],
	pendente: ["warning", "Pendente"],
	recusado: ["danger", "Recusado"],
};
const nomeDe = (c: Convite) => c.docente?.nome ?? c.codigo_docente;

/**
 * Passo "Aguardar aceite" (etapa 0 do stepper): histórico dos convites de orientação, com a
 * situação de cada um, as datas de envio e de resposta e as mensagens trocadas.
 */
export default function EtapaAguardarAceite({ convites, onVerConvite, somenteLeitura = false }: EtapaAguardarAceiteProps) {
	if (convites.length === 0) {
		return (
			<EmptyState
				icon="mail"
				title="Nenhum convite de orientação"
				text={
					somenteLeitura
						? "O discente ainda não enviou convite de orientação."
						: "Escolha um orientador e tema na etapa anterior para enviar o convite."
				}
			/>
		);
	}

	const atual = convites[0] as Convite;
	const sAtual = situacao(atual);

	return (
		<>
			<div className="status-card banca-membros">
				<div className="banca-membros-head">
					<h3>Convites de orientação</h3>
					<span>
						{convites.length === 1 ? "1 convite" : `${convites.length} convites`}
					</span>
				</div>
				{convites.map((c) => {
					const s = situacao(c);
					const [tom, rotulo] = CHIP[s];
					const enviado = `Convite enviado em ${dataBr(c.data_envio)}`;
					const quando =
						s === "pendente" ? enviado : `${enviado} · ${s === "aceito" ? "Aceito" : "Recusado"} em ${dataBr(c.data_feedback)}`;
					return (
						<div className="defense-person" key={`${c.codigo_docente}-${c.data_envio}`}>
							<Avatar nome={nomeDe(c)} size="small" />
							<div>
								<strong>{nomeDe(c)}</strong>
								<span>{quando}</span>
								{c.mensagem_envio && <small>Mensagem do convite: “{c.mensagem_envio}”</small>}
								{s !== "pendente" && c.mensagem_feedback && <small>Resposta: “{c.mensagem_feedback}”</small>}
							</div>
							<StatusChip type={tom}>{rotulo}</StatusChip>
						</div>
					);
				})}
			</div>

			{sAtual === "aceito" ? (
				<div className="readonly-box success-box">
					<Icon name="check_circle" />
					<span>
						{nomeDe(atual)} aceitou {somenteLeitura ? "a" : "sua"} orientação.
						{!somenteLeitura && " Continue para preencher tema, título e resumo."}
					</span>
				</div>
			) : sAtual === "pendente" ? (
				<>
					<div className="readonly-box warning-box">
						<Icon name="hourglass_top" />
						<span>
							{somenteLeitura
								? `Aguardando a resposta de ${nomeDe(atual)}.`
								: `Aguardando a resposta de ${nomeDe(atual)}. Você receberá a resposta aqui assim que o docente responder.`}
						</span>
					</div>
					{!somenteLeitura && onVerConvite && (
						<PlainButton className="text-link" onClick={onVerConvite}>
							Ver convite enviado
						</PlainButton>
					)}
				</>
			) : (
				<div className="readonly-box warning-box">
					<Icon name="info" />
					<span>
						{somenteLeitura
							? `${nomeDe(atual)} recusou o convite; o discente ainda não enviou um novo.`
							: `${nomeDe(atual)} recusou o convite. Volte à etapa anterior e escolha outro orientador.`}
					</span>
				</div>
			)}
		</>
	);
}
