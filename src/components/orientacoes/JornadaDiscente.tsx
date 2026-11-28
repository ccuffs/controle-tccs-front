import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { mesmoPeriodo, usePeriodo } from "../../contexts/PeriodoContext";
import type { AnoSemestre } from "../../types/dashboard";
import { usePerfilAtual } from "../../hooks/usePerfilAtual";
import { useVoltar } from "../../hooks/useVoltar";
import JornadaTcc from "../discente/JornadaTcc";
import type { ContextoTcc } from "../modulo-dicente/TccStepper";
import { BotaoVoltar, Icon } from "../ui";

/**
 * Jornada do TCC de um discente vista pela equipe (Administração, Coordenação e Orientador):
 * o mesmo stepper do "Meu TCC", em modo consulta. O discente é trocado pelo seletor do topo.
 */
export default function JornadaDiscente() {
	const { idTcc: param } = useParams();
	const perfil = usePerfilAtual();
	const idTcc = Number(param);
	const { escolha, periodos, selecionar, carregando: carregandoPeriodos } = usePeriodo();
	const [etapaAtual, setEtapaAtual] = useState(0);

	// Volta à tela de onde se abriu a jornada (com os filtros dela); aberta direto, à lista do perfil.
	const voltar = useVoltar(
		perfil === "orientador"
			? { para: "/orientador/orientandos", rotulo: "Meus orientandos" }
			: { para: `/${perfil ?? "coordenacao"}/orientacoes`, rotulo: "Orientações" },
	);

	// Aberta em outra aba, a tela começa no período atual: na 1ª carga, passa ao período do TCC
	// para que o seletor de discente do topo já liste os colegas dele.
	const [periodoTcc, setPeriodoTcc] = useState<AnoSemestre | null>(null);
	const sincronizado = useRef(false);
	const aoCarregar = (contexto: ContextoTcc) => {
		if (!periodoTcc && contexto.idTcc && contexto.ano && contexto.semestre) setPeriodoTcc({ ano: contexto.ano, semestre: contexto.semestre });
	};
	useEffect(() => {
		if (sincronizado.current || carregandoPeriodos || !periodoTcc) return;
		sincronizado.current = true;
		if (escolha === "todos" || mesmoPeriodo(escolha, periodoTcc)) return;
		if (periodos.some((p) => mesmoPeriodo(p, periodoTcc))) selecionar(periodoTcc);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [periodoTcc, carregandoPeriodos]);

	return (
		<JornadaTcc
			idTcc={Number.isInteger(idTcc) && idTcc > 0 ? idTcc : 0}
			etapaAtual={etapaAtual}
			setEtapaAtual={setEtapaAtual}
			onContexto={aoCarregar}
			aviso={
				<div className="inline-banner" role="status" style={{ margin: "0 0 16px", alignItems: "center", flexWrap: "wrap" }}>
					<Icon name="visibility" size={18} />
					<span style={{ flex: 1, minWidth: 200 }}>
						Visualização somente leitura da jornada do discente. Troque de discente no seletor do topo.
					</span>
					<BotaoVoltar origem={voltar} />
				</div>
			}
		/>
	);
}
