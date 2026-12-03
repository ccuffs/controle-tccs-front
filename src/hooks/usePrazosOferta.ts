import { useEffect, useState } from "react";
import { listarPrazos } from "../services/calendario-service";
import type { MarcoPrazo } from "../types/calendario";

/**
 * Prazos (por marco) da oferta do TCC, cadastrados no Calendário do semestre. Sem oferta completa
 * (ano, semestre, curso e fase) ou se a busca falhar, fica vazio: os prazos são só informativos.
 */
export function usePrazosOferta(oferta: {
	ano: number | null | undefined;
	semestre: number | null | undefined;
	idCurso: number | null | undefined;
	fase: number | null | undefined;
}): Partial<Record<MarcoPrazo, string>> {
	const [prazos, setPrazos] = useState<Partial<Record<MarcoPrazo, string>>>({});
	const { ano, semestre, idCurso, fase } = oferta;

	useEffect(() => {
		if (!ano || !semestre || !idCurso || !fase) {
			setPrazos({});
			return;
		}
		let ativo = true;
		listarPrazos({ ano, semestre, id_curso: idCurso, fase })
			.then((lista) => ativo && setPrazos(Object.fromEntries(lista.map((p) => [p.marco, p.data_limite]))))
			.catch(() => ativo && setPrazos({}));
		return () => {
			ativo = false;
		};
	}, [ano, semestre, idCurso, fase]);

	return prazos;
}
