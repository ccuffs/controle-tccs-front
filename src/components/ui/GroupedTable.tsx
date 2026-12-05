import type { ReactNode } from "react";
import { Pagination, Table, TableBody, TableCell, TableHead, TableRow, useMediaQuery } from "@mui/material";
import { Button } from "./Button";
import { Card } from "./Card";
import { Icon } from "./Icon";

type Chave = string | number;

/** Subgrupo (2º nível, ex.: área do TCC) com as linhas que ele mescla. */
export interface GroupedTableSubgroup<T, S> {
	key: Chave;
	data: S;
	rows: T[];
}

/** Grupo (1º nível, ex.: docente) com seus subgrupos. */
export interface GroupedTableGroup<T, G, S> {
	key: Chave;
	data: G;
	subgroups: GroupedTableSubgroup<T, S>[];
}

interface ColunaBase {
	key: string;
	header: ReactNode;
	className?: string;
	/** Largura da coluna (estilo do cabeçalho). */
	width?: number | string;
}

/**
 * Coluna da tabela agrupada. `level` diz o que a célula mostra e o que ela mescla:
 * `group` = uma célula para todas as linhas do grupo; `subgroup` = uma para as linhas do subgrupo;
 * `row` = uma por linha. `actions` marca a coluna de ações (cabeçalho só para leitor de tela; no celular, à direita).
 */
export type GroupedTableColumn<T, G, S> = ColunaBase &
	(
		| { level: "group"; render: (grupo: GroupedTableGroup<T, G, S>) => ReactNode }
		| { level: "subgroup"; render: (subgrupo: GroupedTableSubgroup<T, S>, grupo: GroupedTableGroup<T, G, S>) => ReactNode }
		| {
				level: "row";
				render: (linha: T, subgrupo: GroupedTableSubgroup<T, S>, grupo: GroupedTableGroup<T, G, S>) => ReactNode;
				actions?: boolean;
		  }
	);

interface GroupedTableProps<T, G, S> {
	columns: GroupedTableColumn<T, G, S>[];
	/** Grupos da página atual (a paginação é por grupo: um grupo nunca é dividido entre páginas). */
	groups: GroupedTableGroup<T, G, S>[];
	getRowKey: (linha: T) => Chave;
	/** Total de grupos do resultado filtrado, para a paginação. */
	totalGroups: number;
	page?: number;
	/** Grupos por página. */
	pageSize?: number;
	onPageChange?: (pagina: number) => void;
	/** Texto do rodapé (ex.: "5 docentes · 13 temas"). */
	summary: ReactNode;
	loading?: boolean;
	onClearFilters?: () => void;
	tableClassName?: string;
}

const linhasDoGrupo = <T, G, S>(grupo: GroupedTableGroup<T, G, S>) =>
	grupo.subgroups.reduce((total, sub) => total + sub.rows.length, 0);

const ehAcoes = <T, G, S>(coluna: GroupedTableColumn<T, G, S>) => coluna.level === "row" && Boolean(coluna.actions);

/**
 * Tabela com células mescladas em três níveis (grupo → subgrupo → linha), como numa planilha.
 * Até 520 px vira cartões por grupo: cabeçalho com as colunas do grupo, uma seção por subgrupo
 * e, em cada seção, as linhas. Estado "sem resultados" e paginação iguais aos do `DataTable`.
 */
