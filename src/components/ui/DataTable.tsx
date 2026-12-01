import type { ReactNode } from "react";
import { Pagination, Table, TableBody, TableCell, TableHead, TableRow } from "@mui/material";
import { Button } from "./Button";
import { Card } from "./Card";
import { Icon } from "./Icon";

export interface DataTableColumn<T> {
	key: string;
	header: ReactNode;
	render: (row: T) => ReactNode;
	className?: string;
	/** Cabeçalho apenas para leitores de tela (ex.: coluna de ações). */
	srOnlyHeader?: boolean;
}

interface DataTableProps<T> {
	columns: DataTableColumn<T>[];
	rows: T[];
	getRowKey: (row: T) => string | number;
	/** Total de registros (paginação no servidor); padrão = rows.length. */
	total?: number;
	page?: number;
	pageSize?: number;
	onPageChange?: (page: number) => void;
	tableClassName?: string;
	title?: ReactNode;
	loading?: boolean;
	onClearFilters?: () => void;
	/**
	 * No celular (até 520 px), mostra cada linha como cartão em vez da tabela, com as colunas
	 * indicadas (pela `key`, nesta ordem). A primeira vira o título do cartão; as de cabeçalho só
	 * para leitores de tela (ações) vão para o rodapé.
	 */
	cartoesNoCelular?: string[];
	/** Rótulos do total ("resultado"/"resultados" por padrão). */
	rotuloTotal?: [singular: string, plural: string];
}

/** Tabela do design: cabeçalho, linhas, estado "sem resultados" e paginação. Sem checkboxes. */
export function DataTable<T>({
	columns,
	rows,
	getRowKey,
	total,
	page = 1,
	pageSize = 10,
	onPageChange,
	tableClassName,
	title,
	loading = false,
	onClearFilters,
	cartoesNoCelular,
	rotuloTotal = ["resultado", "resultados"],
}: DataTableProps<T>) {
	const totalRegistros = total ?? rows.length;
	const colunasCartao = (cartoesNoCelular ?? [])
		.map((key) => columns.find((c) => c.key === key))
		.filter((c): c is DataTableColumn<T> => Boolean(c));
	const [tituloCartao, ...demais] = colunasCartao;
	// Ações vão para o rodapé do cartão: colunas com cabeçalho só para leitores de tela ou de chave "acao(oes)".
	const ehAcao = (c: DataTableColumn<T>) => Boolean(c.srOnlyHeader) || /^acao/.test(c.key);
	return (
		<Card className={`card table-card ${colunasCartao.length ? "com-cartoes" : ""}`}>
			{title && <div className="table-section-title">{title}</div>}
			<div className="table-scroll">
				<Table className={tableClassName}>
					<TableHead>
						<TableRow>
							{columns.map((coluna) => (
								<TableCell key={coluna.key}>
									{coluna.srOnlyHeader ? <span className="sr-only">{coluna.header}</span> : coluna.header}
								</TableCell>
							))}
						</TableRow>
					</TableHead>
					<TableBody>
						{rows.map((row) => (
							<TableRow key={getRowKey(row)}>
								{columns.map((coluna) => (
									<TableCell key={coluna.key} className={coluna.className}>
										{coluna.render(row)}
									</TableCell>
								))}
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			{colunasCartao.length > 0 && (
				<div className="data-cards">
					{rows.map((row) => (
						<div className="data-card" key={getRowKey(row)}>
							{tituloCartao && <div className="data-card-title">{tituloCartao.render(row)}</div>}
							{demais
								.filter((c) => !ehAcao(c))
								.map((c) => (
									<div className="data-card-field" key={c.key}>
										<span>{c.header}</span>
										<div>{c.render(row)}</div>
									</div>
								))}
							{demais
								.filter(ehAcao)
								.map((c) => (
									<div className="data-card-actions" key={c.key}>
										{c.render(row)}
									</div>
								))}
						</div>
					))}
				</div>
			)}
			{!loading && rows.length === 0 && (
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
				<span>
					{totalRegistros} {totalRegistros === 1 ? rotuloTotal[0] : rotuloTotal[1]}
				</span>
				<Pagination
					count={Math.max(1, Math.ceil(totalRegistros / pageSize))}
					page={page}
					onChange={(_, novaPagina) => onPageChange?.(novaPagina)}
					size="small"
					color="primary"
				/>
			</div>
		</Card>
	);
}
