import axiosInstance from "../auth/axios";
import type { ContagemNotificacoes, Notificacao, ResultadoLembrete } from "../types/notificacao";
import { montarQuery, type FiltrosPainel } from "./visao-geral-service";
import { getErrorMessage } from "../utils/apiError";

/** Notificações do próprio usuário (sino do topo e página Notificações). */

export function contarNotificacoes(): Promise<ContagemNotificacoes> {
	return axiosInstance.get<ContagemNotificacoes>("/notificacoes/contagem");
}

export async function listarNotificacoes(limite = 30, somenteNaoLidas = false): Promise<Notificacao[]> {
	try {
		const params: Record<string, string | number> = { limite };
		if (somenteNaoLidas) params.nao_lidas = "true";
		const r = await axiosInstance.get<{ notificacoes: Notificacao[] }>("/notificacoes", { params });
		return r?.notificacoes ?? [];
	} catch (error) {
		throw new Error(getErrorMessage(error, "Erro ao carregar as notificações"));
	}
}

export async function marcarNotificacaoLida(id: number): Promise<void> {
	await axiosInstance.put(`/notificacoes/${id}/lida`);
}

export async function marcarTodasLidas(): Promise<void> {
	try {
		await axiosInstance.put("/notificacoes/lidas");
	} catch (error) {
		throw new Error(getErrorMessage(error, "Não foi possível marcar as notificações como lidas"));
	}
}

/** Lembrete da coordenação aos docentes sem disponibilidade (todos ou os códigos informados). */
export async function lembrarDocentesSemDisponibilidade(filtros: FiltrosPainel, codigos?: string[]): Promise<ResultadoLembrete> {
	try {
		return await axiosInstance.post<ResultadoLembrete>(
			`/dashboard/docentes-sem-disponibilidade-banca/lembrar?${montarQuery(filtros)}`,
			codigos ? { codigos } : {},
		);
	} catch (error) {
		throw new Error(getErrorMessage(error, "Não foi possível enviar o lembrete"));
	}
}

/** Lembrete da coordenação aos discentes sem convite de banca (todos ou as matrículas informadas). */
export async function lembrarEstudantesSemConviteBanca(filtros: FiltrosPainel, matriculas?: string[]): Promise<ResultadoLembrete> {
	try {
		return await axiosInstance.post<ResultadoLembrete>(
			`/dashboard/estudantes-sem-convite-banca/lembrar?${montarQuery(filtros)}`,
			matriculas ? { matriculas } : {},
		);
	} catch (error) {
		throw new Error(getErrorMessage(error, "Não foi possível enviar o lembrete"));
	}
}

/** Frase do resultado do lembrete: enviados, sem acesso ao sistema e já lembrados nas últimas 20 h. */
export function textoLembrete(r: ResultadoLembrete, pessoas: [string, string]): string {
	const [um, varios] = pessoas;
	const partes: string[] = [];
	partes.push(r.enviados > 0 ? `Lembrete enviado a ${r.enviados} ${r.enviados === 1 ? um : varios}.` : "Nenhum lembrete novo enviado.");
	if (r.ja_lembrados > 0) partes.push(`${r.ja_lembrados} já ${r.ja_lembrados === 1 ? "tinha sido lembrado" : "tinham sido lembrados"} nas últimas 20 h.`);
	if (r.sem_acesso > 0) partes.push(`${r.sem_acesso} ainda não ${r.sem_acesso === 1 ? "acessou" : "acessaram"} o sistema e não ${r.sem_acesso === 1 ? "recebe" : "recebem"} o aviso.`);
	return partes.join(" ");
}
