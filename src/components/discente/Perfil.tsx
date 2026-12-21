import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../../contexts/AuthContext";
import { atualizarEmailDicente, getMeuPerfil } from "../../services/perfil-dicente-service";
import type { Dicente } from "../../types/dicente";
import { getErrorMessage } from "../../utils/apiError";
import { SeletorAparencia } from "../customs/SeletorAparencia";
import { destinoAoTrocarPerfil, PERFIS, perfisDoUsuario, type Perfil } from "../layout/navegacao";
import { Avatar, Button, Card, Icon, Input, PageHeader, PlainButton, Select, useNotice } from "../ui";

/**
 * Aparência, troca de perfil e Sair no celular (até 520 px): ali a navegação é só a bandeja inferior, sem a
 * barra lateral onde essas opções ficam. Nas telas maiores o CSS esconde este cartão.
 */
function ConfiguracoesCelular() {
	const { gruposUsuario, logout } = useAuth();
	const navigate = useNavigate();
	const notificar = useNotice();
	const perfis = perfisDoUsuario(gruposUsuario);

	const trocarPerfil = (novo: Perfil) => {
		const destino = destinoAoTrocarPerfil("discente", novo, "perfil", gruposUsuario);
		if (novo === "discente" || !destino) return;
		navigate(destino.caminho);
		notificar(`Agora você está no perfil ${PERFIS[novo].rotulo}.`, "info");
	};

	return (
		<Card className="card config-celular">
			<section>
				<h2>Aparência</h2>
				<SeletorAparencia />
			</section>
			{perfis.length > 1 && (
				<section>
					<h2>Perfil</h2>
					<Select value="discente" inputProps={{ "aria-label": "Trocar de perfil" }} onChange={(e) => trocarPerfil(e.target.value as Perfil)}>
						{perfis.map((opcao) => (
							<option key={opcao} value={opcao}>
								{PERFIS[opcao].rotulo}
							</option>
						))}
					</Select>
				</section>
			)}
			<PlainButton className="config-celular-sair" onClick={logout}>
				<Icon name="logout" size={20} />
				Sair
			</PlainButton>
		</Card>
	);
}

/** Perfil do discente: nome e matrícula só leitura, e-mail editável. */
export default function PerfilDiscente() {
	const notificar = useNotice();
	const [dicente, setDicente] = useState<Dicente | null>(null);
	const [email, setEmail] = useState("");
	const [salvando, setSalvando] = useState(false);

	useEffect(() => {
		getMeuPerfil()
			.then((d) => {
				setDicente(d);
				setEmail(d.email ?? "");
			})
			.catch((e) => notificar(getErrorMessage(e, "Erro ao carregar o perfil"), "error"));
	}, [notificar]);

	const salvar = async () => {
		if (!dicente) return;
		if (!email.includes("@")) {
			notificar("Informe um e-mail válido.", "error");
			return;
		}
		setSalvando(true);
		try {
			await atualizarEmailDicente(dicente.matricula, email.trim());
			notificar("Perfil atualizado com sucesso.");
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível salvar o perfil."), "error");
		} finally {
			setSalvando(false);
		}
	};

	return (
		<>
			<PageHeader title="Meu perfil" description="Consulte e mantenha seus dados pessoais atualizados." />
			<Card className="card profile-card">
				<div className="profile-identity">
					<Avatar nome={dicente?.nome} className="profile-avatar" />
					<div>
						<h2>{dicente?.nome ?? "—"}</h2>
						<p>Discente</p>
					</div>
				</div>
				<div className="form-grid">
					<label>
						<span>Nome completo</span>
						<Input value={dicente?.nome ?? ""} readOnly />
					</label>
					<label>
						<span>Matrícula</span>
						<Input value={dicente?.matricula ?? ""} readOnly />
					</label>
					<label className="full">
						<span>E-mail</span>
						<Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
					</label>
				</div>
				<div className="profile-actions">
					<Button icon="save" onClick={salvar} disabled={salvando || !dicente}>
						Salvar alterações
					</Button>
				</div>
			</Card>
			<ConfiguracoesCelular />
		</>
	);
}
