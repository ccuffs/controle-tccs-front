import { useEffect, useState } from "react";
import { Alert } from "@mui/material";
import { rotuloPeriodo, usePeriodo, usePeriodoUnico } from "../../contexts/PeriodoContext";
import { nomeCurso } from "../../hooks/useCursosCoordenacao";
import dicentesService from "../../services/dicentes-service";
import orientadoresService from "../../services/orientadores-service";
import type { ResultadoUsuario } from "../../services/usuarios-service";
import type { Curso, OrientadorCurso } from "../../types/curso";
import { getErrorMessage } from "../../utils/apiError";
import { Button, Icon, ModalDialog, Select, SideDrawer, useNotice } from "../ui";

export interface DiscenteCadastrado {
	matricula: string;
	nome: string;
	resultado: ResultadoUsuario;
}

interface Props {
	cadastrado: DiscenteCadastrado | null;
	cursos: Curso[];
	cursoPadrao: string;
	onClose: () => void;
	/** Orientação criada: a lista do período passa a mostrar o discente. */
	onCriada: () => void;
}

/**
 * Depois de cadastrar um discente: mostra a situação do usuário (ID UFFS) e explica que ele
 * só aparece na lista do período quando tiver um TCC, oferecendo criar a orientação
 * (TCC do período + orientador) na hora.
 */
export default function OrientacaoNovoDiscente({ cadastrado, cursos, cursoPadrao, onClose, onCriada }: Props) {
	const notificar = useNotice();
	const { periodoEfetivo } = usePeriodo();
	usePeriodoUnico(Boolean(cadastrado));
	const [etapa, setEtapa] = useState<"pergunta" | "formulario">("pergunta");
	const [curso, setCurso] = useState("");
	const [fase, setFase] = useState("1");
	const [orientadores, setOrientadores] = useState<OrientadorCurso[]>([]);
	const [orientador, setOrientador] = useState("");
	const [salvando, setSalvando] = useState(false);

	useEffect(() => {
		if (!cadastrado) return;
		setEtapa("pergunta");
		setCurso(cursoPadrao || (cursos[0] ? String(cursos[0].id) : ""));
		setFase("1");
	}, [cadastrado, cursoPadrao, cursos]);

	useEffect(() => {
		if (etapa !== "formulario" || !curso) return;
		let ativo = true;
		setOrientadores([]);
		setOrientador("");
		orientadoresService
			.getOrientadoresPorCurso(Number(curso))
			.then((lista) => {
				if (!ativo) return;
				const ordenados = [...lista].sort((a, b) =>
					(a.docente?.nome ?? a.codigo_docente).localeCompare(b.docente?.nome ?? b.codigo_docente),
				);
				setOrientadores(ordenados);
			})
			.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao carregar orientadores"), "error"));
		return () => {
			ativo = false;
		};
	}, [etapa, curso, notificar]);

	if (!cadastrado) return null;
	const { resultado } = cadastrado;

	const criar = async () => {
		if (!periodoEfetivo || !curso || !orientador) {
			notificar("Escolha o curso, a fase e o orientador.", "error");
			return;
		}
		setSalvando(true);
		try {
			await dicentesService.criarOrientacao(cadastrado.matricula, {
				ano: periodoEfetivo.ano,
				semestre: periodoEfetivo.semestre,
				fase: Number(fase),
				id_curso: Number(curso),
				codigo_docente: orientador,
			});
			const nomeOrientador = orientadores.find((o) => o.codigo_docente === orientador)?.docente?.nome ?? orientador;
			notificar(`Orientação criada: ${cadastrado.nome} com ${nomeOrientador} em ${rotuloPeriodo(periodoEfetivo)}.`);
			onCriada();
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível criar a orientação."), "error");
		} finally {
			setSalvando(false);
		}
	};

	return (
		<>
			<ModalDialog
				open={etapa === "pergunta"}
				onClose={onClose}
				icon="person_add"
				title="Discente cadastrado"
				description={`${cadastrado.nome} (${cadastrado.matricula}) foi cadastrado.`}
				actions={
					<>
						<Button variant="secondary" onClick={onClose}>
							Agora não
						</Button>
						<Button icon="route" onClick={() => setEtapa("formulario")}>
							Criar orientação
						</Button>
					</>
				}
			>
				{resultado.aviso ? (
					<Alert severity="warning">{resultado.aviso}</Alert>
				) : (
					<Alert severity="success">Usuário {resultado.id_usuario} criado e confirmado no LDAP.</Alert>
				)}
				<p className="modal-texto">
					Ele só aparece na lista de discentes do período quando tiver um TCC. Deseja criar uma orientação para ele
					agora?
				</p>
			</ModalDialog>

			<SideDrawer
				open={etapa === "formulario"}
				onClose={onClose}
				eyebrow="ACOMPANHAMENTO"
				title="Nova orientação"
				footer={
					<>
						<Button variant="secondary" onClick={onClose} disabled={salvando}>
							Cancelar
						</Button>
						<Button onClick={criar} disabled={salvando || !orientador}>
							Criar orientação
						</Button>
					</>
				}
			>
				<section className="drawer-section">
					<h3>TCC e orientador</h3>
					<p className="section-description">
						Cria o TCC de {cadastrado.nome} em {rotuloPeriodo(periodoEfetivo)} (período do seletor do topo) com o
						orientador escolhido. Em TCC II, o TCC I do discente é reaproveitado.
					</p>
					<div className="readonly-box">
						<Icon name="school" size={16} />
						<span>
							{cadastrado.nome} · {cadastrado.matricula}
						</span>
					</div>
					<div className="form-stack">
						<label>
							<span>Curso</span>
							<Select value={curso} onChange={(e) => setCurso(e.target.value)}>
								{cursos.map((c) => (
									<option key={c.id} value={String(c.id)}>
										{nomeCurso(c)}
									</option>
								))}
							</Select>
						</label>
						<label>
							<span>Fase</span>
							<Select value={fase} onChange={(e) => setFase(e.target.value)}>
								<option value="1">Projeto (TCC I)</option>
								<option value="2">TCC (TCC II)</option>
							</Select>
						</label>
						<label>
							<span>Orientador</span>
							<Select value={orientador} onChange={(e) => setOrientador(e.target.value)} displayEmpty>
								<option value="">{orientadores.length === 0 ? "Nenhum orientador no curso" : "Selecione…"}</option>
								{orientadores.map((o) => (
									<option key={o.codigo_docente} value={o.codigo_docente}>
										{o.docente?.nome ?? o.codigo_docente}
									</option>
								))}
							</Select>
						</label>
					</div>
				</section>
			</SideDrawer>
		</>
	);
}
