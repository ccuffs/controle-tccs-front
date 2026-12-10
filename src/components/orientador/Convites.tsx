import { useEffect, useMemo, useState } from "react";
import { Tab, Tabs } from "@mui/material";
import { useVoltar } from "../../hooks/useVoltar";
import { useDocenteAtual } from "../../hooks/useDocenteAtual";
import { usePerfilAtual } from "../../hooks/usePerfilAtual";
import { useNotificacoes } from "../../contexts/NotificacoesContext";
import { usePeriodo } from "../../contexts/PeriodoContext";
import convitesService from "../../services/convites-service";
import temasTccService from "../../services/temas-tcc-service";
import type { TemaTcc } from "../../types/tema-tcc";
import { textoVagas, vagasDoTema } from "../../utils/vagas";
import type { Convite } from "../../types/convite";
import { getErrorMessage } from "../../utils/apiError";
import { dataEvento, motivoEncerramento, situacaoConvite } from "../../utils/formatos";
import {
	Avatar,
	Button,
	Card,
	ConfirmDialog,
	EmptyState,
	Icon,
	ModalDialog,
	PageHeader,
	PhaseChip,
	PlainButton,
	Select,
	StatusChip,
	Surface,
	Textarea,
	useNotice,
} from "../ui";

type Aba = "pendentes" | "respondidos" | "todos";
const POR_PAGINA = 20;
/** Tamanho da coluna `convite.mensagem_feedback`. */
const LIMITE_MOTIVO = 255;

const chave = (c: Convite) => `${c.id_tcc}-${c.codigo_docente}-${c.fase}-${c.orientacao}`;
const pendente = (c: Convite) => c.data_feedback === null;

function recebidoEm(iso: string): string {
	const d = new Date(iso);
	const hoje = new Date();
	const ontem = new Date(Date.now() - 24 * 60 * 60 * 1000);
	const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
	if (d.toDateString() === hoje.toDateString()) return `Recebido hoje, ${hora}`;
	if (d.toDateString() === ontem.toDateString()) return `Recebido ontem, ${hora}`;
	return `Recebido em ${d.toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: d.getFullYear() === hoje.getFullYear() ? undefined : "numeric" })}`;
}

function Tipo({ convite }: { convite: Convite }) {
	return (
		<StatusChip type="neutral">
			<Icon name={convite.orientacao ? "handshake" : "groups"} size={15} />
			{convite.orientacao ? "Orientação" : "Banca"}
		</StatusChip>
	);
}

function Resposta({ convite }: { convite: Convite }) {
	if (pendente(convite)) return <StatusChip type="warning">Pendente</StatusChip>;
	// Encerrado pela coordenação ou pela desistência do TCC: não é resposta do docente.
	if (situacaoConvite(convite) === "encerrado") return <StatusChip type="neutral">Encerrado</StatusChip>;
	return convite.aceito ? <StatusChip type="success">Aceito</StatusChip> : <StatusChip type="danger">Recusado</StatusChip>;
}

