import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router";
import { Alert, Autocomplete, TextField } from "@mui/material";
import axiosInstance from "../../auth/axios";
import { usePerfilAtual } from "../../hooks/usePerfilAtual";
import orientacaoService from "../../services/orientacao-service";
import { salvarAgendamento } from "../../services/defesas-acoes";
import { visaoGeralService } from "../../services/visao-geral-service";
import type { ItemAcompanhamento } from "../../types/acompanhamento";
import type { DefesaAgenda } from "../../types/dashboard";
import type { Docente } from "../../types/docente";
import type { OrientadorCurso } from "../../types/curso";
import { getErrorMessage } from "../../utils/apiError";
import { horariosEmComum } from "../../utils/dataDefesa";
import { dataBr } from "../../utils/formatos";
import { hojeIso, horarioPassou } from "../../utils/prazos";
import { Button, DateTile, EmptyState, Icon, Input, ModalDialog, PlainButton, Select, useNotice } from "../ui";

interface AgendamentoDialogProps {
	open: boolean;
	/** Defesa existente (editar) ou null (agendar nova). */
	defesa: DefesaAgenda | null;
	/** TCCs com orientador que podem ser agendados (apenas para nova defesa). */
	trabalhos: ItemAcompanhamento[];
	/**
	 * Busca paginada no servidor dos TCCs que podem ser agendados (coordenação): troca a lista fixa
	 * `trabalhos` por um campo de busca por nome ou matrícula.
	 */
	buscarTrabalhos?: (q: string) => Promise<ItemAcompanhamento[]>;
	onClose: () => void;
	onSalvo: () => void;
	/** Quando informado, fixa o orientador (perfil de orientador: o próprio usuário). */
	orientadorFixo?: { codigo: string; nome?: string };
}

interface Form {
	tcc: string;
	orientador: string;
	data: string;
	hora: string;
	local: string;
	avaliador1: string;
	avaliador2: string;
}

interface Disponibilidade {
	data_defesa: string;
	hora_defesa: string;
	disponivel?: boolean;
}

interface Grade {
	datas?: string[];
	disponibilidades?: Disponibilidade[];
}

/** Dados brutos de disponibilidade por docente — usados na verificação de conflitos. */
interface GradeDocente {
	codigo: string;
	nome: string;
	disponibilidades: Disponibilidade[];
}

/** Horários válidos para agendamento manual: 30 em 30 minutos, de 13h30 a 21h00. */
const SLOTS_VALIDOS = Array.from({ length: 16 }, (_, i) => {
	const totalMin = 13 * 60 + 30 + i * 30;
	return `${String(Math.floor(totalMin / 60)).padStart(2, "0")}:${String(totalMin % 60).padStart(2, "0")}`;
});

/** Opção do seletor de horário que libera digitar uma hora fora da grade (ex.: banca matutina). */
const OUTRO_HORARIO = "__outro__";

const hhmm = (hora: string) => hora.slice(0, 5);
const dataLonga = (iso: string) => {
	const texto = new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", {
		weekday: "long",
		day: "numeric",
		month: "long",
	});
	return texto.charAt(0).toUpperCase() + texto.slice(1);
};

function datasNaoDefinidas(e: unknown): boolean {
	if (axios.isAxiosError(e) && e.response?.status === 404) return true;
	return getErrorMessage(e, "").toLowerCase().includes("datas de defesa não encontradas");
}

/**
 * "Agendar defesa" / "Editar agendamento": trabalho, orientador, avaliadores, data/hora e local.
 * Avaliadores vêm antes da data/hora; quando todos os três docentes estão selecionados
 * a interseção de disponibilidades é calculada e os horários em comum são exibidos para seleção.
 * Há opção de selecionar data/hora manualmente. Ao confirmar, manual ou não, o horário é conferido
 * com as bancas já marcadas: cada banca dura 1 h, então duas do mesmo docente começam com 1 h ou mais de
 * intervalo.
 */
