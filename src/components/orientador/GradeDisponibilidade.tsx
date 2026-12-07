import { forwardRef, useEffect, useMemo, useState, type CSSProperties } from "react";
import { useBlocker, useNavigate } from "react-router";
import { useVoltar } from "../../hooks/useVoltar";
import { useAuth } from "../../contexts/AuthContext";
import { usePeriodo, usePeriodoUnico } from "../../contexts/PeriodoContext";
import { usePerfilAtual } from "../../hooks/usePerfilAtual";
import { useCursosCoordenacao } from "../../hooks/useCursosCoordenacao";
import { abrirAta, cancelarDefesa } from "../../services/defesas-acoes";
import { getErrorMessage } from "../../utils/apiError";
import { dataBr } from "../../utils/formatos";
import AgendamentoDialog from "../defesas/AgendamentoDialog";
import HistoricoDefesa from "../defesas/HistoricoDefesa";
import { getBancaPorCurso } from "../../services/banca-curso-service";
import { getOrientadoresPorCurso } from "../../services/orientadores-service";
import { useGerenciarDisponibilidadeBanca, type GerenciarDisponibilidadeHandle } from "../../hooks/useGerenciarDisponibilidadeBanca";
import { addMinutesToTime, slotPassado } from "../../controllers/disponibilidade-banca-controller";
import { hojeIso } from "../../utils/prazos";
import type { DefesaAgenda } from "../../types/dashboard";
import DefenseDetailDrawer from "../defesas/DefenseDetailDrawer";
import {
	AdvancedFilters,
	Button,
	Card,
	ConfirmDialog,
	EmptyState,
	FilterField,
	Icon,
	ModalDialog,
	PageHeader,
	PlainButton,
	SaveBar,
	Select,
	Surface,
	TableToolbar,
	useNotice,
} from "../ui";

interface CursoOpcao {
	id: number | string;
	nome?: string | null;
}

const DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const dataLocal = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`);

const PROPRIA = "__propria__";

/** "HH:MM" ou "HH:MM:SS" → "HH:MM:SS" (formato dos horários da grade). */
const horaCompleta = (hora: string) => (hora.length === 5 ? `${hora}:00` : hora);

interface DocenteCurso {
	codigo: string;
	nome: string;
	papeis: string;
}

/** Orientadores e bancas do curso, sem repetir quem é as duas coisas. */
async function docentesDoCurso(idCurso: number): Promise<DocenteCurso[]> {
	const [orientadores, banca] = await Promise.all([getOrientadoresPorCurso(idCurso), getBancaPorCurso(idCurso)]);
	const mapa = new Map<string, { nome: string; orientador: boolean; banca: boolean }>();
	for (const [lista, papel] of [
		[orientadores, "orientador"],
		[banca, "banca"],
	] as const) {
		for (const v of lista) {
			const atual = mapa.get(v.codigo_docente) ?? { nome: v.docente?.nome || v.codigo_docente, orientador: false, banca: false };
			atual[papel] = true;
			mapa.set(v.codigo_docente, atual);
		}
	}
	return [...mapa.entries()]
		.map(([codigo, d]) => ({ codigo, nome: d.nome, papeis: d.orientador ? "Orientador" : "Banca" }))
		.sort((a, b) => a.nome.localeCompare(b.nome, "pt", { sensitivity: "base" }));
}

/** Papel de um docente na defesa (para a grade de quem é consultado). */
const papelNaDefesa = (defesa: DefesaAgenda, codigo: string | null) =>
	codigo ? defesa.membros.find((m) => m.codigo === codigo)?.papel : defesa.papel_docente === "orientador" ? "orientador" : "banca";

/** Segunda-feira da semana de uma data "AAAA-MM-DD". */
function inicioDaSemana(iso: string): string {
	const d = dataLocal(iso);
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
	return d.toISOString().slice(0, 10);
}

function rotuloSemana(datas: string[]): string {
	const primeira = dataLocal(datas[0] ?? "");
	const ultima = dataLocal(datas[datas.length - 1] ?? "");
	return primeira.getMonth() === ultima.getMonth()
		? `${primeira.getDate()}–${ultima.getDate()} de ${MESES[ultima.getMonth()]}`
		: `${primeira.getDate()} de ${MESES[primeira.getMonth()]} – ${ultima.getDate()} de ${MESES[ultima.getMonth()]}`;
}

/**
 * Grade semanal de disponibilidade (imagem dispnibilidade_orientador.png).
 * Reaproveita o hook da tela anterior (dados, bloqueios por defesa e sincronização).
 * Ano e semestre vêm do período do topo. Sair com alterações não salvas pede confirmação.
 */
const GradeDisponibilidade = forwardRef<GerenciarDisponibilidadeHandle>(function GradeDisponibilidade(_, ref) {
	const notificar = useNotice();
	const voltar = useVoltar();
	const { periodoEfetivo: selecionado } = usePeriodo();
	usePeriodoUnico();
	const perfil = usePerfilAtual();
	const navigate = useNavigate();
	// Coordenador e Administrador: grade de qualquer docente do curso (só consulta); as defesas
	// abertas no painel podem ser editadas, como na tela Defesas.
	const modoCoordenacao = perfil === "coordenacao" || perfil === "administracao";
	const { cursos: cursosCoordenacao } = useCursosCoordenacao();
	const opcoesCoordenacao = useMemo(
		() => (modoCoordenacao ? { cursos: cursosCoordenacao } : undefined),
		[modoCoordenacao, cursosCoordenacao],
	);
	const h = useGerenciarDisponibilidadeBanca(ref, opcoesCoordenacao);
	const { usuario } = useAuth();
	// Consultar a grade dos demais orientadores e bancas do curso: perfil Orientador e coordenação.
	const podeConsultar = perfil === "orientador" || modoCoordenacao;
	const [editar, setEditar] = useState<DefesaAgenda | null>(null);
	const [cancelar, setCancelar] = useState<DefesaAgenda | null>(null);
	const [cancelando, setCancelando] = useState(false);
	const [docentes, setDocentes] = useState<DocenteCurso[]>([]);
	const [semana, setSemana] = useState(0);
	const [filtrosAbertos, setFiltrosAbertos] = useState(false);
	const [defesaAberta, setDefesaAberta] = useState<DefesaAgenda | null>(null);

	// Ano/semestre seguem o seletor de período do topo.
	useEffect(() => {
		if (!selecionado) return;
		h.setAno(selecionado.ano);
		h.setSemestre(selecionado.semestre);
	}, [selecionado?.ano, selecionado?.semestre]); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		if (h.error) notificar(h.error, "error");
	}, [h.error, notificar]);
	useEffect(() => {
		if (h.success) notificar(h.success, "success");
	}, [h.success, notificar]);

	// Semanas com apenas os dias úteis da janela de defesas.
	const semanas = useMemo(() => {
		const mapa = new Map<string, string[]>();
		for (const data of h.grade?.datas ?? []) {
			const dia = dataLocal(data).getDay();
			if (dia === 0 || dia === 6) continue;
			const chave = inicioDaSemana(data);
			mapa.set(chave, [...(mapa.get(chave) ?? []), data]);
		}
		return [...mapa.values()];
	}, [h.grade]);

	// Abre na semana do primeiro dia útil de hoje em diante (a última, se o período já acabou).
	useEffect(() => {
		const hoje = hojeIso();
		const i = semanas.findIndex((dias) => dias.some((d) => d >= hoje));
		setSemana(i >= 0 ? i : Math.max(0, semanas.length - 1));
	}, [semanas.length, h.cursoSelecionado, h.fase]); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		if (!podeConsultar || !h.cursoSelecionado) {
			setDocentes([]);
			return;
		}
		let ativo = true;
		docentesDoCurso(Number(h.cursoSelecionado))
			.then((lista) => ativo && setDocentes(modoCoordenacao ? lista : lista.filter((d) => d.codigo !== usuario?.id)))
			.catch(() => ativo && setDocentes([]));
		return () => {
			ativo = false;
		};
	}, [podeConsultar, modoCoordenacao, h.cursoSelecionado, usuario?.id]);

	// Trocar de curso volta para a própria grade (o docente consultado pode não estar no novo curso).
	useEffect(() => {
		h.setDocenteConsulta(null);
	}, [h.cursoSelecionado]); // eslint-disable-line react-hooks/exhaustive-deps

	const consultado = h.docenteConsulta ? docentes.find((d) => d.codigo === h.docenteConsulta) : undefined;
	const nomeConsultado = consultado?.nome ?? h.docenteConsulta ?? "";

	const datas = semanas[Math.min(semana, semanas.length - 1)] ?? [];
	const horarios = h.grade?.horarios ?? [];
	const alteracoes = h.calcularNumeroAlteracoes();
	const cursos = (h.cursos as CursoOpcao[]) ?? [];

	const blocker = useBlocker(
		({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname && alteracoes > 0,
	);
	const salvarESair = async () => {
		await h.sincronizarDisponibilidades();
		if (blocker.state === "blocked") blocker.proceed();
	};

	const escolherDocente = (valor: string) => {
		if (alteracoes > 0) {
			notificar("Salve ou descarte suas alterações antes de consultar outra grade.", "warning");
			return;
		}
		h.setDocenteConsulta(valor === PROPRIA || valor === "" ? null : valor);
	};

	const confirmarCancelamento = async () => {
		if (!cancelar) return;
		setCancelando(true);
		try {
			await cancelarDefesa(cancelar.id_tcc, cancelar.fase);
			notificar("Defesa cancelada. A banca foi mantida, sem data.");
			setCancelar(null);
			void h.recarregar();
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível cancelar a defesa."), "error");
		} finally {
			setCancelando(false);
		}
	};

	const seletorDocente = (
		<Select
			value={modoCoordenacao ? (h.docenteConsulta ?? "") : h.somenteLeitura ? (h.docenteConsulta ?? PROPRIA) : PROPRIA}
			onChange={(e) => escolherDocente(e.target.value)}
			aria-label="Grade de"
			displayEmpty
			className="seletor-docente"
		>
			{modoCoordenacao ? <option value="">Selecione um docente</option> : <option value={PROPRIA}>Minha disponibilidade</option>}
			{docentes.map((d) => (
				<option key={d.codigo} value={d.codigo}>
					{`${d.nome} · ${d.papeis}`}
				</option>
			))}
		</Select>
	);

	/**
	 * Defesas da semana em tela que começam fora dos horários da grade (ex.: banca matutina):
	 * uma linha por horário de início (em ordem), cada uma com as defesas daquele horário por dia.
	 * Ficam num bloco fixo entre o cabeçalho e a grade.
	 */
	const foraDoPadrao = useMemo(() => {
		const porHora = new Map<string, Map<string, DefesaAgenda[]>>();
		for (const b of h.bloqueados.values()) {
			const defesa = b.defesa;
			if (b.tipo !== "banca" || !b.inicio || !defesa || !datas.includes(defesa.data)) continue;
			const hora = horaCompleta(defesa.hora);
			if (horarios.includes(hora)) continue;
			const dias = porHora.get(hora) ?? new Map<string, DefesaAgenda[]>();
			dias.set(defesa.data, [...(dias.get(defesa.data) ?? []), defesa]);
			porHora.set(hora, dias);
		}
		return [...porHora.entries()].sort(([a], [b]) => a.localeCompare(b));
	}, [h.bloqueados, datas, horarios]);

	/** Cartão de uma defesa (na grade ou na linha fora do padrão): abre o painel da defesa. */
	const cartaoDefesa = (defesa: DefesaAgenda, key: string, compacto: boolean, style?: CSSProperties) => {
		const inicio = defesa.hora.slice(0, 5);
		const fim = addMinutesToTime(`${inicio}:00`, 60).slice(0, 5);
		const orienta = papelNaDefesa(defesa, h.somenteLeitura ? h.docenteConsulta : null) === "orientador";
		const papel = orienta ? "Orientação" : "Avaliação";
		return (
			<PlainButton
				key={key}
				className={`slot busy defense ${compacto ? "compact" : ""} ${orienta ? "own" : ""}`}
				style={style}
				onClick={() => setDefesaAberta(defesa)}
				title={[`Defesa de ${defesa.estudante}`, defesa.titulo, defesa.local].filter(Boolean).join("\n")}
				aria-label={`Defesa de ${defesa.estudante}, ${inicio} às ${fim}. Ver detalhes`}
			>
				<span className="defense-slot-head">
					<Icon name="event" size={14} />
					{`${inicio}–${fim} · ${defesa.fase_label}`}
				</span>
				<strong>{defesa.estudante || "Discente não informado"}</strong>
				{defesa.titulo && <span className="defense-slot-title">{defesa.titulo}</span>}
				<span className="defense-slot-meta">{[papel, defesa.local].filter(Boolean).join(" · ")}</span>
			</PlainButton>
		);
	};

	/** Horários do dia que ainda podem ser marcados (sem defesa e por vir). */
	const elegiveisDoDia = (data: string) =>
		horarios.filter((hora) => !h.bloqueados.has(`${data}-${hora}`) && !slotPassado(`${data}-${hora}`));
	const diaCompleto = (data: string) => {
		const elegiveis = elegiveisDoDia(data);
		return elegiveis.length > 0 && elegiveis.every((hora) => h.disponibilidades[`${data}-${hora}`]);
	};
	/** Dia inteiro no passado: o cabeçalho não marca nada. */
	const diaEncerrado = (data: string) => horarios.length > 0 && horarios.every((hora) => slotPassado(`${data}-${hora}`));

	return (
		<>
			<PageHeader
				voltar={voltar}
				title="Disponibilidade para bancas"
				description={
					modoCoordenacao
						? h.docenteConsulta
							? `Horários em que ${nomeConsultado} pode participar de defesas. Abra uma defesa para ver os detalhes e editá-la.`
							: "Consulte a disponibilidade dos docentes do curso para bancas e as defesas agendadas."
						: h.somenteLeitura
							? `Horários em que ${nomeConsultado} pode participar de defesas. Somente consulta.`
							: "Marque os horários em que você pode participar de defesas."
				}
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
			<TableToolbar filterCount={!modoCoordenacao && h.somenteLeitura ? 1 : 0} filtersOpen={filtrosAbertos} onToggleFilters={() => setFiltrosAbertos((x) => !x)}>
				<Select value={String(h.cursoSelecionado ?? "")} onChange={(e) => h.setCursoSelecionado(e.target.value)} aria-label="Curso" displayEmpty>
					{cursos.length === 0 && <option value="">Nenhum curso</option>}
					{cursos.map((c) => (
						<option key={String(c.id)} value={String(c.id)}>
							{c.nome ?? `Curso ${c.id}`}
						</option>
					))}
				</Select>
				{/* Na coordenação o docente é obrigatório: o seletor fica sempre visível. */}
				{modoCoordenacao && seletorDocente}
			</TableToolbar>
			{filtrosAbertos && (
				<AdvancedFilters>
					<FilterField label="Fase">
						<Select value={String(h.fase)} onChange={(e) => h.setFase(Number(e.target.value))}>
							<option value="1">Projeto (TCC I)</option>
							<option value="2">TCC (TCC II)</option>
						</Select>
					</FilterField>
					{podeConsultar && !modoCoordenacao && <FilterField label="Grade de">{seletorDocente}</FilterField>}
				</AdvancedFilters>
			)}
			{h.somenteLeitura && !modoCoordenacao && (
				<Surface className="card readonly-banner">
					<Icon name="visibility" />
					<span>
						Você está vendo a disponibilidade de <strong>{nomeConsultado}</strong>. Somente consulta: não é possível alterar.
					</span>
					<Button variant="tertiary" onClick={() => h.setDocenteConsulta(null)}>
						Voltar para a minha
					</Button>
				</Surface>
			)}
			<Surface className="calendar-legend card">
				<span>
					<i className="available-swatch" />
					Disponível
				</span>
				<span>
					<i />
					Não marcado
				</span>
				<span>
					<i className="busy-swatch" />
					Defesa agendada
				</span>
				<span>
					<i className="busy-swatch own" />
					{h.somenteLeitura ? "Defesa como orientador" : "Defesa de orientando"}
				</span>
				<span>
					<i className="blocked-swatch" />
					Indisponível
				</span>
				<span>
					<i className="past-swatch" />
					Horário passado
				</span>
				{modoCoordenacao ? (
					<small>
						<Icon name="ads_click" size={16} /> Clique em uma defesa para ver e editar
					</small>
				) : h.somenteLeitura ? (
					<small>
						<Icon name="visibility" size={16} /> Somente consulta
					</small>
				) : (
					<small>
						<Icon name="ads_click" size={16} /> Clique para marcar horários
					</small>
				)}
			</Surface>
			{datas.length === 0 ? (
				<Card className="card">
					{modoCoordenacao && !h.docenteConsulta ? (
						<EmptyState
							icon="person_search"
							title="Selecione um docente"
							text="Escolha um orientador ou membro de banca do curso para ver a disponibilidade e as defesas dele."
						/>
					) : (
						<EmptyState
							icon="calendar_month"
							title={h.loading ? "Carregando…" : "Sem período de defesas"}
							text="Não há datas de defesa cadastradas para o curso, período e fase selecionados."
							action={modoCoordenacao && !h.loading ? "Definir no Calendário do semestre" : undefined}
							onAction={() => navigate(`/${perfil}/calendario`)}
						/>
					)}
				</Card>
			) : (
				<Card className="card calendar-card">
					<div className="calendar-grid" style={{ gridTemplateColumns: `70px repeat(${datas.length}, 1fr)` }}>
						<div className="corner">HORÁRIO</div>
						{datas.map((data) => {
							const d = dataLocal(data);
							const completo = diaCompleto(data);
							if (!h.somenteLeitura && diaEncerrado(data)) {
								return (
									<div className="day-head readonly past" key={data}>
										{`${DIAS[d.getDay()]} ${d.getDate()}`}
										<span>Encerrado</span>
									</div>
								);
							}
							if (h.somenteLeitura) {
								const marcados = horarios.filter((hora) => h.disponibilidades[`${data}-${hora}`]).length;
								return (
									<div className={`day-head readonly ${completo ? "selected" : ""}`} key={data}>
										{`${DIAS[d.getDay()]} ${d.getDate()}`}
										<span>
											{completo
												? "Dia todo"
												: marcados === 0
													? "Sem horários"
													: `${marcados} ${marcados === 1 ? "horário" : "horários"}`}
										</span>
									</div>
								);
							}
							return (
								<PlainButton className={`day-head ${completo ? "selected" : ""}`} key={data} onClick={() => h.handleHeaderClick(data)}>
									{`${DIAS[d.getDay()]} ${d.getDate()}`}
									<span>{completo ? "Desmarcar dia" : "Marcar dia"}</span>
								</PlainButton>
							);
						})}
						{foraDoPadrao.length > 0 && (
							<div className="fora-padrao" style={{ gridTemplateColumns: `70px repeat(${datas.length}, 1fr)` }}>
								{foraDoPadrao.map(([hora, dias]) => [
									<div className="time-cell fora-padrao-hora" key={`fora-${hora}`} title="Horário fora da grade padrão">
										{hora.slice(0, 5)}
									</div>,
									...datas.map((data) => (
										<div className="fora-padrao-dia" key={`fora-${hora}-${data}`}>
											{(dias.get(data) ?? []).map((defesa) => cartaoDefesa(defesa, `fora-${defesa.id_tcc}-${defesa.fase}`, false))}
										</div>
									)),
								])}
							</div>
						)}
						{horarios.map((hora, i) => [
							<div className="time-cell" key={`h-${hora}`}>
								{hora.slice(0, 5)}
							</div>,
							...datas.map((data) => {
								const chave = `${data}-${hora}`;
								const bloqueio = h.bloqueados.get(chave);

								// Defesa que começa fora da grade (ex.: 13:00) aparece na linha fora do padrão; o
								// horário da grade que ela ocupa fica só como indisponível.
								if (bloqueio?.tipo === "banca" && bloqueio.defesa && horarios.includes(horaCompleta(bloqueio.defesa.hora))) {
									const defesa = bloqueio.defesa;
									// O card ocupa as duas linhas da defesa (1 hora); a segunda não é desenhada.
									const anterior = i > 0 ? h.bloqueados.get(`${data}-${horarios[i - 1]}`) : undefined;
									if (!bloqueio.inicio && anterior?.inicio && anterior.defesa === defesa) return null;
									const seguinte = h.bloqueados.get(`${data}-${horarios[i + 1]}`);
									const ocupaDuas = Boolean(bloqueio.inicio && seguinte && !seguinte.inicio && seguinte.defesa === defesa);
									return cartaoDefesa(defesa, chave, !ocupaDuas, ocupaDuas ? { gridRow: "span 2" } : undefined);
								}

								if (bloqueio) {
									return (
										<div
											key={chave}
											className="slot blocked"
											title={
												bloqueio.tipo === "banca" && bloqueio.defesa
													? `Defesa de ${bloqueio.defesa.estudante} às ${bloqueio.defesa.hora.slice(0, 5)}`
													: bloqueio.defesa
														? `Intervalo antes da defesa de ${bloqueio.defesa.estudante}`
														: "Horário indisponível"
											}
										>
											<Icon name="block" size={14} />
											<span>Indisponível</span>
										</div>
									);
								}

								const marcado = Boolean(h.disponibilidades[chave]);
								const passado = slotPassado(chave);
								if (h.somenteLeitura) {
									return (
										<div
											key={chave}
											className={`slot readonly ${marcado ? "selected" : ""} ${passado ? "past" : ""}`}
											role="img"
											aria-label={`${data} ${hora.slice(0, 5)}: ${marcado ? "disponível" : "não marcado"}`}
										/>
									);
								}
								return (
									<PlainButton
										key={chave}
										className={`slot ${marcado ? "selected" : ""} ${passado ? "past" : ""}`}
										onClick={() => h.handleCheckboxChange(data, hora, !marcado)}
										aria-pressed={marcado}
										aria-label={`${data} ${hora.slice(0, 5)}`}
										// Horário que já passou: fica visível (esmaecido) e não muda.
										disabled={passado}
										title={passado ? "Horário já passou" : undefined}
									/>
								);
							}),
						])}
					</div>
				</Card>
			)}
			<DefenseDetailDrawer
				defesa={defesaAberta}
				onClose={() => setDefesaAberta(null)}
				// Orientador em consulta: as defesas de que ele não participa abrem sem notas nem pendências.
				restrito={!modoCoordenacao && h.somenteLeitura && !defesaAberta?.papel_docente}
				extra={modoCoordenacao && defesaAberta ? <HistoricoDefesa defesa={defesaAberta} /> : undefined}
				acoes={
					modoCoordenacao && defesaAberta ? (
						<>
							<Button
								variant="secondary"
								icon="edit_calendar"
								onClick={() => {
									setEditar(defesaAberta);
									setDefesaAberta(null);
								}}
							>
								Editar
							</Button>
							<Button
								variant="secondary"
								icon="picture_as_pdf"
								onClick={() =>
									abrirAta(defesaAberta.id_tcc, defesaAberta.fase, defesaAberta.local).catch((e) =>
										notificar(getErrorMessage(e, "Erro ao gerar a ata."), "error"),
									)
								}
							>
								Gerar ata
							</Button>
							{defesaAberta.status !== "concluida" && (
								<Button
									variant="danger"
									icon="event_busy"
									onClick={() => {
										setCancelar(defesaAberta);
										setDefesaAberta(null);
									}}
								>
									Cancelar defesa
								</Button>
							)}
						</>
					) : undefined
				}
			/>
			{modoCoordenacao && (
				<>
					<AgendamentoDialog
						open={Boolean(editar)}
						defesa={editar}
						trabalhos={[]}
						onClose={() => setEditar(null)}
						onSalvo={() => {
							setEditar(null);
							void h.recarregar();
						}}
					/>
					<ConfirmDialog
						open={Boolean(cancelar)}
						title="Cancelar defesa"
						description={
							cancelar
								? `A defesa de ${cancelar.estudante} em ${dataBr(cancelar.data)} às ${cancelar.hora} será cancelada. A banca é mantida e poderá ser reagendada.`
								: ""
						}
						confirmLabel="Cancelar defesa"
						busy={cancelando}
						onConfirm={confirmarCancelamento}
						onClose={() => setCancelar(null)}
					/>
				</>
			)}
			{!h.somenteLeitura && <SaveBar changes={alteracoes} onDiscard={h.descartarAlteracoes} onSave={() => void h.sincronizarDisponibilidades()} saving={h.loading} />}

			<ModalDialog
				open={blocker.state === "blocked"}
				onClose={() => blocker.reset?.()}
				icon="warning"
				title="Alterações não salvas"
				description={`Você tem ${alteracoes} ${alteracoes === 1 ? "alteração de disponibilidade não salva" : "alterações de disponibilidade não salvas"}.`}
				actions={
					<>
						<Button variant="secondary" onClick={() => blocker.reset?.()}>
							Continuar editando
						</Button>
						<Button variant="danger" onClick={() => blocker.proceed?.()}>
							Sair sem salvar
						</Button>
						<Button icon="save" onClick={() => void salvarESair()} disabled={h.loading}>
							Salvar e sair
						</Button>
					</>
				}
			/>
		</>
	);
});

export default GradeDisponibilidade;
