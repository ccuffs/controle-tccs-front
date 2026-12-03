import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { useAuth } from "../../contexts/AuthContext";
import { useDocenteAtual } from "../../hooks/useDocenteAtual";
import { useOrigem } from "../../hooks/useVoltar";
import type { ConfirmacaoMembro, DefesaAgenda, StatusDefesa } from "../../types/dashboard";
import { dataBr } from "../../utils/formatos";
import { NAVEGACAO, caminhoDoItem, perfilDaUrl, perfisDoUsuario } from "../layout/navegacao";
import { Avatar, Button, Icon, PhaseChip, SideDrawer, StatusChip, type StatusTone } from "../ui";

export const STATUS_DEFESA: Record<StatusDefesa, { rotulo: string; tom: StatusTone }> = {
	agendada: { rotulo: "Agendada", tom: "success" },
	aguardando_confirmacao: { rotulo: "Aguardando confirmação", tom: "warning" },
	concluida: { rotulo: "Concluída", tom: "info" },
};

const CONFIRMACAO: Record<ConfirmacaoMembro, { rotulo: string; tom: StatusTone }> = {
	confirmado: { rotulo: "Confirmado", tom: "success" },
	pendente: { rotulo: "Pendente", tom: "warning" },
	recusado: { rotulo: "Recusado", tom: "danger" },
};

const formatarNota = (nota: number) => nota.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Chave com que a tela de Avaliações abre direto uma defesa (estado `avaliar` da navegação). */
export const chaveAvaliacao = (d: Pick<DefesaAgenda, "id_tcc" | "fase">) => `${d.id_tcc}-${d.fase}`;

/**
 * Leva à avaliação da defesa (perfil Orientador) quando o discente é orientado pelo usuário logado.
 * O "Voltar" da avaliação retorna à tela em que o painel estava aberto.
 */
function BotaoAvaliacao({ defesa }: { defesa: DefesaAgenda }) {
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const { codigo } = useDocenteAtual();
	const perfil = perfilDaUrl(pathname);
	const tela = perfil ? NAVEGACAO[perfil].find((item) => pathname.startsWith(caminhoDoItem(perfil, item))) : undefined;
	const origem = useOrigem(tela?.rotulo ?? "Voltar");

	const orienta =
		defesa.papel_docente === "orientador" ||
		(codigo !== null && defesa.membros.some((m) => m.papel === "orientador" && m.codigo === codigo));
	if (!orienta) return null;

	const avaliada = defesa.membros.length > 0 && defesa.membros.every((m) => m.avaliacao !== null);
	return (
		<Button icon="fact_check" onClick={() => navigate("/orientador/avaliacoes", { state: { ...origem, avaliar: chaveAvaliacao(defesa) } })}>
			{avaliada ? "Revisar avaliação" : "Avaliar defesa"}
		</Button>
	);
}

interface DefenseDetailDrawerProps {
	defesa: DefesaAgenda | null;
	onClose: () => void;
	/** Botões do rodapé; sem eles, mostra apenas "Fechar". */
	acoes?: ReactNode;
	/** Conteúdo extra no fim do painel (ex.: histórico). */
	extra?: ReactNode;
	/**
	 * Defesa de outro orientador vista na agenda completa ou na disponibilidade em consulta:
	 * sem notas e sem a seção de pendências e avaliação.
	 */
	restrito?: boolean;
}

