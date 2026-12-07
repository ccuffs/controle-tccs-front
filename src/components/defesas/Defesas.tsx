import { useEffect, useState } from "react";
import { useFiltrosUrl } from "../../hooks/useFiltrosUrl";
import { useVoltar } from "../../hooks/useVoltar";
import { usePeriodo } from "../../contexts/PeriodoContext";
import { nomeCurso, useCursosCoordenacao } from "../../hooks/useCursosCoordenacao";
import acompanhamentoService from "../../services/acompanhamento-service";
import { abrirAta, cancelarDefesa } from "../../services/defesas-acoes";
import visaoGeralService from "../../services/visao-geral-service";
import type { ItemAcompanhamento } from "../../types/acompanhamento";
import type { DefesaAgenda } from "../../types/dashboard";
import { getErrorMessage } from "../../utils/apiError";
import { dataBr } from "../../utils/formatos";
import { Button, ConfirmDialog, FilterBar, FilterField, Input, ModalDialog, PageHeader, Select, useNotice } from "../ui";
import AgendamentoDialog from "./AgendamentoDialog";
import DefenseList from "./DefenseList";
import HistoricoDefesa from "./HistoricoDefesa";

const TODOS = "__todos__";
/** Lista fixa vazia (estável entre renderizações): na coordenação os trabalhos vêm da busca. */
const SEM_TRABALHOS: ItemAcompanhamento[] = [];

