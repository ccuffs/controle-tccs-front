import { useEffect, useState, type ReactNode } from "react";
import { Alert } from "@mui/material";
import { usePrazosTcc } from "../../hooks/usePrazosTcc";
import type { MarcoPrazo } from "../../types/calendario";
import { progressoEtapa } from "../../utils/etapas";
import { dataBr, diaMes } from "../../utils/formatos";
import TccStepper, { type ContextoTcc } from "../modulo-dicente/TccStepper";
import { dataDesistencia } from "../orientacoes/AcaoDesistencia";
import { Icon, PlainButton, Surface } from "../ui";

interface Passo {
	rotulo: string;
	/** Etapa do stepper aberta ao clicar no passo. */
	etapa: number;
	etapas: number[];
	/** Passo "Aguardar aceite": mesma etapa 0, ativo enquanto o convite estiver pendente. */
	aguardandoAceite?: boolean;
	descricao: string;
	/** Marco do Calendário do semestre cujo prazo vale para o passo. */
	marco?: MarcoPrazo;
}

const PASSOS: Record<number, Passo[]> = {
	1: [
		{ rotulo: "Escolher orientador e tema", etapa: 0, etapas: [0], marco: "CONVITE_ORIENTADOR", descricao: "Explore os temas ofertados e envie um convite de orientação." },
		{ rotulo: "Aguardar aceite", etapa: 0, etapas: [0], aguardandoAceite: true, descricao: "Acompanhe aqui os convites de orientação enviados e a resposta de cada docente." },
		{ rotulo: "Tema, título e resumo", etapa: 1, etapas: [1, 2, 3], marco: "TEMA_TITULO_RESUMO", descricao: "Conte-nos sobre seu projeto. Você pode preencher cada campo em momentos diferentes." },
		{ rotulo: "Banca do projeto", etapa: 4, etapas: [4], marco: "CONVITE_BANCA", descricao: "Convide dois membros para a banca e acompanhe cada resposta." },
		{ rotulo: "Agendar defesa", etapa: 5, etapas: [5], marco: "AGENDAMENTO_DEFESA", descricao: "Escolha um horário em comum entre o orientador e a banca." },
		{ rotulo: "Defesa e resultado", etapa: 6, etapas: [6], marco: "ENTREGA_FINAL", descricao: "Acompanhe a defesa agendada e o resultado da avaliação." },
	],
	2: [
		{ rotulo: "Seminário de andamento", etapa: 6, etapas: [6], marco: "SEMINARIO", descricao: "Registre o andamento do trabalho apresentado no seminário." },
		{ rotulo: "Banca final", etapa: 7, etapas: [7], marco: "CONVITE_BANCA", descricao: "Convide dois membros para a banca de avaliação final." },
		{ rotulo: "Agendar defesa final", etapa: 8, etapas: [8], marco: "AGENDAMENTO_DEFESA", descricao: "Escolha um horário em comum para a defesa final." },
		{ rotulo: "Defesa e resultado", etapa: 9, etapas: [9], marco: "ENTREGA_FINAL", descricao: "Acompanhe a defesa final e o resultado da avaliação." },
	],
};

interface JornadaTccProps {
	/** Etapa aberta no stepper (passo escolhido na lista). */
	etapaAtual: number;
	setEtapaAtual: (etapa: number) => void;
	carregando?: boolean;
	/** Modo consulta: TCC de um discente visto pela equipe (sem alterações). */
	idTcc?: number;
	/** Conteúdo entre o cartão da oferta e a jornada (ex.: aviso de somente leitura). */
	aviso?: ReactNode;
	/** Modo consulta pelo próprio discente (período anterior): cabeçalho do TCC, não do aluno. */
	consultaPropria?: boolean;
	onContexto?: (contexto: ContextoTcc) => void;
}

/**
 * Jornada do TCC: cartão da oferta, lista de passos e conteúdo do stepper. Usada no "Meu TCC" do
 * discente e, em modo consulta, pela equipe que acompanha a jornada de um discente.
 */
