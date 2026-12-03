import { useEffect, useState } from "react";
import { Alert } from "@mui/material";
import { atualizarPeriodo, criarPeriodo } from "../../services/calendario-service";
import type { PeriodoLetivo } from "../../types/calendario";
import { getErrorMessage } from "../../utils/apiError";
import { Button, Input, Select, SideDrawer, useNotice } from "../ui";

interface PainelPeriodoProps {
	/** Período a editar; `null` cria um novo (com `sugestao` como ano/semestre iniciais). */
	periodo: PeriodoLetivo | null;
	sugestao?: { ano: number; semestre: number };
	open: boolean;
	onClose: () => void;
	onSalvo: (periodo: PeriodoLetivo, criado: boolean) => void;
}

/**
 * Criar ou editar o período letivo (administrador e coordenação). Ano e semestre não mudam depois
 * de criados; a API recusa datas que cruzem outro período.
 */
export default function PainelPeriodo({ periodo, sugestao, open, onClose, onSalvo }: PainelPeriodoProps) {
	const notificar = useNotice();
	const [ano, setAno] = useState("");
	const [semestre, setSemestre] = useState("1");
	const [inicio, setInicio] = useState("");
	const [fim, setFim] = useState("");
	const [salvando, setSalvando] = useState(false);
	const [erro, setErro] = useState("");

	useEffect(() => {
		if (!open) return;
		setAno(String(periodo?.ano ?? sugestao?.ano ?? new Date().getFullYear()));
		setSemestre(String(periodo?.semestre ?? sugestao?.semestre ?? 1));
		setInicio(periodo?.inicio?.slice(0, 10) ?? "");
		setFim(periodo?.fim?.slice(0, 10) ?? "");
		setErro("");
	}, [open, periodo, sugestao]);

	const criando = !periodo;
	const datasInvertidas = Boolean(inicio && fim && inicio >= fim);

	const salvar = async () => {
		setErro("");
		if (!/^\d{4}$/.test(ano) || !inicio || !fim) {
			setErro("Preencha ano, semestre, início e fim.");
			return;
		}
		if (datasInvertidas) return;
		const dados: PeriodoLetivo = { ano: Number(ano), semestre: Number(semestre), inicio, fim };
		setSalvando(true);
		try {
			if (criando) await criarPeriodo(dados);
			else await atualizarPeriodo(dados.ano, dados.semestre, inicio, fim);
			notificar(criando ? `Período ${dados.ano}/${dados.semestre} criado.` : "Datas do período salvas.");
			onSalvo(dados, criando);
		} catch (e) {
			setErro(getErrorMessage(e, "Não foi possível salvar o período letivo."));
		} finally {
			setSalvando(false);
		}
	};

	return (
		<SideDrawer
			open={open}
			onClose={onClose}
			eyebrow="CALENDÁRIO DO SEMESTRE"
			title={criando ? "Novo período letivo" : `Período letivo ${periodo.ano}/${periodo.semestre}`}
			footer={
				<>
					<Button variant="secondary" onClick={onClose} disabled={salvando}>
						Cancelar
					</Button>
					<Button onClick={salvar} disabled={salvando || datasInvertidas}>
						{criando ? "Criar período" : "Salvar datas"}
					</Button>
				</>
			}
		>
			<section className="drawer-section">
				<h3>{criando ? "Identificação e datas" : "Datas"}</h3>
				<p className="section-description">
					{criando
						? "Ano e semestre não podem ser alterados depois. As datas não podem cruzar as de outro período."
						: "Ano e semestre não mudam. As datas não podem cruzar as de outro período."}
				</p>
				<div className="form-grid">
					<label>
						<span>Ano</span>
						<Input value={ano} onChange={(e) => setAno(e.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={4} disabled={!criando} />
					</label>
					<label>
						<span>Semestre</span>
						<Select value={semestre} onChange={(e) => setSemestre(e.target.value)} disabled={!criando}>
							<option value="1">1º semestre</option>
							<option value="2">2º semestre</option>
						</Select>
					</label>
					<label>
						<span>Início</span>
						<Input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
					</label>
					<label>
						<span>Fim</span>
						<Input type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
					</label>
				</div>
				{datasInvertidas && <Alert severity="error">O início precisa ser anterior ao fim.</Alert>}
				{erro && <Alert severity="error">{erro}</Alert>}
			</section>
		</SideDrawer>
	);
}