/** Agenda de defesas do curso (imagem defesas_coordenador.png). */
export default function Defesas() {
	const notificar = useNotice();
	const voltar = useVoltar();
	const { filtro, periodoEfetivo: selecionado } = usePeriodo();
	const { cursos, padrao, podeVerTodos } = useCursosCoordenacao();

	// Filtros na URL: voltar a esta tela ou recarregá-la os mantém. Curso: ausente = padrão do
	// usuário; vazio = todos (só o administrador).
	const [params, mudarFiltros] = useFiltrosUrl();
	const status = params.get("status") ?? "";
	const fase = params.get("fase") ?? "";
	const curso = params.get("curso");
	const cursoEfetivo = curso ?? padrao;
	const setCurso = (valor: string) => mudarFiltros({ curso: valor });
	const setStatus = (valor: string) => mudarFiltros({ status: valor || null });
	const setFase = (valor: string) => mudarFiltros({ fase: valor || null });
	const [defesas, setDefesas] = useState<DefesaAgenda[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [recarregar, setRecarregar] = useState(0);

	const [dialogo, setDialogo] = useState<{ defesa: DefesaAgenda | null } | null>(null);
	const [cancelar, setCancelar] = useState<DefesaAgenda | null>(null);
	const [compartilhar, setCompartilhar] = useState(false);
	// Link da agenda pública (sem login) do curso escolhido; não existe para "Todos os cursos".
	const linkAgenda = cursoEfetivo ? new URL(`/agenda-defesas/${cursoEfetivo}`, window.location.origin).toString() : "";
	const copiarLink = async () => {
		try {
			await navigator.clipboard.writeText(linkAgenda);
			notificar("Link copiado.");
		} catch {
			notificar("Não foi possível copiar. Selecione o link e copie manualmente.", "warning");
		}
	};
	const [ocupado, setOcupado] = useState(false);

	useEffect(() => {
		let ativo = true;
		setCarregando(true);
		visaoGeralService
			.defesas(
				{ ...filtro, fase, id_curso: cursoEfetivo },
				{ incluir_historico: true, status: status || undefined },
			)
			.then((r) => ativo && setDefesas(r.itens))
			.catch((e) => {
				if (!ativo) return;
				setDefesas([]);
				notificar(getErrorMessage(e, "Erro ao carregar as defesas"), "error");
			})
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [filtro, status, fase, cursoEfetivo, recarregar, notificar]);

	/** TCCs do período com orientador e sem defesa marcada, buscados no servidor (20 por vez). */
	const buscarTrabalhos = async (q: string): Promise<ItemAcompanhamento[]> => {
		if (!selecionado) return [];
		const r = await acompanhamentoService.listarAcompanhamento({
			q: q || undefined,
			ano: String(selecionado.ano),
			semestre: String(selecionado.semestre),
			id_curso: cursoEfetivo || undefined,
			com_orientador: "true",
			sem_defesa: "true",
			situacao: "ativos",
			limite: 20,
		});
		return r.itens;
	};

	const abrirNovo = () => {
		if (!selecionado) return;
		setDialogo({ defesa: null });
	};

	const confirmarCancelamento = async () => {
		if (!cancelar) return;
		setOcupado(true);
		try {
			await cancelarDefesa(cancelar.id_tcc, cancelar.fase);
			notificar("Defesa cancelada. A banca foi mantida, sem data.");
			setCancelar(null);
			setRecarregar((x) => x + 1);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível cancelar a defesa."), "error");
		} finally {
			setOcupado(false);
		}
	};

	const limpar = () => mudarFiltros({ status: null, fase: null, curso: null });

	return (
		<>
			<PageHeader
				voltar={voltar}
				title="Defesas"
				description="Acompanhe agendamentos, bancas e resultados do curso."
				action={
					<>
						<Button
							variant="secondary"
							icon="share"
							onClick={() => setCompartilhar(true)}
							disabled={!cursoEfetivo}
							title={cursoEfetivo ? undefined : "Escolha um curso para compartilhar a agenda"}
						>
							Agenda pública
						</Button>
						<Button icon="calendar_add_on" onClick={abrirNovo}>
							Agendar defesa
						</Button>
					</>
				}
			/>
			<FilterBar onClear={limpar}>
				<FilterField label="Curso">
					<Select value={cursoEfetivo || TODOS} onChange={(e) => setCurso(e.target.value === TODOS ? "" : e.target.value)}>
						{podeVerTodos && cursos.length !== 1 && <option value={TODOS}>Todos os cursos</option>}
						{cursos.map((c) => (
							<option key={c.id} value={String(c.id)}>
								{nomeCurso(c)}
							</option>
						))}
					</Select>
				</FilterField>
				<FilterField label="Status">
					<Select value={status || TODOS} onChange={(e) => setStatus(e.target.value === TODOS ? "" : e.target.value)}>
						<option value={TODOS}>Todas as defesas</option>
						<option value="agendada">Agendada</option>
						<option value="aguardando_confirmacao">Aguardando confirmação</option>
						<option value="concluida">Concluída</option>
					</Select>
				</FilterField>
				<FilterField label="Fase">
					<Select value={fase || TODOS} onChange={(e) => setFase(e.target.value === TODOS ? "" : e.target.value)}>
						<option value={TODOS}>Todas as fases</option>
						<option value="1">Projeto (TCC I)</option>
						<option value="2">TCC (TCC II)</option>
					</Select>
				</FilterField>
			</FilterBar>

			<DefenseList
				defesas={defesas}
				titulo="Defesas"
				subtitulo={carregando ? "Carregando…" : `${defesas.length} ${defesas.length === 1 ? "defesa encontrada" : "defesas encontradas"}`}
				carregando={carregando}
				extraDetalhe={(d) => <HistoricoDefesa defesa={d} />}
				acoesDetalhe={(d, fechar) => (
					<>
						<Button
							variant="secondary"
							icon="edit_calendar"
							onClick={() => {
								fechar();
								setDialogo({ defesa: d });
							}}
						>
							Editar
						</Button>
						<Button
							variant="secondary"
							icon="picture_as_pdf"
							onClick={() => abrirAta(d.id_tcc, d.fase, d.local).catch((e) => notificar(getErrorMessage(e, "Erro ao gerar a ata."), "error"))}
						>
							Gerar ata
						</Button>
						{d.status !== "concluida" && (
							<Button
								variant="danger"
								icon="event_busy"
								onClick={() => {
									fechar();
									setCancelar(d);
								}}
							>
								Cancelar defesa
							</Button>
						)}
					</>
				)}
			/>

			<AgendamentoDialog
				open={Boolean(dialogo)}
				defesa={dialogo?.defesa ?? null}
				trabalhos={SEM_TRABALHOS}
				buscarTrabalhos={buscarTrabalhos}
				onClose={() => setDialogo(null)}
				onSalvo={() => {
					setDialogo(null);
					setRecarregar((x) => x + 1);
				}}
			/>

			<ModalDialog
				open={compartilhar}
				onClose={() => setCompartilhar(false)}
				icon="share"
				title="Agenda pública de defesas"
				description="Qualquer pessoa com o link vê as defesas do curso (discente, título, orientador, banca, data e local), sem notas e sem precisar entrar no sistema."
				actions={
					<>
						<Button variant="secondary" icon="open_in_new" onClick={() => window.open(linkAgenda, "_blank", "noopener")}>
							Abrir
						</Button>
						<Button icon="content_copy" onClick={copiarLink}>
							Copiar link
						</Button>
					</>
				}
			>
				<div className="form-grid dialog-form" style={{ marginTop: 16 }}>
					<label className="full">
						<span>Link</span>
						<Input value={linkAgenda} readOnly onFocus={(e) => e.target.select()} />
					</label>
				</div>
			</ModalDialog>

			<ConfirmDialog
				open={Boolean(cancelar)}
				title="Cancelar defesa"
				description={
					cancelar
						? `A defesa de ${cancelar.estudante} em ${dataBr(cancelar.data)} às ${cancelar.hora} será cancelada. A banca é mantida e poderá ser reagendada.`
						: ""
				}
				confirmLabel="Cancelar defesa"
				busy={ocupado}
				onConfirm={confirmarCancelamento}
				onClose={() => setCancelar(null)}
			/>
		</>
	);
}
