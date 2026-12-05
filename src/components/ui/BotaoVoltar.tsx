import type { Origem } from "../../hooks/useVoltar";
import { Button } from "./Button";

/** Volta à tela de origem (com os filtros e o estado que ela tinha). */
export function BotaoVoltar({ origem, className = "" }: { origem: Origem; className?: string }) {
	return (
		<Button variant="tertiary" icon="arrow_back" className={`compact ${className}`} to={origem.para} state={origem.estado}>
			{origem.rotulo}
		</Button>
	);
}