export default function AgendamentoDialog({
	open,
	defesa,
	trabalhos: trabalhosFixos,
	buscarTrabalhos,
	onClose,
	onSalvo,
	orientadorFixo,
}: AgendamentoDialogProps) {
	const notificar = useNotice();
	const navigate = useNavigate();
	const perfil = usePerfilAtual();
	/** Coordenação e administrador cadastram as datas de defesa no Calendário do semestre. */
	const gestao = perfil === "coordenacao" || perfil === "administracao";

	// Com `buscarTrabalhos`, a lista vem do servidor conforme a busca; o TCC escolhido fica guardado
	// para não sumir quando a busca muda.
	const [busca, setBusca] = useState("");
	const [encontrados, setEncontrados] = useState<ItemAcompanhamento[]>([]);
	const [buscando, setBuscando] = useState(false);
	const [escolhido, setEscolhido] = useState<ItemAcompanhamento | null>(null);
	useEffect(() => {
		if (!open || defesa || !buscarTrabalhos) return;
		let ativo = true;
		setBuscando(true);
		const espera = setTimeout(() => {
			buscarTrabalhos(busca.trim())
				.then((lista) => ativo && setEncontrados(lista))
				.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao buscar os trabalhos."), "error"))
				.finally(() => ativo && setBuscando(false));
		}, 350);
		return () => {
			ativo = false;
			clearTimeout(espera);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [open, defesa, busca]);
	useEffect(() => {
		if (!open) {
			setBusca("");
			setEscolhido(null);
		}
	}, [open]);
	const trabalhos = useMemo(
		() =>
			buscarTrabalhos
				? escolhido && !encontrados.some((t) => t.id_tcc === escolhido.id_tcc)
					? [escolhido, ...encontrados]
					: encontrados
				: trabalhosFixos,
		[buscarTrabalhos, escolhido, encontrados, trabalhosFixos],
	);
	const [form, setForm] = useState<Form>({ tcc: "", orientador: "", data: "", hora: "", local: "", avaliador1: "", avaliador2: "" });
	const [docentes, setDocentes] = useState<Docente[]>([]);
	const [orientadoresCurso, setOrientadoresCurso] = useState<OrientadorCurso[]>([]);
	/** Docentes da banca com convite aceito — usados para pré-preencher avaliadores (somente ao criar). */
	const [docentesBancaAceitos, setDocentesBancaAceitos] = useState<{ codigo: string; nome: string }[]>([]);
	const [salvando, setSalvando] = useState(false);

	// Estado da interseção de disponibilidades
	const [carregandoHorarios, setCarregandoHorarios] = useState(false);
	const [erroHorarios, setErroHorarios] = useState("");
	const [semDatas, setSemDatas] = useState(false);
	const [horariosComuns, setHorariosComuns] = useState<Record<string, string[]>>({});
	/** Grades brutas dos três docentes — fallback da verificação de conflitos. */
	const [gradesDocentes, setGradesDocentes] = useState<GradeDocente[]>([]);
	/** Dias do período de defesas da oferta (vêm da grade): fora deles, a data manual gera aviso. */
	const [diasJanela, setDiasJanela] = useState<string[]>([]);

	/** Habilita entrada manual de data/hora quando há horários comuns disponíveis. */
	const [modoManual, setModoManual] = useState(false);
	/**
	 * Hora digitada fora da grade padrão (ex.: banca matutina), em vez de escolhida no seletor.
	 * Ao editar, já começa assim quando a defesa está num horário fora da grade.
	 */
	const [horaForaPadrao, setHoraForaPadrao] = useState(false);

	// Inicializar / resetar o formulário ao abrir
	useEffect(() => {
		if (!open) return;
		setModoManual(false);
		setHoraForaPadrao(Boolean(defesa && !SLOTS_VALIDOS.includes(hhmm(defesa.hora))));
		if (defesa) {
			const banca = defesa.membros.filter((m) => m.papel === "banca").map((m) => m.codigo);
			const oriCodigo = orientadorFixo?.codigo ?? defesa.membros.find((m) => m.papel === "orientador")?.codigo ?? "";
			setForm({
				tcc: String(defesa.id_tcc),
				orientador: oriCodigo,
				data: defesa.data,
				hora: hhmm(defesa.hora), // normaliza para HH:MM
				local: defesa.local ?? "",
				avaliador1: banca[0] ?? "",
				avaliador2: banca[1] ?? "",
			});
		} else {
			// Na busca, o trabalho é escolhido pelo usuário (nada pré-selecionado).
			const primeiroTcc = buscarTrabalhos ? undefined : trabalhosFixos[0];
			const tccId = primeiroTcc ? String(primeiroTcc.id_tcc) : "";
			setForm({
				tcc: tccId,
				orientador: orientadorFixo?.codigo ?? primeiroTcc?.orientador?.codigo ?? "",
				data: "",
				hora: "",
				local: "",
				avaliador1: "",
				avaliador2: "",
			});
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [open, defesa, trabalhosFixos, orientadorFixo]);

	const trabalho = trabalhos.find((t) => String(t.id_tcc) === form.tcc);
	const idCurso = defesa?.id_curso ?? trabalho?.id_curso;

	/** Contexto da oferta (ano/semestre/curso/fase) necessário para buscar a grade. */
	const oferta = defesa
		? { ano: defesa.ano, semestre: defesa.semestre, id_curso: defesa.id_curso, fase: defesa.fase }
		: trabalho
		  ? { ano: trabalho.ano, semestre: trabalho.semestre, id_curso: trabalho.id_curso, fase: trabalho.fase }
		  : null;

	// Carregar docentes de banca do curso
	useEffect(() => {
		if (!open || !idCurso) return;
		let ativo = true;
		orientacaoService
			.getDocentesBancaCurso(idCurso)
			.then((lista) => ativo && setDocentes(lista.map((d) => d.docente).filter((d): d is Docente => Boolean(d))))
			.catch(() => ativo && setDocentes([]));
		return () => {
			ativo = false;
		};
	}, [open, idCurso]);

	// Pré-preencher avaliadores com convites de banca aceitos (somente ao criar nova defesa)
	useEffect(() => {
		if (!open || defesa) {
			setDocentesBancaAceitos([]);
			return;
		}
		const t = trabalhos.find((x) => String(x.id_tcc) === form.tcc);
		if (!t) return;
		let ativo = true;
		orientacaoService
			.getConvites({ id_tcc: t.id_tcc })
			.then((convites) => {
				if (!ativo) return;
				const aceitos = convites.filter((c) => !c.orientacao && c.aceito && Number(c.fase) === t.fase);
				const lista = aceitos.map((c) => ({ codigo: c.codigo_docente, nome: c.docente?.nome ?? c.codigo_docente }));
				setDocentesBancaAceitos(lista);
				// Pré-preenche avaliadores apenas se ainda estiverem vazios
				setForm((f) => ({
					...f,
					avaliador1: aceitos[0] ? (f.avaliador1 || aceitos[0].codigo_docente) : f.avaliador1,
					avaliador2: aceitos[1] ? (f.avaliador2 || aceitos[1].codigo_docente) : f.avaliador2,
				}));
			})
			.catch(() => ativo && setDocentesBancaAceitos([]));
		return () => {
			ativo = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [open, form.tcc, defesa]);

	// Carregar orientadores do curso — somente na visão de coordenador (sem orientadorFixo)
	useEffect(() => {
		if (!open || !idCurso || orientadorFixo) return;
		let ativo = true;
		orientacaoService
			.getOrientadoresCurso(idCurso)
			.then((lista) => ativo && setOrientadoresCurso(lista))
			.catch(() => ativo && setOrientadoresCurso([]));
		return () => {
			ativo = false;
		};
	}, [open, idCurso, orientadorFixo]);

	// Opções de avaliador: docentes de banca do curso + membros atuais + convites aceitos (ex.: externos), excluindo o orientador.
	const opcoes = useMemo(() => {
		const mapa = new Map<string, string>();
		docentes.forEach((d) => mapa.set(d.codigo, d.nome ?? d.codigo));
		defesa?.membros.filter((m) => m.papel === "banca").forEach((m) => mapa.set(m.codigo, `${m.nome}${m.externo ? " · Externo" : ""}`));
		docentesBancaAceitos.forEach((d) => mapa.set(d.codigo, d.nome)); // convites aceitos (podem ser externos)
		if (form.orientador) mapa.delete(form.orientador);
		return [...mapa.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt"));
	}, [docentes, defesa, form.orientador, docentesBancaAceitos]);

	// Opções de orientador (apenas coordenador + TCC sem orientador definido)
	const opcoesOrientador = useMemo(() => {
		const mapa = new Map<string, string>();
		orientadoresCurso.forEach((o) => {
			if (o.docente) mapa.set(o.codigo_docente, o.docente.nome ?? o.codigo_docente);
		});
		return [...mapa.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt"));
	}, [orientadoresCurso]);

	// ----- Interseção de disponibilidades -----
	const todosSelecionados = Boolean(form.orientador && form.avaliador1 && form.avaliador2 && oferta);

	/** Chave estável para disparar o efeito apenas quando os docentes ou o contexto mudam. */
	const chaveCarga =
		todosSelecionados && oferta
			? `${oferta.ano}/${oferta.semestre}/${oferta.id_curso}/${oferta.fase}:${form.orientador},${form.avaliador1},${form.avaliador2}`
			: "";

	/** Nomes dos três docentes para usar nas mensagens de conflito. */
	const nomeOrientador =
		orientadorFixo?.nome ??
		defesa?.membros.find((m) => m.papel === "orientador")?.nome ??
		trabalho?.orientador?.nome ??
		"";

	/** Retorna o nome exibível de um docente pelo código. */
	const nomeDocente = (codigo: string): string => {
		if (codigo === form.orientador) return nomeOrientador || codigo;
		return opcoes.find(([c]) => c === codigo)?.[1] ?? codigo;
	};

	useEffect(() => {
		if (!chaveCarga || !oferta) {
			setHorariosComuns({});
			setGradesDocentes([]);
			setErroHorarios("");
			setSemDatas(false);
			setModoManual(false);
			return;
		}
		const codigos = [form.orientador, form.avaliador1, form.avaliador2];
		let ativo = true;
		setCarregandoHorarios(true);
		setErroHorarios("");
		setSemDatas(false);
		setModoManual(false);
		const { ano, semestre, id_curso, fase } = oferta;
		Promise.all(codigos.map((c) => axiosInstance.get<{ grade?: Grade }>(`/disponibilidade-banca/grade/${c}/${ano}/${semestre}/${id_curso}/${fase}`)))
			.then((respostas) => {
				if (!ativo) return;
				const base = respostas[0]?.grade;
				setDiasJanela([...(base?.datas ?? [])].sort());
				if (!base || !base.datas?.length) {
					setSemDatas(true);
					return;
				}
				// Armazenar grades brutas para verificação de conflitos posterior
				setGradesDocentes(
					codigos.map((c, i) => ({
						codigo: c,
						nome: nomeDocente(c),
						disponibilidades: respostas[i]?.grade?.disponibilidades ?? [],
					})),
				);
				// Só horários de agora em diante (a data passada fica para o modo manual da coordenação).
				setHorariosComuns(horariosEmComum(respostas.map((r) => r.grade?.disponibilidades)));
			})
			.catch((e) => {
				if (!ativo) return;
				if (datasNaoDefinidas(e)) setSemDatas(true);
				else setErroHorarios("Não foi possível carregar as disponibilidades.");
			})
			.finally(() => ativo && setCarregandoHorarios(false));
		return () => {
			ativo = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [chaveCarga]);

	const datasDisponiveis = useMemo(() => Object.keys(horariosComuns).sort(), [horariosComuns]);

	/** True quando os inputs manuais de data/hora devem estar habilitados. */
	const inputsManualHabilitados = modoManual || datasDisponiveis.length === 0;

	const alterar = (campo: keyof Form) => (valor: string) => setForm((f) => ({ ...f, [campo]: valor }));

	/**
	 * Data e hora que já passaram, só quando foram escolhidas agora (editar uma defesa antiga sem mudar
	 * a data não conta). A coordenação pode registrar uma defesa retroativa, com aviso; o orientador
	 * não (a API recusa com 400).
	 */
	const mudouDataHora = !defesa || form.data !== defesa.data || hhmm(form.hora) !== hhmm(defesa.hora);
	const dataPassada = Boolean(
		mudouDataHora && form.data && (form.data < hojeIso() || (form.hora && horarioPassou(form.data, form.hora))),
	);
	const bloqueiaPassado = dataPassada && !gestao;

	/** Indica se o orientador já vem do TCC/defesa (campo somente-leitura no modo coordenador). */
	const orientadorDoTcc = Boolean(defesa?.membros.find((m) => m.papel === "orientador")?.codigo ?? trabalho?.orientador?.codigo);

	/** Converte "HH:MM" ou "HH:MM:SS" em minutos totais desde meia-noite. */
	const toMinutos = (hora: string) => {
		const partes = hora.slice(0, 5).split(":");
		return (Number(partes[0]) || 0) * 60 + (Number(partes[1]) || 0);
	};

	/**
	 * Verifica conflitos consultando as defesas **agendadas** no backend.
	 * Mais confiável do que inspecionar grades locais: o backend remove (ou não inclui)
	 * slots ocupados em vez de marcá-los como `disponivel: false`.
	 *
	 * Busca as defesas de todas as fases do período (um docente pode estar em bancas de TCC I e TCC II).
	 * É só um aviso antecipado: a API confere de novo, em qualquer curso, e responde 409.
	 *
	 * Regra: se qualquer membro da banca aparece em outra defesa na mesma data, com
	 * horário a menos de 1 hora do horário selecionado (duração de uma banca), há conflito.
	 *
	 * Ao editar sem mudar data e hora, só bloqueia quem entra na banca agora: o conflito de um
	 * docente que já estava nesta defesa, no mesmo horário, já existia e vira apenas aviso
	 * (`existentes`). Com data ou hora alteradas, os três docentes bloqueiam.
	 */
	const verificarConflitosAgenda = async (): Promise<{ bloqueantes: string[]; existentes: string[] }> => {
		const nenhum = { bloqueantes: [], existentes: [] };
		if (!form.data || !form.hora || !oferta) return nenhum;
		const minutosAlvo = toMinutos(form.hora);
		const JANELA_MINUTOS = 60; // duração de uma banca
		const codigosAlvo = [form.orientador, form.avaliador1, form.avaliador2].filter(Boolean);
		const membrosAtuais = new Set(defesa && !mudouDataHora ? defesa.membros.map((m) => m.codigo) : []);
		const separar = (conflitos: Map<string, string>) => {
			const bloqueantes: string[] = [];
			const existentes: string[] = [];
			conflitos.forEach((nome, codigo) => (membrosAtuais.has(codigo) ? existentes : bloqueantes).push(nome));
			return { bloqueantes, existentes };
		};
		try {
			const { itens } = await visaoGeralService.defesas(
				{
					ano: oferta.ano,
					semestre: oferta.semestre,
					id_curso: String(oferta.id_curso),
				},
				{ status: "agendada" },
			);
			const conflitantes = new Map<string, string>();
			for (const d of itens) {
				if (defesa && d.id_tcc === defesa.id_tcc) continue; // ignora a própria defesa sendo editada
				if (d.data !== form.data) continue;
				if (Math.abs(toMinutos(d.hora) - minutosAlvo) >= JANELA_MINUTOS) continue;
				for (const membro of d.membros) {
					if (codigosAlvo.includes(membro.codigo)) {
						conflitantes.set(membro.codigo, membro.nome || nomeDocente(membro.codigo));
					}
				}
			}
			return separar(conflitantes);
		} catch {
			// Fallback: verifica por grades locais (disponivel: false dentro da janela)
			if (gradesDocentes.length === 0) return nenhum;
			const conflitantes = new Map<string, string>();
			for (const { nome, codigo, disponibilidades } of gradesDocentes) {
				const ocupado = disponibilidades.some(
					(d) =>
						d.data_defesa === form.data &&
						d.disponivel === false &&
						Math.abs(toMinutos(d.hora_defesa) - minutosAlvo) < JANELA_MINUTOS,
				);
				if (ocupado) conflitantes.set(codigo, nome || codigo);
			}
			return separar(conflitantes);
		}
	};

	const salvar = async () => {
		const idTcc = Number(form.tcc);
		const fase = defesa?.fase ?? trabalho?.fase;
		if (!idTcc || !fase || !form.orientador) {
			notificar("Selecione um trabalho com orientador definido.", "error");
			return;
		}
		if (!form.data || !form.hora || !form.avaliador1 || !form.avaliador2) {
			notificar("Informe data, horário e os dois avaliadores.", "error");
			return;
		}
		if (form.avaliador1 === form.avaliador2) {
			notificar("Os avaliadores devem ser diferentes.", "error");
			return;
		}
		if (bloqueiaPassado) {
			notificar("Este horário já passou. Escolha uma data e um horário a partir de agora.", "error");
			return;
		}
		setSalvando(true);
		try {
			// Verificar conflitos com as defesas agendadas, com horário manual ou escolhido nos horários em
			// comum: a grade pode estar desatualizada (ex.: defesa marcada fora dela ou por outro caminho).
			const { bloqueantes, existentes: conflitosExistentes } = await verificarConflitosAgenda();
			if (bloqueantes.length > 0) {
				const lista = bloqueantes.join(", ");
				notificar(
					`Conflito de agenda: ${lista} já ${bloqueantes.length === 1 ? "possui" : "possuem"} banca agendada a menos de 1 h deste horário (cada banca dura 1 h). Escolha outro horário ou solicite ajuste de disponibilidade.`,
					"error",
				);
				return;
			}
			const aviso = await salvarAgendamento({
				idTcc,
				fase,
				orientador: form.orientador,
				avaliadores: [form.avaliador1, form.avaliador2],
				data: form.data,
				hora: form.hora,
				local: form.local,
			});
			notificar(defesa ? "Agendamento atualizado com sucesso." : "Defesa agendada.");
			if (aviso) notificar(aviso, "warning");
			if (conflitosExistentes.length > 0) {
				notificar(
					`Atenção: ${conflitosExistentes.join(", ")} já ${conflitosExistentes.length === 1 ? "tem" : "têm"} outra banca a menos de 1 h deste horário.`,
					"warning",
				);
			}
			onSalvo();
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível salvar o agendamento."), "error");
		} finally {
			setSalvando(false);
		}
	};

	/** Cada seletor deixa de oferecer o avaliador escolhido no outro (o orientador já fica fora de `opcoes`). */
	const seletorAvaliador = (campo: "avaliador1" | "avaliador2", rotulo: string) => (
		<label>
			<span>{rotulo}</span>
			<Select value={form[campo]} onChange={(e) => alterar(campo)(e.target.value)} displayEmpty>
				<option value="">Selecione…</option>
				{opcoes.filter(([codigo]) => codigo !== form[campo === "avaliador1" ? "avaliador2" : "avaliador1"]).map(([codigo, nome]) => (
					<option key={codigo} value={codigo}>
						{nome}
					</option>
				))}
			</Select>
		</label>
	);

	/** Seção de horários: slots em comum ou mensagens de estado. */
	const renderHorarios = () => {
		if (!todosSelecionados) {
			return (
				<div className="readonly-box" style={{ marginTop: 16 }}>
					<Icon name="calendar_clock" />
					<span>Selecione os dois avaliadores para ver os horários disponíveis em comum.</span>
				</div>
			);
		}
		if (carregandoHorarios) {
			return <EmptyState icon="hourglass_top" title="Carregando horários…" text="Buscando a disponibilidade do orientador e da banca." />;
		}
		if (erroHorarios) {
			return (
				<div className="readonly-box warning-box" style={{ marginTop: 16 }}>
					<Icon name="error" />
					<span>{erroHorarios}</span>
				</div>
			);
		}
		if (semDatas) {
			return (
				<EmptyState
					icon="calendar_month"
					title="Datas de defesa não definidas"
					text={
						gestao
							? "As datas de defesa deste período ainda não foram cadastradas. Defina-as no Calendário do semestre ou informe a data manualmente abaixo."
							: "A coordenação ainda não cadastrou as datas de defesa deste período. Informe a data manualmente abaixo."
					}
					action={gestao ? "Definir no Calendário do semestre" : undefined}
					onAction={() => {
						onClose();
						navigate(`/${perfil}/calendario`);
					}}
				/>
			);
		}
		if (datasDisponiveis.length === 0) {
			return (
				<EmptyState
					icon="event_busy"
					title="Nenhum horário em comum"
					text="O orientador e os membros da banca não têm horários em comum a partir de agora. Informe a data manualmente abaixo."
				/>
			);
		}
		// Horários em comum encontrados
		return (
			<div className="horarios-comuns" style={{ marginTop: 16 }}>
				{datasDisponiveis.map((data) => (
					<div className="horario-dia" key={data}>
						<DateTile data={data} />
						<div>
							<strong>{dataLonga(data)}</strong>
							<div className="horario-opcoes">
								{horariosComuns[data]?.map((hora) => {
									const marcado = form.data === data && form.hora === hora;
									return (
										<button
											type="button"
											key={hora}
											className={`horario-opcao ${marcado ? "selected" : ""}`}
											aria-pressed={marcado}
											onClick={() => {
												setHoraForaPadrao(false);
												setForm((f) => ({
													...f,
													data: marcado ? "" : data,
													hora: marcado ? "" : hhmm(hora), // normaliza para HH:MM
												}));
											}}
										>
											{marcado && <Icon name="check" size={14} />}
											{hhmm(hora)}
										</button>
									);
								})}
							</div>
						</div>
					</div>
				))}
			</div>
		);
	};

	/** Seção de data/hora manual: somente renderizada após carregar. */
	const inicioJanela = diasJanela[0];
	const fimJanela = diasJanela[diasJanela.length - 1];
	const foraDaJanela = Boolean(form.data && inicioJanela && fimJanela && (form.data < inicioJanela || form.data > fimJanela));

	const renderDataHoraManual = () => {
		if (!todosSelecionados || carregandoHorarios) return null;

		const temSlots = datasDisponiveis.length > 0;
		const rotuloData = temSlots ? "Data selecionada" : "Data";
		const rotuloHora = horaForaPadrao ? "Hora de início" : temSlots ? "Hora selecionada" : "Hora";
		const hora = hhmm(form.hora);
		// Hora escolhida nos horários em comum que não está no seletor (ex.: 21:30): entra como opção
		// para o seletor (desabilitado) mostrá-la.
		const opcoesHora = hora && !SLOTS_VALIDOS.includes(hora) ? [...SLOTS_VALIDOS, hora].sort() : SLOTS_VALIDOS;

		return (
			<div style={{ marginTop: 16 }}>
				{/* Aviso e toggle — apenas quando há slots disponíveis */}
				{temSlots && (
					<div style={{ marginBottom: 12 }}>
						{modoManual ? (
							<>
								<div className="readonly-box warning-box" style={{ marginBottom: 8 }}>
									<Icon name="warning" />
									<span>
										Horário definido manualmente. Pode haver incompatibilidade na agenda da banca. Ao confirmar, o sistema
										verificará conflitos com bancas já marcadas.
									</span>
								</div>
								<PlainButton onClick={() => setModoManual(false)}>
									<Icon name="event_available" size={16} />
									Usar horários disponíveis
								</PlainButton>
							</>
						) : (
							<PlainButton onClick={() => setModoManual(true)}>
								<Icon name="edit_calendar" size={16} />
								Selecionar manualmente
							</PlainButton>
						)}
					</div>
				)}

				<div className="form-grid dialog-form">
					<label>
						<span>{rotuloData}</span>
						<Input
							type="date"
							value={form.data}
							onChange={(e) => alterar("data")(e.target.value)}
							disabled={!inputsManualHabilitados}
							// Fora da coordenação, a data mínima é hoje (a API recusa o passado).
							min={gestao ? undefined : hojeIso()}
						/>
					</label>
					<label>
						<span>{rotuloHora}</span>
						{horaForaPadrao ? (
							<Input
								type="time"
								value={hora}
								onChange={(e) => alterar("hora")(e.target.value)}
								disabled={!inputsManualHabilitados}
								step={300}
							/>
						) : (
							<Select
								value={hora}
								onChange={(e) => {
									if (e.target.value === OUTRO_HORARIO) setHoraForaPadrao(true);
									else alterar("hora")(e.target.value);
								}}
								displayEmpty
								disabled={!inputsManualHabilitados}
							>
								<option value="">Selecione o horário…</option>
								{opcoesHora.map((s) => (
									<option key={s} value={s}>
										{s}
									</option>
								))}
								<option value={OUTRO_HORARIO}>Outro horário (fora do padrão)…</option>
							</Select>
						)}
					</label>
				</div>
				{horaForaPadrao && inputsManualHabilitados && (
					<PlainButton
						onClick={() => {
							setHoraForaPadrao(false);
							if (!SLOTS_VALIDOS.includes(hora)) alterar("hora")("");
						}}
					>
						<Icon name="schedule" size={16} />
						Usar horários padrão
					</PlainButton>
				)}
				{hora && !SLOTS_VALIDOS.includes(hora) && (
					<Alert severity="info" sx={{ mt: 1.5 }}>
						Horário fora da grade padrão (13h30 às 21h). Confira se o orientador e os avaliadores estão disponíveis.
					</Alert>
				)}
				{dataPassada && (
					<Alert severity={gestao ? "warning" : "error"} sx={{ mt: 1.5 }}>
						{gestao
							? "Data já passou. O agendamento é permitido para registrar uma defesa que já aconteceu."
							: "Este horário já passou. Escolha uma data e um horário a partir de agora."}
					</Alert>
				)}
				{foraDaJanela && (
					<Alert severity="warning" sx={{ mt: 1.5 }}>
						{`A data está fora do período de defesas (${dataBr(inicioJanela)} a ${dataBr(fimJanela)}). O agendamento é permitido, mas confira se é mesmo uma exceção.`}
					</Alert>
				)}
			</div>
		);
	};

	return (
		<ModalDialog
			open={open}
			onClose={onClose}
			icon={defesa ? "edit_calendar" : "calendar_add_on"}
			title={defesa ? "Editar agendamento" : "Agendar defesa"}
			description={defesa ? `${defesa.estudante} · ${defesa.fase_descricao}` : "Selecione o trabalho e defina os dados do encontro."}
			actions={
				<>
					<Button variant="secondary" onClick={onClose} disabled={salvando}>
						Cancelar
					</Button>
					<Button onClick={salvar} disabled={salvando || bloqueiaPassado}>
						{defesa ? "Salvar agendamento" : "Confirmar agendamento"}
					</Button>
				</>
			}
		>
			<div className="form-grid dialog-form">
				{/* Discente — apenas ao criar */}
				{!defesa && buscarTrabalhos && (
					<label className="full">
						<span>Discente</span>
						<Autocomplete
							size="small"
							options={trabalhos}
							value={escolhido}
							loading={buscando}
							filterOptions={(x) => x}
							getOptionLabel={(t) => `${t.nome} · ${t.matricula} · ${t.fase === 2 ? "TCC II" : "TCC I"}`}
							isOptionEqualToValue={(a, b) => a.id_tcc === b.id_tcc}
							noOptionsText={busca ? "Nenhum trabalho encontrado" : "Nenhum trabalho com orientador e sem defesa marcada"}
							loadingText="Buscando…"
							onInputChange={(_, valor, motivo) => {
								if (motivo === "input") setBusca(valor);
								if (motivo === "clear") setBusca("");
							}}
							onChange={(_, t) => {
								setEscolhido(t);
								setForm((f) => ({
									...f,
									tcc: t ? String(t.id_tcc) : "",
									orientador: orientadorFixo?.codigo ?? t?.orientador?.codigo ?? "",
									avaliador1: "",
									avaliador2: "",
								}));
							}}
							renderInput={(params) => <TextField {...params} placeholder="Buscar por nome ou matrícula…" />}
						/>
					</label>
				)}
				{!defesa && !buscarTrabalhos && (
					<label className="full">
						<span>Discente</span>
						<Select
							// Ao fechar depois de editar, o formulário ainda guarda o TCC editado, que não está na
							// lista de agendamento (já tem defesa): sem a guarda, o MUI avisa "out-of-range value".
							value={trabalhos.some((t) => String(t.id_tcc) === form.tcc) ? form.tcc : ""}
							displayEmpty
							onChange={(e) => {
								const novoTcc = e.target.value;
								const t = trabalhos.find((x) => String(x.id_tcc) === novoTcc);
								setForm((f) => ({
									...f,
									tcc: novoTcc,
									orientador: orientadorFixo?.codigo ?? t?.orientador?.codigo ?? "",
									avaliador1: "",
									avaliador2: "",
								}));
							}}
						>
							{trabalhos.map((t) => (
								<option key={t.id_tcc} value={String(t.id_tcc)}>
									{`${t.nome} · ${t.fase === 2 ? "TCC II" : "TCC I"}`}
								</option>
							))}
						</Select>
					</label>
				)}

				{/* Orientador */}
				{orientadorFixo || orientadorDoTcc ? (
					// Perfil de orientador (fixo) ou TCC com orientador definido → somente-leitura
					<label className="full">
						<span>Orientador</span>
						<Input value={nomeOrientador || form.orientador} readOnly />
					</label>
				) : (
					// Coordenador criando/editando defesa cujo TCC ainda não tem orientador → selector
					<label className="full">
						<span>Orientador</span>
						<Select value={form.orientador} onChange={(e) => alterar("orientador")(e.target.value)} displayEmpty>
							<option value="">Selecione o orientador…</option>
							{opcoesOrientador.map(([codigo, nome]) => (
								<option key={codigo} value={codigo}>
									{nome}
								</option>
							))}
						</Select>
					</label>
				)}

				{/* Avaliadores — antes de data/hora */}
				{seletorAvaliador("avaliador1", "Primeiro avaliador")}
				{seletorAvaliador("avaliador2", "Segundo avaliador")}
			</div>

			{/* Horários em comum (tiles) ou mensagens de estado */}
			{renderHorarios()}

			{/* Data/hora manual + toggle Selecionar manualmente */}
			{renderDataHoraManual()}

			{/* Local — sempre visível */}
			<div className="form-grid dialog-form" style={{ marginTop: 16 }}>
				<label className="full">
					<span>Local</span>
					<Input value={form.local} onChange={(e) => alterar("local")(e.target.value)} placeholder="Sala ou link da videoconferência" />
				</label>
			</div>

			{!defesa && !buscarTrabalhos && trabalhos.length === 0 && (
				<Alert severity="info" sx={{ mt: 2 }}>
					Não há trabalhos com orientador no período selecionado.
				</Alert>
			)}
		</ModalDialog>
	);
}
