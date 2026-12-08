import { useEffect, useState } from "react";
import { agoraParede } from "../utils/prazos";

/** Agora como hora de parede de Chapecó ("AAAA-MM-DDTHH:MM"), atualizado a cada minuto. */
export function useAgoraParede(): string {
	const [agora, setAgora] = useState(agoraParede);
	useEffect(() => {
		const id = window.setInterval(() => setAgora(agoraParede()), 60_000);
		return () => window.clearInterval(id);
	}, []);
	return agora;
}