/** Convites recebidos pelo docente (imagem convites_orientador.png). Também usada no perfil Banca. */
export default function Convites() {
	const notificar = useNotice();
	const voltar = useVoltar();
	const perfil = usePerfilAtual();
	const { codigo } = useDocenteAtual();
	const { filtro, escolha } = usePeriodo();
	const { recarregar: recarregarNotificacoes } = useNotificacoes();
	const [convites, setConvites] = useState<Convite[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [recarregar, setRecarregar] = useState(0);
	const [aba, setAba] = useState<Aba>("pendentes");
	const [limite, setLimite] = useState(POR_PAGINA);
	const [detalhe, setDetalhe] = useState<Convite | null>(null);
	const [recusar, setRecusar] = useState<Convite | null>(null);
	const [motivo, setMotivo] = useState("");
	const [ocupado, setOcupado] = useState(false);
	/** Aceite de orientação: o docente confirma (ou troca) o tema de onde sai a vaga. */
	const [aceitar, setAceitar] = useState<Convite | null>(null);
	const [temaAceite, setTemaAceite] = useState("");
	const [meusTemas, setMeusTemas] = useState<TemaTcc[]>([]);
	const [carregandoTemas, setCarregandoTemas] = useState(false);

	useEffect(() => {
		if (!codigo || !escolha) return;
		let ativo = true;
		setCarregando(true);
		convitesService
			.getConvitesDocente(codigo, filtro)
			.then((lista) => ativo && setConvites([...lista].sort((a, b) => b.data_envio.localeCompare(a.data_envio))))
			.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao carregar convites"), "error"))
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [codigo, escolha, filtro, recarregar, notificar]);

	useEffect(() => setLimite(POR_PAGINA), [aba]);

	const contagem = useMemo(
		() => ({
			pendentes: convites.filter(pendente).length,
			respondidos: convites.filter((c) => !pendente(c)).length,
			todos: convites.length,
		}),
		[convites],
	);
	const visiveis = convites.filter((c) => (aba === "todos" ? true : aba === "pendentes" ? pendente(c) : !pendente(c)));

	const responder = async (convite: Convite, aceito: boolean, mensagem?: string, idTema?: number | null) => {
		setOcupado(true);
		try {
			await convitesService.responderConvite(convite.id_tcc, convite.codigo_docente, convite.fase, aceito, mensagem, idTema);
			notificar(
				aceito
					? convite.orientacao
						? "Convite aceito. O discente foi adicionado aos seus orientandos."
						: "Convite de banca aceito."
					: "Convite recusado.",
			);
			setDetalhe(null);
			setRecusar(null);
			setAceitar(null);
			setMotivo("");
			setRecarregar((x) => x + 1);
			recarregarNotificacoes();
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível responder ao convite."), "error");
		} finally {
			setOcupado(false);
		}
	};

	/** Aceitar: convite de banca responde direto; o de orientação abre a confirmação do tema. */
	const iniciarAceite = (c: Convite) => {
		if (!c.orientacao) {
			void responder(c, true);
			return;
		}
		setAceitar(c);
		setTemaAceite(c.id_tema_tcc ? String(c.id_tema_tcc) : "");
		const tcc = c.trabalhoConclusao;
		if (!codigo || !tcc?.id_curso) {
			setMeusTemas([]);
			return;
		}
		setCarregandoTemas(true);
		temasTccService
			.getTemasPorCursoOrientador(codigo, Number(tcc.id_curso), tcc.ano ? { ano: tcc.ano, semestre: tcc.semestre } : null)
			.then((lista) => setMeusTemas(lista.filter((t) => t.ativo || t.id === c.id_tema_tcc)))
			.catch(() => setMeusTemas([]))
			.finally(() => setCarregandoTemas(false));
	};

	const nome = (c: Convite) => c.trabalhoConclusao?.dicente?.nome ?? c.trabalhoConclusao?.matricula ?? "Discente";
	const identificacao = (c: Convite) =>
		`${c.trabalhoConclusao?.matricula ?? ""}${c.trabalhoConclusao?.curso?.nome ? ` · ${c.trabalhoConclusao.curso.nome}` : ""}${
			c.trabalhoConclusao?.ano ? ` · ${c.trabalhoConclusao.ano}/${c.trabalhoConclusao.semestre}` : ""
		}`;

	return (
		<>
			<PageHeader
				voltar={voltar}
				title="Convites recebidos"
				description={
					perfil === "banca"
						? "Responda aos convites para participar de bancas."
						: "Responda aos convites de orientação e participação em bancas."
				}
			/>
			<Tabs className="segments" value={aba} onChange={(_, v: Aba) => setAba(v)}>
				<Tab value="pendentes" label={`Pendentes · ${contagem.pendentes}`} />
				<Tab value="respondidos" label={`Respondidos · ${contagem.respondidos}`} />
				<Tab value="todos" label={`Todos · ${contagem.todos}`} />
			</Tabs>
			<div className="invite-list">
				{visiveis.slice(0, limite).map((c) => (
					<Card className="card invite-card" key={chave(c)}>
						<Avatar nome={nome(c)} />
						<div className="invite-content">
							<div className="invite-name">
								<div>
									<h2>{nome(c)}</h2>
									<span className="mono">{identificacao(c)}</span>
								</div>
								<span className="invite-date">{recebidoEm(c.data_envio)}</span>
							</div>
							<div className="chips">
								<Tipo convite={c} />
								<PhaseChip fase={c.fase} />
								{!pendente(c) && <Resposta convite={c} />}
							</div>
							{c.orientacao && c.temaTcc && (
								<span className="meta-line">
									<Icon name="menu_book" size={15} />
									Tema: {c.temaTcc.descricao}
								</span>
							)}
							{c.mensagem_envio && <blockquote>“{c.mensagem_envio}”</blockquote>}
							{pendente(c) ? (
								<div className="invite-actions">
									<Button icon="check" onClick={() => iniciarAceite(c)} disabled={ocupado}>
										Aceitar
									</Button>
									<Button variant="secondary" icon="close" onClick={() => setRecusar(c)} disabled={ocupado}>
										Recusar
									</Button>
									<PlainButton className="text-link" onClick={() => setDetalhe(c)}>
										Ver detalhes
									</PlainButton>
								</div>
							) : (
								<div className="invite-actions">
									<PlainButton className="text-link" onClick={() => setDetalhe(c)}>
										Ver detalhes
									</PlainButton>
								</div>
							)}
						</div>
					</Card>
				))}
				{!carregando && visiveis.length === 0 && (
					<Surface className="card">
						<EmptyState
							icon={aba === "respondidos" ? "mark_email_read" : "inbox"}
							title={aba === "respondidos" ? "Nenhum convite respondido" : "Nenhum convite pendente"}
							text={
								aba === "respondidos"
									? "Os convites aparecerão aqui depois que você aceitar ou recusar."
									: "Você está em dia com todos os convites recebidos."
							}
						/>
					</Surface>
				)}
				{visiveis.length > limite && (
					<Button variant="tertiary" onClick={() => setLimite((x) => x + POR_PAGINA)}>
						Mostrar mais ({visiveis.length - limite})
					</Button>
				)}
			</div>

			<ModalDialog
				open={Boolean(detalhe)}
				onClose={() => setDetalhe(null)}
				icon={detalhe?.orientacao ? "handshake" : "groups"}
				header={
					detalhe && (
						<div className="chips">
							<Resposta convite={detalhe} />
							<Tipo convite={detalhe} />
							<PhaseChip fase={detalhe.fase} />
						</div>
					)
				}
				title={detalhe ? `Convite de ${detalhe.orientacao ? "orientação" : "banca"}` : ""}
				description={detalhe ? recebidoEm(detalhe.data_envio) : ""}
				actions={
					detalhe && pendente(detalhe) ? (
						<>
							<Button variant="secondary" icon="close" onClick={() => setRecusar(detalhe)} disabled={ocupado}>
								Recusar
							</Button>
							<Button icon="check" onClick={() => iniciarAceite(detalhe)} disabled={ocupado}>
								Aceitar convite
							</Button>
						</>
					) : (
						<Button variant="secondary" onClick={() => setDetalhe(null)}>
							Fechar
						</Button>
					)
				}
			>
				{detalhe && (
					<>
						<div className="invite-detail-person">
							<Avatar nome={nome(detalhe)} />
							<div>
								<strong>{nome(detalhe)}</strong>
								<span className="mono">{identificacao(detalhe)}</span>
							</div>
						</div>
						{detalhe.trabalhoConclusao?.titulo && (
							<div className="orientation-content-preview">
								<div>
									<span>TÍTULO</span>
									<strong>{detalhe.trabalhoConclusao.titulo}</strong>
								</div>
							</div>
						)}
						{detalhe.orientacao && detalhe.temaTcc && (
							<div className="orientation-content-preview">
								<div>
									<span>{pendente(detalhe) ? "TEMA ESCOLHIDO PELO DISCENTE" : "TEMA"}</span>
									<strong>{detalhe.temaTcc.descricao}</strong>
								</div>
							</div>
						)}
						<div className="invite-detail-message" style={{ marginTop: 14 }}>
							<span>MENSAGEM DO DISCENTE</span>
							<p>“{detalhe.mensagem_envio || "Sem mensagem."}”</p>
							<small className="invite-detail-date">Convite enviado em {dataEvento(detalhe.data_envio)}</small>
						</div>
						{!pendente(detalhe) && (
							<div className="invite-detail-message" style={{ marginTop: 10 }}>
								{situacaoConvite(detalhe) === "encerrado" ? (
									<>
										<span>ENCERRAMENTO</span>
										<small className="invite-detail-date">
											Encerrado {motivoEncerramento(detalhe)} em {dataEvento(detalhe.data_feedback)}
										</small>
									</>
								) : (
									<>
										<span>SUA RESPOSTA</span>
										{detalhe.mensagem_feedback && <p>{detalhe.mensagem_feedback}</p>}
										<small className="invite-detail-date">
											{detalhe.aceito ? "Aceito" : "Recusado"} em {dataEvento(detalhe.data_feedback)}
										</small>
									</>
								)}
							</div>
						)}
					</>
				)}
			</ModalDialog>

			<ConfirmDialog
				open={Boolean(aceitar)}
				title="Aceitar orientação"
				description={aceitar ? `Aceitar orientar ${nome(aceitar)}?` : ""}
				confirmLabel="Aceitar"
				danger={false}
				busy={ocupado || carregandoTemas}
				onConfirm={() => aceitar && responder(aceitar, true, undefined, temaAceite ? Number(temaAceite) : null)}
				onClose={() => setAceitar(null)}
			>
				<label className="textarea-label">
					<span>Tema da orientação</span>
					<Select value={temaAceite} onChange={(e) => setTemaAceite(e.target.value)} disabled={carregandoTemas}>
						<option value="">Sem tema (desconta só das vagas gerais)</option>
						{/* Enquanto os temas carregam, o sugerido já fica como opção (o Select exige o valor na lista). */}
						{aceitar?.temaTcc && !meusTemas.some((t) => t.id === aceitar.temaTcc?.id) && (
							<option value={String(aceitar.temaTcc.id)}>{aceitar.temaTcc.descricao}</option>
						)}
						{meusTemas.map((t) => (
							<option key={t.id} value={String(t.id)}>
								{`${t.descricao} · ${t.areaTcc?.descricao ?? "—"} · ${textoVagas(vagasDoTema(t))}`}
							</option>
						))}
					</Select>
					<small>
						{aceitar?.temaTcc ? "O discente escolheu um tema; você pode trocar. " : ""}
						{Number(aceitar?.trabalhoConclusao?.fase ?? aceitar?.fase) === 1
							? "No TCC I, o aceite desconta 1 vaga do tema, da área dele e do geral."
							: "No TCC II o aceite não desconta vagas."}
					</small>
				</label>
			</ConfirmDialog>

			<ConfirmDialog
				open={Boolean(recusar)}
				title="Recusar convite"
				description={recusar ? `Recusar o convite de ${recusar.orientacao ? "orientação" : "banca"} de ${nome(recusar)}?` : ""}
				confirmLabel="Recusar"
				busy={ocupado}
				onConfirm={() => recusar && responder(recusar, false, motivo)}
				onClose={() => {
					setRecusar(null);
					setMotivo("");
				}}
			>
				<label className="textarea-label">
					<span>Motivo (opcional)</span>
					<Textarea
						rows={3}
						value={motivo}
						placeholder="Ex.: sem disponibilidade neste semestre"
						onChange={(e) => setMotivo(e.target.value.slice(0, LIMITE_MOTIVO))}
					/>
					<small>
						{motivo.length} / {LIMITE_MOTIVO} · o discente verá este texto
					</small>
				</label>
			</ConfirmDialog>
		</>
	);
}
