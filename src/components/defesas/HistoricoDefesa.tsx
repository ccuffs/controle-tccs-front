import { useEffect, useState } from "react";
import { historicoDefesa, type EventoHistorico } from "../../services/defesas-acoes";
import type { DefesaAgenda } from "../../types/dashboard";
import { dataEvento } from "../../utils/formatos";

/** Histórico exibido no painel da defesa (carregado ao abrir). */
export default function HistoricoDefesa({ defesa }: { defesa: DefesaAgenda }) {
	const [eventos, setEventos] = useState<EventoHistorico[] | null>(null);
	useEffect(() => {
		let ativo = true;
		historicoDefesa(defesa.id_tcc, defesa.fase)
			.then((e) => ativo && setEventos(e))
			.catch(() => ativo && setEventos([]));
		return () => {
			ativo = false;
		};
	}, [defesa.id_tcc, defesa.fase]);
	return (
		<section className="drawer-section">
			<h3>Histórico</h3>
			{eventos === null ? (
				<div className="readonly-box">Carregando…</div>
			) : eventos.length === 0 ? (
				<div className="readonly-box">Sem registros.</div>
			) : (
				<div className="defense-timeline">
					{eventos.map((e, i) => (
						<div key={`${e.data}-${i}`}>
							<i />
							<span>
								<strong>{e.titulo}</strong>
								<small>
									{dataEvento(e.data)}
									{e.detalhe ? ` · ${e.detalhe}` : ""}
								</small>
							</span>
						</div>
					))}
				</div>
			)}
		</section>
	);
}