export default function DefenseDetailDrawer({ defesa, onClose, acoes, extra, restrito = false }: DefenseDetailDrawerProps) {
	const { gruposUsuario } = useAuth();
	// A tela de Avaliações é do perfil Orientador.
	const podeAvaliar = perfisDoUsuario(gruposUsuario).includes("orientador");
	const status = defesa ? STATUS_DEFESA[defesa.status] : null;
	const notaMedia = restrito ? null : (defesa?.nota_media ?? null);
	const membrosBanca = defesa?.membros.filter((m) => m.papel === "banca") ?? [];
	const confirmados = membrosBanca.filter((m) => m.confirmacao === "confirmado").length;
	const pendentes = membrosBanca.filter((m) => m.confirmacao !== "confirmado");
	const orientadorPrimeiro = defesa ? [...defesa.membros].sort((a, b) => (a.papel === "orientador" ? -1 : b.papel === "orientador" ? 1 : 0)) : [];

	return (
		<SideDrawer
			open={Boolean(defesa)}
			onClose={onClose}
			eyebrow="DETALHES DA DEFESA"
			title={defesa?.estudante ?? ""}
			className="defense-drawer"
			footerClassName="defense-actions"
			footer={
				<>
					{acoes ?? (
						<Button variant="secondary" onClick={onClose}>
							Fechar
						</Button>
					)}
					{defesa && podeAvaliar && !restrito && <BotaoAvaliacao defesa={defesa} />}
				</>
			}
		>
			{defesa && status && (
				<>
					<div className="defense-detail-hero">
						<div>
							<div className="chips">
								<PhaseChip fase={defesa.fase} />
								<StatusChip type={status.tom}>{status.rotulo}</StatusChip>
							</div>
							<h3>{defesa.titulo || "Título não informado"}</h3>
							<span className="mono">
								{defesa.matricula} · {defesa.ano}/{defesa.semestre}
							</span>
						</div>
					</div>
					<section className="defense-facts">
						<div>
							<Icon name="calendar_month" />
							<span>
								Data e hora
								<strong>
									{dataBr(defesa.data)} · {defesa.hora}
								</strong>
							</span>
						</div>
						<div>
							<Icon name="location_on" />
							<span>
								Local<strong>{defesa.local || "A definir"}</strong>
							</span>
						</div>
						<div>
							<Icon name={notaMedia !== null ? "grade" : "groups"} />
							<span>
								{notaMedia !== null ? "Nota média" : "Banca"}
								<strong>
									{notaMedia !== null ? formatarNota(notaMedia) : `${confirmados} de ${membrosBanca.length} confirmados`}
								</strong>
							</span>
						</div>
					</section>
					<section className="drawer-section defense-people">
						<div className="drawer-section-title">
							<h3>Orientador e banca</h3>
						</div>
						{orientadorPrimeiro.map((membro) => {
							const confirmacao = CONFIRMACAO[membro.confirmacao];
							return (
								<div className="defense-person" key={`${membro.papel}-${membro.codigo}`}>
									<Avatar nome={membro.nome} size="small" />
									<div>
										<strong>{membro.nome}</strong>
										<span>
											{membro.papel === "orientador" ? "Orientador" : membro.externo ? "Membro externo" : "Membro da banca"}
											{membro.avaliacao !== null && !restrito ? ` · nota ${formatarNota(membro.avaliacao)}` : ""}
										</span>
									</div>
									{membro.externo && (
										<StatusChip type="neutral">
											<Icon name="domain" size={13} />
											Externo
										</StatusChip>
									)}
									<StatusChip type={confirmacao.tom}>{confirmacao.rotulo}</StatusChip>
								</div>
							);
						})}
					</section>
					{!restrito && (
						<section className="drawer-section">
							<h3>Pendências e avaliação</h3>
							{defesa.status === "concluida" ? (
								<div className="readonly-box success-box">
									<Icon name="check_circle" />
									<span>Avaliação registrada por todos os membros.</span>
								</div>
							) : pendentes.length > 0 ? (
								<div className="readonly-box warning-box">
									<Icon name="notification_important" />
									<span>
										{pendentes.length === 1
											? "Um convite de banca ainda aguarda resposta ou foi recusado."
											: `${pendentes.length} convites de banca aguardam resposta ou foram recusados.`}
									</span>
								</div>
							) : (
								<div className="readonly-box success-box">
									<Icon name="check_circle" />
									<span>Banca confirmada. A avaliação será liberada no dia da defesa.</span>
								</div>
							)}
						</section>
					)}
					{extra}
				</>
			)}
		</SideDrawer>
	);
}
