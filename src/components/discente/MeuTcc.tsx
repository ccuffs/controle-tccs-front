import { useModuloDiscente } from "../../hooks/useModuloDiscente";
import { useConsultaDiscente } from "../../hooks/useTccDiscente";
import JornadaTcc from "./JornadaTcc";
import TccConsulta from "./TccConsulta";

/** "Meu TCC" do discente: oferta, jornada por etapas e o conteúdo do stepper existente. */
export default function MeuTcc() {
	const { etapaAtual, setEtapaAtual, loading } = useModuloDiscente();
	// Período anterior escolhido no topo: só consulta do TCC daquele período.
	const consulta = useConsultaDiscente();

	if (consulta) return <TccConsulta periodo={consulta} />;

	return <JornadaTcc etapaAtual={etapaAtual} setEtapaAtual={setEtapaAtual} carregando={loading} />;
}
