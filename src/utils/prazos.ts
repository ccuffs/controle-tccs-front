import type { MarcoPrazo, PrazoTcc } from "../types/calendario";
import { dataBr } from "./formatos";

/**
 * Marcos (etapas com prazo) de cada fase, na ordem da jornada. Espelho de
 * src/common/prazos-tcc.ts da API: os prazos só sinalizam atraso, sem bloquear nada.
 */
export const MARCOS_POR_FASE: Record<1 | 2, { marco: MarcoPrazo; rotulo: string }[]> = {
	1: [
		{ marco: "CONVITE_ORIENTADOR", rotulo: "Convite ao orientador" },
		{ marco: "TEMA_TITULO_RESUMO", rotulo: "Tema, título e resumo" },
		{ marco: "CONVITE_BANCA", rotulo: "Convite da banca do projeto" },
		{ marco: "AGENDAMENTO_DEFESA", rotulo: "Agendamento da defesa do projeto" },
		{ marco: "ENTREGA_FINAL", rotulo: "Entrega da versão final do projeto" },
	],
	2: [
		{ marco: "SEMINARIO", rotulo: "Seminário de andamento" },
		{ marco: "CONVITE_BANCA", rotulo: "Convite da banca final" },
		{ marco: "AGENDAMENTO_DEFESA", rotulo: "Agendamento da defesa final" },
		{ marco: "ENTREGA_FINAL", rotulo: "Entrega da versão final do TCC" },
	],
};

export function marcosDaFase(fase: number) {
	return MARCOS_POR_FASE[fase === 2 ? 2 : 1];
}

export function rotuloMarco(fase: number, marco: string): string {
	return marcosDaFase(fase).find((m) => m.marco === marco)?.rotulo ?? marco;
}

/** Hoje (AAAA-MM-DD) no fuso de Chapecó, para comparar com prazos e períodos. */
export function hojeIso(agora = new Date()): string {
	return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

/**
 * Agora como hora de parede de Chapecó, "AAAA-MM-DDTHH:MM". Os horários de defesa e de
 * disponibilidade são hora de parede gravada como UTC (ver utils/dataDefesa.ts): compare
 * `${data}T${hora}` com este valor. Espelho de src/common/prazos-tcc.ts da API.
 */
export function agoraParede(agora = new Date()): string {
	const partes = Object.fromEntries(
		new Intl.DateTimeFormat("en-CA", {
			timeZone: "America/Sao_Paulo",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			hourCycle: "h23",
		})
			.formatToParts(agora)
			.map((p) => [p.type, p.value]),
	);
	return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`;
}

/** Data (AAAA-MM-DD) e hora (HH:MM ou HH:MM:SS) de defesa que já passaram. */
export function horarioPassou(data: string, hora: string, agora = agoraParede()): boolean {
	return `${data.slice(0, 10)}T${hora.slice(0, 5)}` < agora;
}

/** "Atrasado: Convite da banca do projeto (prazo 06/11/2026)" ou "Atrasado: 2 etapas". */
export function textoAtrasos(atrasos: PrazoTcc[] | undefined): string {
	if (!atrasos?.length) return "";
	const [primeiro] = atrasos;
	return atrasos.length === 1 && primeiro
		? `Atrasado: ${primeiro.rotulo} (prazo ${dataBr(primeiro.data_limite)})`
		: `Atrasado: ${atrasos.length} etapas`;
}

/** Lista das etapas atrasadas, uma por linha (para o title do chip). */
export function detalheAtrasos(atrasos: PrazoTcc[] | undefined): string {
	return (atrasos ?? []).map((a) => `${a.rotulo}: prazo ${dataBr(a.data_limite)}`).join("\n");
}
