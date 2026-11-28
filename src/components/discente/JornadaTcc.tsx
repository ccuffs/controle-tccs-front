import { useEffect, useState, type ReactNode } from "react";
import { progressoEtapa } from "../../utils/etapas";
import TccStepper, { type ContextoTcc } from "../modulo-dicente/TccStepper";
import { Icon, PlainButton, Surface } from "../ui";

interface Passo {
	rotulo: string;
	/** Etapa do stepper aberta ao clicar no passo. */
	etapa: number;
	etapas: number[];
	/** Passo "Aguardar aceite": mesma etapa 0, ativo enquanto o convite estiver pendente. */
	aguardandoAceite?: boolean;
	descricao: string;
}

const PASSOS: Record<number, Passo[]> = {
	1: [
		{ rotulo: "Escolher orientador e tema", etapa: 0, etapas: [0], descricao: "Explore os temas ofertados e envie um convite de orientação." },
		{ rotulo: "Aguardar aceite", etapa: 0, etapas: [0], aguardandoAceite: true, descricao: "Acompanhe aqui os convites de orientação enviados e a resposta de cada docente." },
		{ rotulo: "Tema, título e resumo", etapa: 1, etapas: [1, 2, 3], descricao: "Conte-nos sobre seu projeto. Você pode preencher cada campo em momentos diferentes." },
		{ rotulo: "Banca do projeto", etapa: 4, etapas: [4], descricao: "Convide dois membros para a banca e acompanhe cada resposta." },
		{ rotulo: "Agendar defesa", etapa: 5, etapas: [5], descricao: "Escolha um horário em comum entre o orientador e a banca." },
		{ rotulo: "Defesa e resultado", etapa: 6, etapas: [6], descricao: "Acompanhe a defesa agendada e o resultado da avaliação." },
	],
	2: [
		{ rotulo: "Seminário de andamento", etapa: 6, etapas: [6], descricao: "Registre o andamento do trabalho apresentado no seminário." },
		{ rotulo: "Banca final", etapa: 7, etapas: [7], descricao: "Convide dois membros para a banca de avaliação final." },
		{ rotulo: "Agendar defesa final", etapa: 8, etapas: [8], descricao: "Escolha um horário em comum para a defesa final." },
		{ rotulo: "Defesa e resultado", etapa: 9, etapas: [9], descricao: "Acompanhe a defesa final e o resultado da avaliação." },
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
