const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_TITULO = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/**
 * "2026-06-18" → "18/06/2026". Só para datas puras (prazos, períodos) e para a data da defesa (hora de
 * parede gravada como UTC): corta o ISO sem converter. Para carimbos de evento (envio, resposta,
 * criação), use `dataEvento`.
 */
export function dataBr(iso: string | null | undefined): string {
	if (!iso) return "—";
	const [ano, mes, dia] = iso.slice(0, 10).split("-");
	return ano && mes && dia ? `${dia}/${mes}/${ano}` : iso;
}

const FORMATO_DATA_CHAPECO = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

/** Carimbo de evento (timestamptz) → "dd/mm/aaaa" no fuso de Chapecó: 22 h de 09/12 continua 09/12. */
export function dataEvento(iso: string | null | undefined): string {
	if (!iso) return "—";
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? "—" : FORMATO_DATA_CHAPECO.format(d);
}

/** "2026-06-20" → "20 jun". */
export function diaMes(iso: string | null | undefined): string {
	if (!iso) return "—";
	const [, mes, dia] = iso.slice(0, 10).split("-");
	return `${Number(dia)} ${MESES_CURTOS[Number(mes) - 1] ?? ""}`.trim();
}

/** "2026-06" → "Jun". */
export function mesCurto(chave: string): string {
	return MESES_TITULO[Number(chave.slice(5, 7)) - 1] ?? chave;
}

/** Primeiro e último nome ("Andrei De Almeida Sampaio Braga" → "Andrei Braga"). */
export function nomeCurto(nome: string): string {
	const partes = nome.trim().split(/\s+/);
	return partes.length <= 2 ? nome.trim() : `${partes[0]} ${partes[partes.length - 1]}`;
}

/** Número com sinal: 12 → "+12", -3 → "−3". */
export function comSinal(valor: number, casas = 0): string {
	const texto = Math.abs(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
	return `${valor < 0 ? "−" : "+"}${texto}`;
}

export function percentual(valor: number): string {
	return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;
}

/** Mensagem gravada pela API quando a coordenação remove a orientação principal (convite passa a recusado). */
export const ORIENTACAO_REMOVIDA = "Orientação removida pelo professor do CCR";

/** Motivo gravado quando a coordenação encerra um convite que ficou sem resposta (Visão geral). */
export const CONVITE_ENCERRADO_COORDENACAO = "Encerrado pela coordenação";

/** Motivo gravado (API: common/desistencia.ts) nos convites de banca encerrados pela desistência do TCC. */
export const CONVITE_ENCERRADO_DESISTENCIA = "Convite encerrado: discente desistiu do TCC";

/** Situação do convite. "encerrado": pela coordenação ou pela desistência do TCC (não é recusa do docente). */
export type SituacaoConvite = "aceito" | "pendente" | "recusado" | "encerrado";

interface ConviteResposta {
	aceito: boolean;
	data_feedback: string | null;
	mensagem_feedback?: string | null;
}

export function situacaoConvite(c: ConviteResposta): SituacaoConvite {
	if (c.aceito) return "aceito";
	if (!c.data_feedback) return "pendente";
	return motivoEncerramento(c) ? "encerrado" : "recusado";
}

/** "pela coordenação" / "pela desistência do TCC" para convites encerrados; null nos demais. */
export function motivoEncerramento(c: Pick<ConviteResposta, "mensagem_feedback">): string | null {
	if (c.mensagem_feedback === CONVITE_ENCERRADO_COORDENACAO) return "pela coordenação";
	if (c.mensagem_feedback === CONVITE_ENCERRADO_DESISTENCIA) return "pela desistência do TCC";
	return null;
}

/** Frase do convite de orientação recusado: recusa do docente ou remoção da orientação pela coordenação. */
export function fraseConviteRecusado(nome: string, mensagemFeedback?: string | null): string {
	if (mensagemFeedback === ORIENTACAO_REMOVIDA) return `A coordenação removeu a orientação de ${nome}`;
	if (mensagemFeedback === CONVITE_ENCERRADO_COORDENACAO) return `A coordenação encerrou o convite para ${nome}, que ficou sem resposta`;
	if (mensagemFeedback === CONVITE_ENCERRADO_DESISTENCIA) return `O convite para ${nome} foi encerrado pela desistência do TCC`;
	return `${nome} recusou o convite${mensagemFeedback ? `: “${mensagemFeedback}”` : ""}`;
}
