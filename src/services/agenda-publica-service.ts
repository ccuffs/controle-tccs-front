import axiosInstance from "../auth/axios";
import type { AgendaDefesasPublicaCurso } from "../types/dashboard";

/** Agenda de defesas de um curso, sem login (link público). Sem ano/semestre, o período atual. */
export function buscarAgendaPublica(idCurso: string, filtros: { ano?: string; semestre?: string; fase?: string }) {
	const params = new URLSearchParams();
	for (const [chave, valor] of Object.entries(filtros)) if (valor) params.set(chave, valor);
	const query = params.toString();
	return axiosInstance.get<AgendaDefesasPublicaCurso>(
		`/publico/agenda-defesas/${encodeURIComponent(idCurso)}${query ? `?${query}` : ""}`,
	);
}
