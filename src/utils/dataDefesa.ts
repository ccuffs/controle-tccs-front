import { agoraParede, horarioPassou } from "./prazos";

/**
 * Convenção de `defesa.data_defesa`: o horário local da defesa é gravado como se
 * fosse UTC (ex.: defesa às 14:00 → "…T14:00:00.000Z"). É o formato usado pelo
 * agendamento do discente, pela API (ata, declarações, dashboard) e pelas telas novas.
 */

const dois = (n: number) => String(n).padStart(2, "0");

/** Valor da API → Date local com o mesmo dia e horário (para componentes de data/hora). */
export function dataDefesaParaLocal(valor: string | Date): Date {
	const d = new Date(valor);
	return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes());
}

/** Date local escolhida na tela → valor para a API, mantendo o horário digitado. */
export function dataDefesaParaApi(data: Date): string {
	return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}T${dois(data.getHours())}:${dois(data.getMinutes())}:00.000Z`;
}

interface HorarioGrade {
	data_defesa: string;
	hora_defesa: string;
	disponivel?: boolean;
}

/**
 * Horários em comum entre as grades de disponibilidade (a primeira é a base), agrupados por data
 * e ordenados. Descarta os que já passaram (dias anteriores a hoje e, hoje, as horas já passadas),
 * pela hora de parede de Chapecó: a API recusa agendar no passado fora da coordenação.
 */
export function horariosEmComum(grades: (HorarioGrade[] | undefined)[], agora = agoraParede()): Record<string, string[]> {
	const chave = (d: string, h: string) => `${d}|${h}`;
	const livres = grades.map(
		(g) => new Set((g ?? []).filter((d) => d.disponivel !== false && d.data_defesa && d.hora_defesa).map((d) => chave(d.data_defesa, d.hora_defesa))),
	);
	const porData: Record<string, string[]> = {};
	for (const d of grades[0] ?? []) {
		if (!d.data_defesa || !d.hora_defesa || horarioPassou(d.data_defesa, d.hora_defesa, agora)) continue;
		if (!livres.every((s) => s.has(chave(d.data_defesa, d.hora_defesa)))) continue;
		const lista = (porData[d.data_defesa] ??= []);
		if (!lista.includes(d.hora_defesa)) lista.push(d.hora_defesa);
	}
	Object.values(porData).forEach((l) => l.sort());
	return porData;
}
