import { useEffect, useMemo, useState } from "react";
import { Tooltip } from "@mui/material";
import { usePeriodo } from "../../contexts/PeriodoContext";
import visaoGeralService from "../../services/visao-geral-service";
import type { DefesaAgendaPublica } from "../../types/dashboard";
import { getErrorMessage } from "../../utils/apiError";
import {
	AdvancedFilters,
	AvisoPeriodoUnico,
	Card,
	EmptyState,
	FilterField,
	Icon,
	PageHeader,
	PlainButton,
	Select,
	Surface,
	TableToolbar,
	useNotice,
} from "../ui";

const DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const TODAS = "__todas__";

/** Altura de uma linha de 30 minutos (a mesma da grade de disponibilidade). */
const LINHA = 57;
const DURACAO = 60;
/** Faixa padrão da grade (13:30–22:00), ampliada se houver defesa fora dela. */
const INICIO_PADRAO = 13 * 60 + 30;
const FIM_PADRAO = 22 * 60;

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

/**
 * Agenda de defesas do curso para o discente, em grade semanal (como a Disponibilidade para
 * bancas). Só consulta: os cards não abrem nada; ao passar o mouse (ou focar), mostram a banca.
 */
export default function AgendaDefesas() {
	const notificar = useNotice();
	const { periodoEfetivo: periodo } = usePeriodo();
	const [defesas, setDefesas] = useState<DefesaAgendaPublica[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [fase, setFase] = useState("");
	const [filtrosAbertos, setFiltrosAbertos] = useState(false);
	const [semana, setSemana] = useState(0);

	useEffect(() => {
		if (!periodo) return;
		let ativo = true;
		setCarregando(true);
		visaoGeralService
			.agendaDefesas({ ano: periodo.ano, semestre: periodo.semestre, fase: fase || undefined })
			.then((r) => ativo && setDefesas(r.itens))
			.catch((e) => {
				if (!ativo) return;
				setDefesas([]);
				notificar(getErrorMessage(e, "Erro ao carregar a agenda de defesas"), "error");
			})
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [periodo?.ano, periodo?.semestre, fase, notificar]); // eslint-disable-line react-hooks/exhaustive-deps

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

	// Abre na semana de hoje ou na próxima com defesas (senão, na última).
	useEffect(() => {
		const hoje = inicioDaSemana(isoDe(new Date()));
		const indice = semanas.findIndex((dias) => (dias[0] ?? "") >= hoje);
		setSemana(indice === -1 ? Math.max(0, semanas.length - 1) : indice);
	}, [semanas]);

	const datas = semanas[Math.min(semana, semanas.length - 1)] ?? [];

	// Faixa de horários comum a todas as semanas (a grade não muda de altura ao trocar de semana).
	const { inicioGrade, linhas } = useMemo(() => {
		const inicios = defesas.map((d) => minutos(d.hora));
		const inicio = Math.min(INICIO_PADRAO, ...inicios.map((m) => m - (m % 30)));
		const fim = Math.max(FIM_PADRAO, ...inicios.map((m) => m + DURACAO));
		return { inicioGrade: inicio, linhas: Math.ceil((fim - inicio) / 30) };
	}, [defesas]);

	const porDia = useMemo(() => {
		const mapa = new Map<string, Posicionada[]>();
		for (const data of datas) mapa.set(data, posicionar(defesas.filter((d) => d.data === data)));
		return mapa;
	}, [datas, defesas]);

	const hoje = isoDe(new Date());

	return (
		<>
			<PageHeader
				title="Agenda de defesas"
				description="Defesas agendadas no curso. Passe o mouse (ou toque) sobre uma defesa para ver o orientador e a banca."
				action={
					semanas.length > 0 && (
						<div className="week-nav">
							<PlainButton onClick={() => setSemana((s) => Math.max(0, s - 1))} disabled={semana === 0} aria-label="Semana anterior">
								<Icon name="chevron_left" />
							</PlainButton>
							<strong>{rotuloSemana(datas)}</strong>
							<PlainButton
								onClick={() => setSemana((s) => Math.min(semanas.length - 1, s + 1))}
								disabled={semana >= semanas.length - 1}
								aria-label="Próxima semana"
							>
								<Icon name="chevron_right" />
							</PlainButton>
						</div>
					)
				}
			/>
			<AvisoPeriodoUnico />
			<TableToolbar filterCount={fase ? 1 : 0} filtersOpen={filtrosAbertos} onToggleFilters={() => setFiltrosAbertos((x) => !x)}>
				<span className="agenda-total">
					{carregando ? "Carregando…" : `${defesas.length} ${defesas.length === 1 ? "defesa" : "defesas"} no período`}
				</span>
			</TableToolbar>
			{filtrosAbertos && (
				<AdvancedFilters>
					<FilterField label="Fase">
						<Select value={fase || TODAS} onChange={(e) => setFase(e.target.value === TODAS ? "" : e.target.value)}>
							<option value={TODAS}>Todas as fases</option>
							<option value="1">Projeto (TCC I)</option>
							<option value="2">TCC (TCC II)</option>
						</Select>
					</FilterField>
				</AdvancedFilters>
			)}
			<Surface className="calendar-legend card">
				<span>
					<i className="busy-swatch" />
					Defesa agendada
				</span>
				{defesas.some((d) => d.propria) && (
					<span>
						<i className="busy-swatch own" />
						Sua defesa
					</span>
				)}
				<small>
					<Icon name="info" size={16} /> Passe o mouse para ver a banca
				</small>
			</Surface>
			{datas.length === 0 ? (
				<Card className="card">
					<EmptyState
						icon="event_busy"
						title={carregando ? "Carregando…" : "Nenhuma defesa agendada"}
						text="Não há defesas agendadas no curso para o período e a fase selecionados."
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
							{Array.from({ length: linhas }, (_, i) => (
								<div className="time-cell" key={i}>
									{hhmm(inicioGrade + i * 30)}
								</div>
							))}
						</div>
						{datas.map((data) => (
							<div className="agenda-day" key={data} style={{ height: linhas * LINHA }}>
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
												top: ((inicio - inicioGrade) / 30) * LINHA + 4,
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
