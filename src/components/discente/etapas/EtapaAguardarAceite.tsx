import { useState } from "react";
import type { Convite } from "../../../types/convite";
import { CONVITE_ENCERRADO_COORDENACAO, dataBr, fraseConviteRecusado } from "../../../utils/formatos";
import { Avatar, ConfirmDialog, EmptyState, Icon, PlainButton, StatusChip, type StatusTone } from "../../ui";
import type { OrientacaoRegistrada } from "./EtapaEscolherOrientador";

interface EtapaAguardarAceiteProps {
	/** Convites de orientação do TCC, do mais recente para o mais antigo. */
	convites: Convite[];
	/** Abre o convite enviado (só o discente, com convite pendente). */
	onVerConvite?: () => void;
	/** Cancela o convite pendente (só o discente); depois dele, o discente pode convidar outro docente. */
	onCancelarConvite?: (convite: Convite) => Promise<void>;
	/** Consulta (período anterior ou equipe): sem ações. */
	somenteLeitura?: boolean;
	/** Consulta pela equipe (textos em terceira pessoa); sem isso, os textos falam com o discente. */
	equipe?: boolean;
	/** Orientador cadastrado no TCC sem convite aceito: convites pendentes ficam sem efeito. */
	orientacao?: OrientacaoRegistrada | null;
}

// "encerrado": convite sem resposta encerrado pela coordenação (não é recusa do docente; o discente
// pode convidar o mesmo docente de novo).
type Situacao = "aceito" | "pendente" | "recusado" | "encerrado";
const situacao = (c: Convite): Situacao =>
	c.aceito
		? "aceito"
		: !c.data_feedback
			? "pendente"
			: c.mensagem_feedback === CONVITE_ENCERRADO_COORDENACAO
				? "encerrado"
				: "recusado";
const CHIP: Record<Situacao, [StatusTone, string]> = {
	aceito: ["success", "Aceito"],
	pendente: ["warning", "Pendente"],
	recusado: ["danger", "Recusado"],
	encerrado: ["neutral", "Encerrado"],
};
const nomeDe = (c: Convite) => c.docente?.nome ?? c.codigo_docente;

/**
 * Passo "Aguardar aceite" (etapa 0 do stepper): histórico dos convites de orientação, com a
 * situação de cada um, as datas de envio e de resposta e as mensagens trocadas.
 */
export default function EtapaAguardarAceite({
	convites,
	onVerConvite,
	onCancelarConvite,
	somenteLeitura = false,
	equipe = false,
	orientacao = null,
}: EtapaAguardarAceiteProps) {
	const [confirmarCancelamento, setConfirmarCancelamento] = useState(false);
	const [cancelando, setCancelando] = useState(false);

	if (convites.length === 0 && orientacao) {
		return (
			<div className="readonly-box success-box" style={{ marginTop: 0 }}>
				<Icon name="check_circle" />
				<span>
					Não houve convite de orientação: {orientacao.nome} foi registrado diretamente como orientador
					{equipe ? " deste TCC." : " do seu TCC."}
					{!somenteLeitura && " Continue para preencher tema, título e resumo."}
				</span>
			</div>
		);
	}

	if (convites.length === 0) {
		return (
			<EmptyState
				icon="mail"
				title="Nenhum convite de orientação"
				text={
					equipe
						? "O discente não enviou convite de orientação."
						: somenteLeitura
							? "Você não enviou convite de orientação neste TCC."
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
					// Orientação já definida: um convite ainda pendente não vale mais.
					const semEfeito = Boolean(orientacao) && s === "pendente";
					const [tom, rotulo] = semEfeito ? (["neutral", "Sem efeito"] as [StatusTone, string]) : CHIP[s];
					const enviado = `Convite enviado em ${dataBr(c.data_envio)}`;
					const quando =
						s === "pendente" ? enviado : `${enviado} · ${s === "aceito" ? "Aceito" : s === "encerrado" ? "Encerrado pela coordenação" : "Recusado"} em ${dataBr(c.data_feedback)}`;
					return (
						<div className="defense-person" key={`${c.codigo_docente}-${c.data_envio}`}>
							<Avatar nome={nomeDe(c)} size="small" />
							<div>
								<strong>{nomeDe(c)}</strong>
								<span>{quando}</span>
								{c.mensagem_envio && <small>Mensagem do convite: “{c.mensagem_envio}”</small>}
								{(s === "aceito" || s === "recusado") && c.mensagem_feedback && <small>Resposta: “{c.mensagem_feedback}”</small>}
								{semEfeito && <small>Sem efeito: orientação já definida com {orientacao?.nome}.</small>}
							</div>
							<StatusChip type={tom}>{rotulo}</StatusChip>
						</div>
					);
				})}
			</div>

			{orientacao && sAtual !== "aceito" ? (
				<div className="readonly-box success-box">
					<Icon name="check_circle" />
					<span>
						{orientacao.nome} {equipe ? "é o orientador deste TCC" : "é seu orientador"}; a orientação foi registrada diretamente.
						{!somenteLeitura && " Continue para preencher tema, título e resumo."}
					</span>
				</div>
			) : sAtual === "aceito" ? (
				<div className="readonly-box success-box">
					<Icon name="check_circle" />
					<span>
						{nomeDe(atual)} aceitou {equipe ? "a" : "sua"} orientação.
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
					{!somenteLeitura && (onVerConvite || onCancelarConvite) && (
						<div className="invite-actions">
							{onVerConvite && (
								<PlainButton className="text-link" onClick={onVerConvite}>
									Ver convite enviado
								</PlainButton>
							)}
							{onCancelarConvite && (
								<PlainButton className="text-link" onClick={() => setConfirmarCancelamento(true)}>
									Cancelar convite
								</PlainButton>
							)}
						</div>
					)}
					{onCancelarConvite && (
						<ConfirmDialog
							open={confirmarCancelamento}
							title="Cancelar convite"
							description={`Cancelar o convite de orientação enviado a ${nomeDe(atual)}? Você poderá escolher outro orientador e tema.`}
							confirmLabel="Cancelar convite"
							busy={cancelando}
							onConfirm={async () => {
								setCancelando(true);
								try {
									await onCancelarConvite(atual);
									setConfirmarCancelamento(false);
								} finally {
									setCancelando(false);
								}
							}}
							onClose={() => setConfirmarCancelamento(false)}
						/>
					)}
				</>
			) : (
				<div className="readonly-box warning-box">
					<Icon name="info" />
					<span>
						{somenteLeitura
							? `${fraseConviteRecusado(nomeDe(atual), atual.mensagem_feedback)}; ${equipe ? "o discente não enviou" : "você não enviou"} um novo convite.`
							: sAtual === "encerrado"
								? `${fraseConviteRecusado(nomeDe(atual), atual.mensagem_feedback)}. Volte à etapa anterior e convide outro docente (ou o mesmo, de novo).`
								: `${fraseConviteRecusado(nomeDe(atual), atual.mensagem_feedback)}. Volte à etapa anterior e escolha outro orientador.`}
					</span>
				</div>
			)}
		</>
	);
}
