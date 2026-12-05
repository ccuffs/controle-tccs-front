import { baixarArquivo } from "../utils/baixarArquivo";
import { montarQuery, type FiltrosPainel } from "./visao-geral-service";

/** Relatórios em planilha (CSV) com os filtros da Visão geral (período, curso e fase). */
export type Relatorio = "orientacoes" | "defesas" | "docentes";

export const RELATORIOS: { id: Relatorio; rotulo: string; descricao: string }[] = [
	{ id: "orientacoes", rotulo: "Acompanhamento das orientações", descricao: "Um TCC por linha: etapa, orientador, pendências e atrasos" },
	{ id: "defesas", rotulo: "Defesas do período", descricao: "Data, banca, local, situação e nota média" },
	{ id: "docentes", rotulo: "Orientandos e bancas por docente", descricao: "Quantidade de orientandos e de bancas aceitas" },
];

export function baixarRelatorio(relatorio: Relatorio, filtros: FiltrosPainel): Promise<void> {
	const periodo = filtros.ano && filtros.semestre ? `-${filtros.ano}-${filtros.semestre}` : "";
	const base = { ano: filtros.ano, semestre: filtros.semestre, id_curso: filtros.id_curso, fase: filtros.fase };
	switch (relatorio) {
		case "orientacoes":
			return baixarArquivo(
				`/orientacoes/acompanhamento?${montarQuery(base, { formato: "csv" })}`,
				`orientacoes${periodo}.csv`,
				"Não foi possível exportar o acompanhamento.",
			);
		case "defesas":
			return baixarArquivo(
				`/dashboard/defesas-agendadas?${montarQuery(base, { formato: "csv", incluir_historico: true })}`,
				`defesas${periodo}.csv`,
				"Não foi possível exportar as defesas.",
			);
		case "docentes":
			return baixarArquivo(
				`/dashboard/orientandos-por-docente?${montarQuery(base, { formato: "csv" })}`,
				`docentes${periodo}.csv`,
				"Não foi possível exportar os docentes.",
			);
	}
}