export function GroupedTable<T, G, S>({
	columns,
	groups,
	getRowKey,
	totalGroups,
	page = 1,
	pageSize = 8,
	onPageChange,
	summary,
	loading = false,
	onClearFilters,
	tableClassName = "",
}: GroupedTableProps<T, G, S>) {
	const celular = useMediaQuery("(max-width:520px)", { noSsr: true });
	const primeiraColunaDeLinha = columns.findIndex((c) => c.level === "row");

	// Divisória vertical das células mescladas: à direita das que vêm antes das colunas por linha, à esquerda das demais.
	const classeMescla = (indice: number) => (indice < primeiraColunaDeLinha ? "merge-right" : "merge-left");

	const tabela = (
		<div className="table-scroll">
			<Table className={`grouped-table ${tableClassName}`}>
				<TableHead>
					<TableRow>
						{columns.map((coluna) => (
							<TableCell key={coluna.key} style={coluna.width !== undefined ? { width: coluna.width } : undefined}>
								{ehAcoes(coluna) ? <span className="sr-only">{coluna.header}</span> : coluna.header}
							</TableCell>
						))}
					</TableRow>
				</TableHead>
				<TableBody>
					{groups.flatMap((grupo) => {
						const totalLinhas = linhasDoGrupo(grupo);
						return grupo.subgroups.flatMap((sub, iSub) =>
							sub.rows.map((linha, iLinha) => {
								const inicioGrupo = iSub === 0 && iLinha === 0;
								return (
									<TableRow key={getRowKey(linha)} className={inicioGrupo ? "group-start" : undefined}>
										{columns.map((coluna, indice) => {
											const classes = coluna.className ?? "";
											if (coluna.level === "group") {
												if (!inicioGrupo) return null;
												return (
													<TableCell
														key={coluna.key}
														rowSpan={totalLinhas}
														className={`grouped-cell group-cell ${classeMescla(indice)} ${classes}`}
													>
														{coluna.render(grupo)}
													</TableCell>
												);
											}
											if (coluna.level === "subgroup") {
												if (iLinha !== 0) return null;
												return (
													<TableCell
														key={coluna.key}
														rowSpan={sub.rows.length}
														className={`grouped-cell subgroup-cell ${classeMescla(indice)} ${classes}`}
													>
														{coluna.render(sub, grupo)}
													</TableCell>
												);
											}
											return (
												<TableCell key={coluna.key} className={`row-cell ${classes}`}>
													{coluna.render(linha, sub, grupo)}
												</TableCell>
											);
										})}
									</TableRow>
								);
							}),
						);
					})}
				</TableBody>
			</Table>
		</div>
	);

	const colunasGrupo = columns.filter((c) => c.level === "group");
	const colunasSubgrupo = columns.filter((c) => c.level === "subgroup");
	const colunasLinha = columns.filter((c) => c.level === "row");

	const cartoes = (
		<div className="grouped-cards">
			{groups.map((grupo) => (
				<section key={grupo.key} className="grouped-card">
					<header className="grouped-card-head">
						{colunasGrupo.map((coluna) => (
							<div key={coluna.key} className={`grouped-card-cell ${coluna.className ?? ""}`}>
								{coluna.level === "group" && coluna.render(grupo)}
							</div>
						))}
					</header>
					{grupo.subgroups.map((sub) => (
						<div key={sub.key} className="grouped-card-section">
							<div className="grouped-card-section-head">
								{colunasSubgrupo.map((coluna) => (
									<div key={coluna.key} className={`grouped-card-cell ${coluna.className ?? ""}`}>
										{coluna.level === "subgroup" && coluna.render(sub, grupo)}
									</div>
								))}
							</div>
							{sub.rows.map((linha) => (
								<div key={getRowKey(linha)} className="grouped-card-row">
									<div className="grouped-card-row-body">
										{colunasLinha
											.filter((coluna) => !ehAcoes(coluna))
											.map((coluna) => (
												<div key={coluna.key} className={`grouped-card-cell ${coluna.className ?? ""}`}>
													{coluna.level === "row" && coluna.render(linha, sub, grupo)}
												</div>
											))}
									</div>
									{colunasLinha.filter(ehAcoes).map((coluna) => (
										<div key={coluna.key} className="grouped-card-actions">
											{coluna.level === "row" && coluna.render(linha, sub, grupo)}
										</div>
									))}
								</div>
							))}
						</div>
					))}
				</section>
			))}
		</div>
	);

	return (
		<Card className="card table-card grouped-table-card">
			{celular ? cartoes : tabela}
			{!loading && groups.length === 0 && (
				<div className="table-no-results">
					<Icon name="search_off" size={30} />
					<strong>Nenhum resultado encontrado</strong>
					<span>Tente alterar a busca ou limpar os filtros aplicados.</span>
					{onClearFilters && (
						<Button variant="tertiary" onClick={onClearFilters}>
							Limpar filtros
						</Button>
					)}
				</div>
			)}
			<div className="pagination">
				<span>{summary}</span>
				<Pagination
					count={Math.max(1, Math.ceil(totalGroups / pageSize))}
					page={page}
					onChange={(_, novaPagina) => onPageChange?.(novaPagina)}
					size="small"
					color="primary"
				/>
			</div>
		</Card>
	);
}
