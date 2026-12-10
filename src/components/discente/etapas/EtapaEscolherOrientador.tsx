import type { Convite } from "../../../types/convite";
import { dataEvento, fraseConviteRecusado } from "../../../utils/formatos";
import { Avatar, Button, Icon, PlainButton, StatusChip } from "../../ui";
import CatalogoTemas from "../CatalogoTemas";
import type { TemaSugerido } from "../../../types/tema-tcc";

/** Orientador cadastrado no TCC sem convite (ex.: TCCs importados ou orientação registrada pela coordenação). */
export interface OrientacaoRegistrada {
	codigo: string;
	nome: string;
}

interface EtapaEscolherOrientadorProps {
	/** Convite de orientação mais recente da fase (pendente, aceito ou recusado). */
	convite: Convite | null;
	idCurso: number | null;
	/** Tema já informado no TCC (mostrado depois do aceite). */
	tema?: string;
	/** Abre o diálogo de convite; com código, o docente já vem selecionado. */
	onConvidar: (codigoDocente?: string, tema?: TemaSugerido) => void;
	onVerConvite: () => void;
	/** Consulta da equipe: só a situação do convite, sem catálogo nem botões. */
	somenteLeitura?: boolean;
	/** Consulta pela equipe (textos em terceira pessoa); sem isso, os textos falam com o discente. */
	equipe?: boolean;
	/** Orientador cadastrado sem convite aceito (prevalece sobre um convite pendente). */
	orientacao?: OrientacaoRegistrada | null;
}

/**
 * Passos "Escolher orientador e tema" e "Aguardar aceite" (etapa 0 do stepper).
 * Usa o mesmo catálogo da tela Temas disponíveis (curso vindo do TCC), o que também
 * corrige a lista antiga, que dependia de GET /usuarios/:id/cursos (inexistente na API).
 */
export default function EtapaEscolherOrientador({
	convite,
	idCurso,
	tema,
	onConvidar,
	onVerConvite,
	somenteLeitura = false,
	equipe = false,
	orientacao = null,
}: EtapaEscolherOrientadorProps) {
	const nome = convite?.docente?.nome ?? convite?.codigo_docente ?? "";
	const pendente = Boolean(convite && convite.data_feedback === null);
	const aceito = Boolean(convite?.aceito);
	const recusado = Boolean(convite && convite.data_feedback !== null && !convite.aceito);

	if (aceito) {
		return (
			<>
			<div className="readonly-box success-box">
				<Icon name="check_circle" />
				<span>
					{nome} aceitou {equipe ? "a" : "sua"} orientação{convite?.data_feedback ? ` em ${dataEvento(convite.data_feedback)}` : ""}
					{convite ? ` (convite enviado em ${dataEvento(convite.data_envio)})` : ""}.
					{!somenteLeitura && " Continue para preencher tema, título e resumo."}
				</span>
			</div>
			{tema?.trim() && (
				<div className="readonly-box">
					<Icon name="lightbulb" size={18} />
					<span>Tema: {tema}</span>
				</div>
			)}
			</>
		);
	}

	// Sem convite aceito, mas com orientador cadastrado no TCC: ele é o orientador (convite pendente fica sem efeito).
	if (orientacao) {
		return (
			<>
				<div className="readonly-box success-box" style={{ marginTop: 0 }}>
					<Icon name="check_circle" />
					<span>
						{orientacao.nome} {equipe ? "é o orientador deste TCC" : "é seu orientador neste TCC"}; a orientação foi registrada
						diretamente{convite ? "" : ", sem convite"}.
						{!somenteLeitura && " Continue para preencher tema, título e resumo."}
					</span>
				</div>
				{tema?.trim() && (
					<div className="readonly-box">
						<Icon name="lightbulb" size={18} />
						<span>Tema: {tema}</span>
					</div>
				)}
			</>
		);
	}

	// Convite pendente: a situação e o histórico ficam no passo "Aguardar aceite".
	if (pendente && convite) {
		return (
			<div className="status-card">
				<div className="person-line">
					<Avatar nome={nome} />
					<div>
						<strong>{nome}</strong>
						<span>Orientador {equipe ? "convidado" : "escolhido"} · convite enviado em {dataEvento(convite.data_envio)}</span>
					</div>
				</div>
				<StatusChip type="warning">Pendente</StatusChip>
				<p className="section-description" style={{ marginTop: 12 }}>
					Acompanhe a resposta no passo “Aguardar aceite”.
				</p>
				{!somenteLeitura && (
					<PlainButton className="text-link" onClick={onVerConvite}>
						Ver convite enviado
					</PlainButton>
				)}
			</div>
		);
	}

	if (somenteLeitura) {
		const semNovo = equipe ? "O discente não enviou um novo convite." : "Você não enviou um novo convite.";
		const semConvite = equipe ? "O discente não enviou convite de orientação." : "Você não enviou convite de orientação neste TCC.";
		return (
			<div className={`readonly-box ${recusado ? "warning-box" : ""}`} style={{ marginTop: 0 }}>
				<Icon name="info" />
				<span>
					{recusado
						? `${fraseConviteRecusado(nome, convite?.mensagem_feedback)}. ${semNovo}`
						: semConvite}
				</span>
			</div>
		);
	}

	return (
		<>
			{recusado && (
				<div className="readonly-box warning-box" style={{ marginBottom: 16 }}>
					<Icon name="info" />
					<span>
						{fraseConviteRecusado(nome, convite?.mensagem_feedback)}. Escolha outro orientador.
					</span>
				</div>
			)}
			<CatalogoTemas idCurso={idCurso} onConvidar={(codigo, temaEscolhido) => onConvidar(codigo, temaEscolhido)} />
			<div className="alternative-action">
				<span>O docente que você procura não tem tema cadastrado?</span>
				<Button variant="secondary" icon="send" onClick={() => onConvidar()}>
					Convidar orientador
				</Button>
			</div>
		</>
	);
}
