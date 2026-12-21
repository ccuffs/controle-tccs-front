import { useMemo, useState, type ReactNode, useLayoutEffect } from "react";
import { Tooltip } from "@mui/material";
import type { DefesaAgendaPublica } from "../../types/dashboard";
import {
	Card,
	EmptyState,
	Icon,
	PageHeader,
	PlainButton,
	Select,
	TableToolbar,
} from "../ui";

const DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const TODAS = "__todas__";

/** Altura de uma linha de 30 minutos (a mesma da grade de disponibilidade). */
const LINHA = 57;
const DURACAO = 60;
/** Tooltip dentro da janela: vira para a esquerda/cima/baixo quando não cabe à direita (ex.: celular). */
const MODIFICADORES_TOOLTIP = [
	{ name: "flip", options: { boundary: "viewport", fallbackPlacements: ["left", "bottom", "top"] } },
	{ name: "preventOverflow", options: { boundary: "viewport", altAxis: true, padding: 8 } },
];

const dataLocal = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`);
const isoDe = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const minutos = (hora: string) => {
	const [h, m] = hora.split(":").map(Number);
	return (h ?? 0) * 60 + (m ?? 0);
};
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Segunda-feira da semana de uma data "AAAA-MM-DD". */
function inicioDaSemana(iso: string): string {
	const d = dataLocal(iso);
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
	return isoDe(d);
}

function rotuloSemana(datas: string[]): string {
	const primeira = dataLocal(datas[0] ?? "");
	const ultima = dataLocal(datas[datas.length - 1] ?? "");
	return primeira.getMonth() === ultima.getMonth()
		? `${primeira.getDate()}–${ultima.getDate()} de ${MESES[ultima.getMonth()]}`
		: `${primeira.getDate()} de ${MESES[primeira.getMonth()]} – ${ultima.getDate()} de ${MESES[ultima.getMonth()]}`;
}

interface Posicionada {
	defesa: DefesaAgendaPublica;
	inicio: number;
	faixa: number;
	faixas: number;
}

/**
 * Defesas simultâneas no mesmo dia ficam lado a lado: cada grupo de defesas que se sobrepõem
 * divide a largura da coluna em faixas.
 */
function posicionar(defesas: DefesaAgendaPublica[]): Posicionada[] {
	const ordenadas = defesas
		.map((defesa) => ({ defesa, inicio: minutos(defesa.hora), faixa: 0, faixas: 1 }))
		.sort((a, b) => a.inicio - b.inicio);
	let grupo: Posicionada[] = [];
	let fimGrupo = -1;
	const fechar = () => {
		const faixas = Math.max(1, ...grupo.map((p) => p.faixa + 1));
		grupo.forEach((p) => (p.faixas = faixas));
		grupo = [];
	};
	for (const atual of ordenadas) {
		if (atual.inicio >= fimGrupo) fechar();
		const ocupadas = new Set(grupo.filter((p) => p.inicio + DURACAO > atual.inicio).map((p) => p.faixa));
		while (ocupadas.has(atual.faixa)) atual.faixa += 1;
		grupo.push(atual);
		fimGrupo = Math.max(fimGrupo, atual.inicio + DURACAO);
	}
	fechar();
	return ordenadas;
}

function DetalhesDefesa({ defesa }: { defesa: DefesaAgendaPublica }) {
	const inicio = minutos(defesa.hora);
	return (
		<div className="agenda-tooltip-body">
			<span className="agenda-tooltip-head">
				{`${hhmm(inicio)}–${hhmm(inicio + DURACAO)} · ${defesa.fase_descricao}`}
			</span>
			<strong>{defesa.estudante || "Discente não informado"}</strong>
			<p>{defesa.titulo || "Título não informado"}</p>
			<dl>
				<dt>Orientador</dt>
				<dd>{defesa.orientador || "—"}</dd>
				<dt>Avaliadores</dt>
				<dd>{defesa.avaliadores.length ? defesa.avaliadores.join(", ") : "A definir"}</dd>
				<dt>Local</dt>
				<dd>{defesa.local || "A definir"}</dd>
			</dl>
		</div>
	);
}

interface GradeAgendaDefesasProps {
	defesas: DefesaAgendaPublica[];
	carregando: boolean;
	/** Fase filtrada ("" = todas). */
	fase: string;
	onFase: (fase: string) => void;
	descricao: string;
	/** Na barra de ferramentas, antes do total (ex.: seletor de período). */
	ferramentas?: ReactNode;
	textoVazio: string;
}

/**
 * Agenda de defesas em grade semanal (como a Disponibilidade para bancas). Só consulta: os cards
 * não abrem nada; ao passar o mouse (ou focar), mostram a banca. Usada pelo discente e pela
 * agenda pública (sem login).
 */
export default function GradeAgendaDefesas({
	defesas,
	carregando,
	fase,
	onFase,
	descricao,
	ferramentas,
	textoVazio,
}: GradeAgendaDefesasProps) {
	const [semana, setSemana] = useState(0);

	// Semanas com defesas: dias úteis, mais sábado/domingo só se houver defesa neles.
	const semanas = useMemo(() => {
		const inicios = [...new Set(defesas.map((d) => inicioDaSemana(d.data)))].sort();
		return inicios.map((segunda) => {
			const dias: string[] = [];
			for (let i = 0; i < 7; i++) {
				const d = dataLocal(segunda);
				d.setDate(d.getDate() + i);
				const iso = isoDe(d);
				if (i < 5 || defesas.some((x) => x.data === iso)) dias.push(iso);
			}
			return dias;
		});
	}, [defesas]);

	// Abre na semana de hoje ou na próxima com defesas (senão, na última). Antes do desenho (layout effect):
	// com useEffect, por um quadro aparecia a primeira semana e o rótulo pulava para a certa.
	useLayoutEffect(() => {
		const hoje = inicioDaSemana(isoDe(new Date()));
		const indice = semanas.findIndex((dias) => (dias[0] ?? "") >= hoje);
		setSemana(indice === -1 ? Math.max(0, semanas.length - 1) : indice);
	}, [semanas]);

	const datas = semanas[Math.min(semana, semanas.length - 1)] ?? [];

	// "Sua defesa" fica na legenda depois que aparece uma vez: trocar o filtro de fase não a tira e põe de volta.
	const [temSuaDefesa, setTemSuaDefesa] = useState(false);
	useLayoutEffect(() => {
		if (defesas.some((d) => d.propria)) setTemSuaDefesa(true);
	}, [defesas]);
	// Ao trocar o filtro, o total anterior fica até chegar o novo ("Carregando…" só na primeira carga).
	const [carregouUmaVez, setCarregouUmaVez] = useState(false);
	useLayoutEffect(() => {
		if (!carregando) setCarregouUmaVez(true);
	}, [carregando]);

	const porDia = useMemo(() => {
		const mapa = new Map<string, Posicionada[]>();
		for (const data of datas) mapa.set(data, posicionar(defesas.filter((d) => d.data === data)));
		return mapa;
	}, [datas, defesas]);

	// Só as meias horas com defesa na semana viram linhas: as vazias somem. Cada defesa ocupa as meias horas que
	// cobre (são seguidas), e a posição vertical vem da ordem da linha, não do horário absoluto.
	const linhasSemana = useMemo(() => {
		const ocupadas = new Set<number>();
		for (const data of datas) {
			for (const { inicio } of porDia.get(data) ?? []) {
				for (let s = inicio - (inicio % 30); s < inicio + DURACAO; s += 30) ocupadas.add(s);
			}
		}
		return [...ocupadas].sort((a, b) => a - b);
	}, [datas, porDia]);
	const indiceLinha = useMemo(() => new Map(linhasSemana.map((s, k) => [s, k])), [linhasSemana]);
	// Linhas que vêm depois de um salto de horário: recebem um traço em toda a largura da grade.
	const saltos = linhasSemana.flatMap((s, k) => (k > 0 && s - (linhasSemana[k - 1] ?? s) > 30 ? [k] : []));
	const topoDe = (minuto: number) => {
		const s = minuto - (minuto % 30);
		return (indiceLinha.get(s) ?? 0) * LINHA + ((minuto - s) / 30) * LINHA;
	};

	const hoje = isoDe(new Date());

	return (
		<>
			<PageHeader
				title="Agenda de defesas"
				description={descricao}
				action={
					// Enquanto carrega, o seletor já ocupa o lugar (setas desabilitadas, rótulo em branco): sem isso ele
					// surgia quando os dados chegavam e o cabeçalho crescia, empurrando a página.
					(carregando || semanas.length > 0) && (
						<div className="week-nav">
							<PlainButton onClick={() => setSemana((s) => Math.max(0, s - 1))} disabled={carregando || semana === 0} aria-label="Semana anterior">
								<Icon name="chevron_left" />
							</PlainButton>
							<strong>{datas.length > 0 ? rotuloSemana(datas) : "\u00a0"}</strong>
							<PlainButton
								onClick={() => setSemana((s) => Math.min(semanas.length - 1, s + 1))}
								disabled={carregando || semana >= semanas.length - 1}
								aria-label="Próxima semana"
							>
								<Icon name="chevron_right" />
							</PlainButton>
						</div>
					)
				}
			/>
			{/* Filtro de fase e legenda sempre visíveis numa barra só: antes a fase ficava atrás de um botão "Filtros" e
			    a legenda num cartão à parte, e a grade começava bem abaixo da dobra. */}
			<TableToolbar>
				{ferramentas}
				<Select
					className="agenda-fase"
					inputProps={{ "aria-label": "Fase" }}
					value={fase || TODAS}
					onChange={(e) => onFase(e.target.value === TODAS ? "" : e.target.value)}
				>
					<option value={TODAS}>Todas as fases</option>
					<option value="1">Projeto (TCC I)</option>
					<option value="2">TCC (TCC II)</option>
				</Select>
				<span className="agenda-legenda" aria-label="Legenda">
					<span>
						<i className="busy-swatch" />
						Defesa agendada
					</span>
					{temSuaDefesa && (
						<span>
							<i className="busy-swatch own" />
							Sua defesa
						</span>
					)}
				</span>
				<span className="agenda-total">
					{carregando && !carregouUmaVez ? "Carregando…" : `${defesas.length} ${defesas.length === 1 ? "defesa" : "defesas"} no período`}
				</span>
			</TableToolbar>
			{datas.length === 0 ? (
				<Card className="card">
					<EmptyState
						icon="event_busy"
						title={carregando ? "Carregando…" : "Nenhuma defesa agendada"}
						text={textoVazio}
					/>
				</Card>
			) : (
				<Card className="card calendar-card">
					<div className="calendar-grid agenda-grid" style={{ gridTemplateColumns: `70px repeat(${datas.length}, 1fr)` }}>
						<div className="corner">HORÁRIO</div>
						{datas.map((data) => {
							const d = dataLocal(data);
							const qtd = porDia.get(data)?.length ?? 0;
							return (
								<div className={`day-head ${data === hoje ? "selected" : ""}`} key={data}>
									{`${DIAS[d.getDay()]} ${d.getDate()}`}
									<span>{qtd === 0 ? "Sem defesas" : `${qtd} ${qtd === 1 ? "defesa" : "defesas"}`}</span>
								</div>
							);
						})}
						<div className="agenda-times">
							{linhasSemana.map((s, k) => (
								// Depois de um salto de horário (linhas vazias removidas), a linha leva um traço.
								<div className={`time-cell ${saltos.includes(k) ? "salto" : ""}`} key={s}>
									{hhmm(s)}
								</div>
							))}
						</div>
						{datas.map((data) => (
							<div className={`agenda-day ${data === hoje ? "hoje" : ""}`} key={data} style={{ height: linhasSemana.length * LINHA }}>
								{saltos.map((k) => (
									<i className="agenda-salto" key={k} style={{ top: k * LINHA }} aria-hidden="true" />
								))}
								{(porDia.get(data) ?? []).map(({ defesa, inicio, faixa, faixas }) => (
									<Tooltip
										key={defesa.chave}
										title={<DetalhesDefesa defesa={defesa} />}
										placement="right"
										arrow
										enterTouchDelay={0}
										slotProps={{
											tooltip: { className: "agenda-tooltip" },
											arrow: { className: "agenda-tooltip-arrow" },
											// A grade rola na horizontal: o limite é a janela, não o cartão da grade.
											popper: { modifiers: MODIFICADORES_TOOLTIP },
										}}
									>
										<div
											className={`slot busy defense agenda-defense ${defesa.propria ? "own" : ""} ${faixas > 1 ? "estreita" : ""}`}
											tabIndex={0}
											aria-label={`Defesa de ${defesa.estudante}, ${defesa.hora}. Orientador: ${defesa.orientador || "não informado"}. Avaliadores: ${defesa.avaliadores.join(", ") || "a definir"}.`}
											style={{
												top: topoDe(inicio) + 4,
												height: (DURACAO / 30) * LINHA - 8,
												left: `calc(${(faixa / faixas) * 100}% + 4px)`,
												width: `calc(${100 / faixas}% - 8px)`,
											}}
										>
											<span className="defense-slot-head">
												<Icon name="event" size={14} />
												{`${defesa.hora}–${hhmm(inicio + DURACAO)} · ${defesa.fase_label}`}
											</span>
											<strong>{defesa.estudante || "Discente não informado"}</strong>
											{defesa.titulo && <span className="defense-slot-title">{defesa.titulo}</span>}
											<span className="defense-slot-meta">{defesa.propria ? "Sua defesa" : defesa.local || "Local a definir"}</span>
										</div>
									</Tooltip>
								))}
							</div>
						))}
					</div>
				</Card>
			)}
		</>
	);
}
