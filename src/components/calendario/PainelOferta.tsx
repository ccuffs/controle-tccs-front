import { useEffect, useMemo, useState } from "react";
import { Alert } from "@mui/material";
import { removerJanela, salvarJanela, salvarPrazos } from "../../services/calendario-service";
import type { JanelaDefesa, PeriodoLetivo, PrazoEtapa } from "../../types/calendario";
import { getErrorMessage } from "../../utils/apiError";
import { dataBr } from "../../utils/formatos";
import { marcosDaFase } from "../../utils/prazos";
import { Button, Input, PhaseChip, PlainButton, SideDrawer, useNotice } from "../ui";

export interface OfertaSelecionada {
	ano: number;
	semestre: number;
	id_curso: number;
	fase: number;
	nomeCurso: string;
	janela: JanelaDefesa | null;
	prazos: PrazoEtapa[];
}

interface PainelOfertaProps {
	oferta: OfertaSelecionada | null;
	periodo: PeriodoLetivo | null;
	onClose: () => void;
	onSalvo: () => void;
}

const foraDoPeriodo = (data: string, periodo: PeriodoLetivo | null) =>
	Boolean(periodo && data && (data < periodo.inicio.slice(0, 10) || data > periodo.fim.slice(0, 10)));

/**
 * Datas de defesa e prazos por etapa de uma oferta. Só bloqueia fim antes do início; o resto
 * (datas fora do período, prazos fora de ordem) é aviso.
 */
export default function PainelOferta({ oferta, periodo, onClose, onSalvo }: PainelOfertaProps) {
	const notificar = useNotice();
	const [inicio, setInicio] = useState("");
	const [fim, setFim] = useState("");
	const [prazos, setPrazos] = useState<Record<string, string>>({});
	const [salvando, setSalvando] = useState(false);
	const [erro, setErro] = useState("");

	useEffect(() => {
		if (!oferta) return;
		setInicio(oferta.janela?.inicio ?? "");
		setFim(oferta.janela?.fim ?? "");
		setPrazos(Object.fromEntries(oferta.prazos.map((p) => [p.marco, p.data_limite])));
		setErro("");
	}, [oferta]);

	const marcos = oferta ? marcosDaFase(oferta.fase) : [];
	const janelaInvertida = Boolean(inicio && fim && fim < inicio);
	const janelaIncompleta = Boolean(inicio) !== Boolean(fim);

	const avisosJanela = useMemo(() => {
		const lista: string[] = [];
		if ((inicio && foraDoPeriodo(inicio, periodo)) || (fim && foraDoPeriodo(fim, periodo))) {
			lista.push("As datas de defesa estão fora do período letivo.");
		}
		return lista;
	}, [inicio, fim, periodo]);

	/** Avisos por marco: fora do período, antes do marco anterior, agendamento depois das defesas. */
	const avisosPrazo = useMemo(() => {
		const avisos: Record<string, string> = {};
		let anterior: { rotulo: string; data: string } | null = null;
		for (const m of marcos) {
			const data = prazos[m.marco];
			if (!data) continue;
			if (foraDoPeriodo(data, periodo)) avisos[m.marco] = "Fora do período letivo.";
			else if (anterior && data < anterior.data) avisos[m.marco] = `Antes do prazo de "${anterior.rotulo}".`;
			else if (m.marco === "AGENDAMENTO_DEFESA" && fim && data > fim) avisos[m.marco] = "Depois do fim das defesas.";
			anterior = { rotulo: m.rotulo, data };
		}
		return avisos;
	}, [marcos, prazos, periodo, fim]);

	if (!oferta) return null;

	const chave = { ano: oferta.ano, semestre: oferta.semestre, id_curso: oferta.id_curso, fase: oferta.fase };

	const salvar = async () => {
		if (janelaInvertida || janelaIncompleta) return;
		setErro("");
		setSalvando(true);
		try {
			const existia = Boolean(oferta.janela);
			const mudou = inicio !== (oferta.janela?.inicio ?? "") || fim !== (oferta.janela?.fim ?? "");
			if (mudou) {
				if (inicio && fim) await salvarJanela(chave, inicio, fim, existia);
				else if (existia) await removerJanela(chave);
			}
			await salvarPrazos(
				chave,
				marcos.map((m) => ({ marco: m.marco, data_limite: prazos[m.marco] || null })),
			);
			notificar("Oferta atualizada.");
			onSalvo();
		} catch (e) {
			setErro(getErrorMessage(e, "Não foi possível salvar a oferta."));
		} finally {
			setSalvando(false);
		}
	};

	return (
		<SideDrawer
			open
			onClose={onClose}
			eyebrow={`OFERTA · ${oferta.ano}/${oferta.semestre}`}
			title={oferta.nomeCurso}
			footer={
				<>
					<Button variant="secondary" onClick={onClose} disabled={salvando}>
						Cancelar
					</Button>
					<Button onClick={salvar} disabled={salvando || janelaInvertida || janelaIncompleta}>
						Salvar
					</Button>
				</>
			}
		>
			<div style={{ marginBottom: 18 }}>
				<PhaseChip fase={oferta.fase} />
				{periodo && (
					<p className="section-description" style={{ marginBottom: 0 }}>
						Período letivo de {dataBr(periodo.inicio)} a {dataBr(periodo.fim)}.
					</p>
				)}
			</div>

			<section className="drawer-section">
				<div className="drawer-section-title">
					<h3>Datas de defesa</h3>
					{(inicio || fim) && (
						<PlainButton
							onClick={() => {
								setInicio("");
								setFim("");
							}}
						>
							Limpar
						</PlainButton>
					)}
				</div>
				<p className="section-description">
					Os docentes marcam disponibilidade e as defesas são agendadas nesse intervalo. Sem as datas, a grade de
					disponibilidade fica vazia.
				</p>
				<div className="form-grid">
					<label>
						<span>Início</span>
						<Input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
					</label>
					<label>
						<span>Fim</span>
						<Input type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
					</label>
				</div>
				{janelaInvertida && <Alert severity="error">O fim das defesas não pode ser antes do início.</Alert>}
				{janelaIncompleta && <Alert severity="error">Informe início e fim, ou limpe os dois para remover as datas.</Alert>}
				{!janelaInvertida && !janelaIncompleta && oferta.janela && !inicio && !fim && (
					<Alert severity="warning">As datas de defesa serão removidas ao salvar.</Alert>
				)}
				{avisosJanela.map((a) => (
					<Alert severity="warning" key={a}>
						{a}
					</Alert>
				))}
			</section>

			<section className="drawer-section" style={{ marginTop: 26 }}>
				<h3>Prazos por etapa</h3>
				<p className="section-description">
					Data limite de cada etapa. Os prazos só sinalizam atraso para a coordenação, o orientador e o discente; nada é
					bloqueado. Deixe em branco a etapa sem prazo.
				</p>
				<div className="form-grid">
					{marcos.map((m) => (
						<label key={m.marco} className="full">
							<span>{m.rotulo}</span>
							<Input
								type="date"
								value={prazos[m.marco] ?? ""}
								onChange={(e) => setPrazos((atual) => ({ ...atual, [m.marco]: e.target.value }))}
								helperText={avisosPrazo[m.marco]}
								slotProps={{ formHelperText: { className: "aviso-prazo" } }}
							/>
						</label>
					))}
				</div>
			</section>

			{erro && (
				<Alert severity="error" sx={{ mt: 2 }}>
					{erro}
				</Alert>
			)}
		</SideDrawer>
	);
}
