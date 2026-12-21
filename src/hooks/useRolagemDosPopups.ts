import { useEffect } from "react";

/** Popups do MUI que flutuam sobre a página (menus, selects, sino). Diálogos ficam de fora: travam a página. */
const POPUP = ".MuiPopover-root";
const CAIXA = ".MuiPopover-paper";

/** A caixa (ou algo dentro dela, sob o ponteiro) ainda pode rolar nessa direção? */
function aindaRola(alvo: Element, deltaY: number, caixa: Element): boolean {
	for (let el: Element | null = alvo; el; el = el.parentElement) {
		const { overflowY } = getComputedStyle(el);
		if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight) {
			const podeSubir = el.scrollTop > 0;
			const podeDescer = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
			if (deltaY < 0 ? podeSubir : podeDescer) return true;
		}
		if (el === caixa) break;
	}
	return false;
}

/** Fecha os popups abertos como um clique fora faria (o MUI chama onClose pelo backdrop). */
function fecharPopups(): void {
	document.querySelectorAll<HTMLElement>(`${POPUP} .MuiBackdrop-root`).forEach((fundo) => fundo.click());
}

/**
 * Com um popup aberto, a rolagem fica presa à caixa sob o ponteiro: dentro do popup rola só ele (ao chegar
 * no fim, não passa para a página); fora dele, rolar fecha os popups abertos e a página rola normalmente.
 */
export function useRolagemDosPopups(ativo: boolean): void {
	useEffect(() => {
		if (!ativo) return;

		const naRoda = (evento: WheelEvent) => {
			if (!document.querySelector(POPUP)) return;
			const alvo = evento.target instanceof Element ? evento.target : null;
			const caixa = alvo?.closest(CAIXA);
			if (alvo && caixa) {
				if (!aindaRola(alvo, evento.deltaY, caixa)) evento.preventDefault();
				return;
			}
			fecharPopups();
			// A roda caiu no fundo invisível do popup, fora da área de conteúdo: repassa o movimento a ela, para a
			// página rolar como rolaria sem o popup. Só depois que o MUI devolve o foco ao campo que abriu o popup
			// (esse focus() rola a área para mostrar o campo e desfaria a rolagem); sem foco devolvido, em 300 ms.
			const area = document.querySelector(".area-rolagem");
			if (!area) return;
			const { deltaX, deltaY } = evento;
			let feito = false;
			const repassar = () => {
				if (feito) return;
				feito = true;
				document.removeEventListener("focusin", aoFocar);
				area.scrollBy({ top: deltaY, left: deltaX });
			};
			const aoFocar = () => requestAnimationFrame(repassar);
			document.addEventListener("focusin", aoFocar, { once: true });
			window.setTimeout(repassar, 300);
		};

		const noToque = (evento: TouchEvent) => {
			if (!document.querySelector(POPUP)) return;
			const alvo = evento.target instanceof Element ? evento.target : null;
			if (!alvo?.closest(CAIXA)) fecharPopups();
		};

		window.addEventListener("wheel", naRoda, { passive: false, capture: true });
		window.addEventListener("touchmove", noToque, { passive: true, capture: true });
		return () => {
			window.removeEventListener("wheel", naRoda, { capture: true });
			window.removeEventListener("touchmove", noToque, { capture: true });
		};
	}, [ativo]);
}
