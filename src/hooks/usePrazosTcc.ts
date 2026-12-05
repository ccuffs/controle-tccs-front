import { useEffect, useState } from "react";
import { buscarPrazosTcc } from "../services/trabalho-conclusao-service";
import type { MarcoPrazo, MarcoTcc } from "../types/calendario";

/**
 * Prazos da jornada do TCC (por marco), calculados pela API com a mesma regra da coordenação e do
 * orientador: "cumprido" pela evidência (campos, banca, defesa) e "atrasado" com o prazo vencido.
 * `revisao` muda quando o TCC muda (tema, convites, defesas), para buscar de novo. Sem TCC ou se a
 * busca falhar, fica vazio: os prazos são só informativos.
 */
export function usePrazosTcc(idTcc: number | null | undefined, revisao?: string): Partial<Record<MarcoPrazo, MarcoTcc>> {
	const [marcos, setMarcos] = useState<Partial<Record<MarcoPrazo, MarcoTcc>>>({});

	useEffect(() => {
		if (!idTcc) {
			setMarcos({});
			return;
		}
		let ativo = true;
		buscarPrazosTcc(idTcc)
			.then((r) => ativo && setMarcos(Object.fromEntries((r?.marcos ?? []).map((m) => [m.marco, m]))))
			.catch(() => ativo && setMarcos({}));
		return () => {
			ativo = false;
		};
	}, [idTcc, revisao]);

	return marcos;
}