export default function JornadaTcc({
	etapaAtual,
	setEtapaAtual,
	carregando = false,
	idTcc,
	aviso,
	consultaPropria = false,
	onContexto,
}: JornadaTccProps) {
	const [contexto, setContexto] = useState<ContextoTcc | null>(null);
	const consulta = idTcc !== undefined;
	// Passo clicado na lista: "Escolher orientador" e "Aguardar aceite" são a mesma etapa (0), então
	// só a etapa não basta para saber qual dos dois mostrar.
	const [passoEscolhido, setPassoEscolhido] = useState<number | null>(null);
	useEffect(() => setPassoEscolhido(null), [idTcc]);

	const fase = contexto?.fase ?? 1;
	const passos = PASSOS[fase] ?? PASSOS[1] ?? [];
	const etapaSalva = contexto?.etapaSalva ?? etapaAtual;
	// O TCC II começa no seminário (etapa 6): etapas gravadas abaixo disso (projeto ainda não aprovado) caem nele.
	const etapaVista = fase === 2 ? Math.max(etapaAtual, 6) : etapaAtual;
	const indiceAtivo = (() => {
		// Vale o passo clicado enquanto a etapa aberta for a dele (o stepper pode avançar a etapa).
		const escolhido = passoEscolhido !== null ? passos[passoEscolhido] : undefined;
		if (escolhido && passoEscolhido !== null && escolhido.etapas.includes(etapaVista)) return passoEscolhido;
		const i = passos.findIndex((p) =>
			p.etapas.includes(etapaVista) && (p.etapas[0] !== 0 || Boolean(p.aguardandoAceite) === Boolean(contexto?.convitePendente)),
		);
		return i >= 0 ? i : passos.findIndex((p) => p.etapas.includes(etapaVista));
	})();
	const passoAtivo = indiceAtivo >= 0 ? passos[indiceAtivo] : undefined;
	// "Aguardar aceite" só existe depois de algum convite de orientação.
	const liberado = (p: Passo) =>
		p.etapa <= Math.max(etapaSalva, etapaAtual) && (!p.aguardandoAceite || Boolean(contexto?.temConviteOrientacao));
	// TCC concluído em período anterior ou TCC antigo aguardando escolha: sem passos nem cabeçalho de etapa.
	// Consulta de um TCC que não foi encontrado (ou sem acesso): só a mensagem de erro do stepper.
	const indisponivel = consulta && Boolean(contexto && !contexto.carregando && !contexto.idTcc);
	const semJornada = Boolean(contexto && contexto.situacao !== "jornada") || indisponivel;
	const progresso = contexto?.situacao === "concluido" ? 100 : progressoEtapa(fase, etapaSalva, contexto?.aprovado ?? false);
	const periodo = contexto?.ano ? `${contexto.ano}/${contexto.semestre}` : null;
	const rotuloFase = fase === 2 ? "TCC (TCC II)" : "Projeto (TCC I)";

	// Prazos do Calendário do semestre, calculados pela API com a mesma regra da coordenação e do
	// orientador (T2-DIS-01): "Até dd/mm" enquanto o marco não foi cumprido pela evidência (campos,
	// banca, defesa) e "Atrasado" com o prazo vencido (só no período atual e antes da aprovação).
	// O "concluído" visual dos passos continua pela etapa. Nada é bloqueado.
	const marcos = usePrazosTcc(contexto?.idTcc, contexto?.revisaoPrazos);
	// TCC desistente: sem prazos nem atrasos.
	const desistencia = contexto?.desistencia ?? null;
	const marcoDo = (p: Passo | undefined) => (p?.marco && !p.aguardandoAceite && !desistencia ? marcos[p.marco] : undefined);
	const prazoDo = (p: Passo | undefined) => marcoDo(p)?.data_limite ?? undefined;
	const atrasado = (p: Passo | undefined) => Boolean(marcoDo(p)?.atrasado);
	const emAberto = (p: Passo | undefined) => Boolean(prazoDo(p) && !marcoDo(p)?.cumprido);

	const receberContexto = (c: ContextoTcc) => {
		setContexto(c);
		onContexto?.(c);
	};

	return (
		<>
			<Surface className="student-offer card">
				{consulta && consultaPropria ? (
					<div>
						<span>CONSULTA{periodo ? ` · ${periodo}` : ""}</span>
						<h1>{indisponivel ? "TCC indisponível" : contexto?.idTcc ? rotuloFase : "Carregando…"}</h1>
						<p>{[contexto?.curso, periodo].filter(Boolean).join(" · ")}</p>
					</div>
				) : consulta ? (
					<div>
						<span>JORNADA DO DISCENTE</span>
						<h1>{contexto?.discente?.nome ?? contexto?.discente?.matricula ?? (indisponivel ? "TCC indisponível" : "Carregando…")}</h1>
						<p>{[contexto?.discente?.matricula, contexto?.discente ? rotuloFase : null, contexto?.curso, periodo].filter(Boolean).join(" · ")}</p>
					</div>
				) : (
					<div>
						<span>MINHA OFERTA ATUAL</span>
						<h1>{rotuloFase}</h1>
						<p>{[contexto?.curso, periodo].filter(Boolean).join(" · ") || "Carregando oferta…"}</p>
					</div>
				)}
				<div className="overall-progress">
					<div>
						<span>Progresso geral</span>
						<strong>{progresso}%</strong>
					</div>
					<div>
						<i style={{ width: `${progresso}%` }} />
					</div>
				</div>
			</Surface>
			{desistencia && (
				<Alert severity="info" icon={<Icon name="person_off" size={20} />} sx={{ mb: 2 }}>
					{consulta && !consultaPropria
						? `TCC encerrado por desistência em ${dataDesistencia(desistencia.em)}.`
						: `Seu TCC foi encerrado por desistência em ${dataDesistencia(desistencia.em)}. Não é possível alterar a jornada; se for um engano, fale com seu orientador ou com a coordenação.`}
					{desistencia.motivo ? ` Motivo: ${desistencia.motivo}` : ""}
				</Alert>
			)}
			{aviso}
			<div className={`journey-layout ${semJornada ? "sem-passos" : ""}`}>
				{/* O conteúdo mantém a mesma posição na árvore com ou sem a lista de passos (o stepper não é remontado). */}
				{!semJornada && (
					<Surface component="aside" className="card journey-steps">
						{passos.map((p, i) => {
							const estado = i < indiceAtivo ? "done" : i === indiceAtivo ? "active" : liberado(p) ? "" : "locked";
							return (
								<PlainButton
									key={p.rotulo}
									className={estado}
									onClick={() => {
										if (!liberado(p)) return;
										setPassoEscolhido(i);
										setEtapaAtual(p.etapa);
									}}
									disabled={!liberado(p)}
									aria-current={i === indiceAtivo ? "step" : undefined}
								>
									<span>{i < indiceAtivo ? <Icon name="check" size={16} /> : i + 1}</span>
									<div>
										<small>ETAPA {i + 1}</small>
										<strong>{p.rotulo}</strong>
										{estado === "locked" && (
											<em>
												<Icon name="lock" size={13} />
												{consulta ? "Ainda não alcançada" : "Conclua a etapa anterior"}
											</em>
										)}
										{atrasado(p) ? (
											<em className="prazo-passo atrasado">
												<Icon name="schedule" size={13} />
												{`Atrasado · prazo ${diaMes(prazoDo(p))}`}
											</em>
										) : (
											emAberto(p) && <em className="prazo-passo">{`Até ${diaMes(prazoDo(p))}`}</em>
										)}
									</div>
								</PlainButton>
							);
						})}
					</Surface>
				)}
				<Surface component="section" className="card journey-content">
					{passoAtivo && !semJornada && (
						<>
							<span className="eyebrow">
								ETAPA {indiceAtivo + 1} DE {passos.length}
							</span>
							<h2>{passoAtivo.rotulo}</h2>
							{!consulta && <p>{passoAtivo.descricao}</p>}
							{atrasado(passoAtivo) ? (
								<Alert severity="warning" icon={<Icon name="schedule" size={20} />} sx={{ mt: 2 }}>
									{`O prazo desta etapa era ${dataBr(prazoDo(passoAtivo))}. ${consulta ? "A etapa ainda não foi concluída." : "Conclua-a assim que possível ou converse com seu orientador."}`}
								</Alert>
							) : (
								emAberto(passoAtivo) && (
									<p className="prazo-etapa">
										<Icon name="event" size={15} />
										{`Prazo desta etapa: ${dataBr(prazoDo(passoAtivo))}`}
									</p>
								)
							)}
						</>
					)}
					{carregando ? (
						<p>Carregando…</p>
					) : (
						<TccStepper
							etapaInicial={etapaAtual}
							idTcc={idTcc}
							vistaAceite={Boolean(passoAtivo?.aguardandoAceite)}
							consultaPropria={consultaPropria}
							onEtapaChange={setEtapaAtual}
							onContexto={receberContexto}
						/>
					)}
				</Surface>
			</div>
		</>
	);
}
