import { useEffect, useState } from "react";
import { rotuloPeriodo, usePeriodo } from "../../contexts/PeriodoContext";
import trabalhoConclusaoService from "../../services/trabalho-conclusao-service";
import type { AnoSemestre } from "../../types/dashboard";
import type { TrabalhoConclusao } from "../../types/trabalho-conclusao";
import { Button, EmptyState, Icon, Surface } from "../ui";
import JornadaTcc from "./JornadaTcc";

const rotuloFase = (fase: number) => (fase === 2 ? "TCC II" : "TCC I");

/**
 * "Meu TCC" de um período anterior escolhido no seletor do topo: a mesma jornada do período
 * atual, só para visualizar (nada pode ser alterado). Com projeto e TCC no mesmo período,
 * o discente alterna entre os dois.
 */
export default function TccConsulta({ periodo }: { periodo: AnoSemestre }) {
	const { atual, selecionar } = usePeriodo();
	const rotulo = rotuloPeriodo(periodo);
	const [tccs, setTccs] = useState<TrabalhoConclusao[]>([]);
	const [escolhido, setEscolhido] = useState<number | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [etapaAtual, setEtapaAtual] = useState(0);

	useEffect(() => {
		let ativo = true;
		setCarregando(true);
		trabalhoConclusaoService
			.getMeusTrabalhosNoPeriodo(periodo)
			.then((lista) => {
				if (!ativo) return;
				// Fase mais adiantada primeiro (TCC II antes do projeto).
				const ordenados = [...lista].sort((a, b) => b.fase - a.fase || b.id - a.id);
				setTccs(ordenados);
				setEscolhido(ordenados[0]?.id ?? null);
			})
			.catch(() => ativo && setTccs([]))
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [periodo.ano, periodo.semestre]); // eslint-disable-line react-hooks/exhaustive-deps

	if (carregando) {
		return (
			<Surface className="card journey-content">
				<p>Carregando…</p>
			</Surface>
		);
	}

	if (!escolhido) {
		return (
			<Surface className="card">
				<EmptyState
					icon="history"
					title={`Você não tinha TCC em ${rotulo}`}
					text="Escolha outro período no seletor do topo para consultar seus TCCs anteriores."
				/>
			</Surface>
		);
	}

	const aviso = (
		<div className="inline-banner" role="status" style={{ margin: "0 0 16px", alignItems: "center", flexWrap: "wrap" }}>
			<Icon name="visibility" size={18} />
			<span style={{ flex: 1, minWidth: 220 }}>
				Você está consultando {rotulo}; nada pode ser alterado aqui. Para seguir com seu TCC, volte ao período atual.
			</span>
			{tccs.length > 1 &&
				tccs.map((t) => (
					<Button
						key={t.id}
						variant={t.id === escolhido ? "secondary" : "tertiary"}
						className="compact"
						onClick={() => setEscolhido(t.id)}
					>
						{rotuloFase(t.fase)}
					</Button>
				))}
			{atual && (
				<Button variant="tertiary" icon="arrow_forward" className="compact" onClick={() => selecionar(atual)}>
					Ir para {rotuloPeriodo(atual)}
				</Button>
			)}
		</div>
	);

	return <JornadaTcc idTcc={escolhido} etapaAtual={etapaAtual} setEtapaAtual={setEtapaAtual} aviso={aviso} consultaPropria />;
}
