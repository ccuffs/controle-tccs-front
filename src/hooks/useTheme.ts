import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import themeService, { type ThemeMode, type ThemePreference } from "../services/theme-service";
import themeController from "../controllers/theme-controller";

const CONSULTA_ESCURO = "(prefers-color-scheme: dark)";

function assinarTemaDoAparelho(aoMudar: () => void) {
	const consulta = window.matchMedia(CONSULTA_ESCURO);
	consulta.addEventListener("change", aoMudar);
	return () => consulta.removeEventListener("change", aoMudar);
}

/**
 * Hook para gerenciar o tema da aplicação.
 * `preferencia` é o que a pessoa escolheu (claro, escuro ou sistema); `mode` é o tema aplicado. Com "sistema",
 * `mode` acompanha o aparelho na hora em que ele muda.
 */
export function useTheme() {
	const [preferencia, setPreferencia] = useState<ThemePreference>(() =>
		themeController.processStoredTheme(themeService.getThemeFromStorage()),
	);
	const aparelhoEscuro = useSyncExternalStore(
		assinarTemaDoAparelho,
		() => window.matchMedia(CONSULTA_ESCURO).matches,
		() => false,
	);
	const temaDoAparelho: ThemeMode = aparelhoEscuro ? "dark" : "light";
	const mode = preferencia === "system" ? temaDoAparelho : preferencia;

	const definirPreferencia = useCallback((nova: ThemePreference) => {
		setPreferencia(nova);
		try {
			themeService.saveThemeToStorage(nova);
		} catch (error) {
			console.error("Erro ao salvar tema:", error);
		}
	}, []);

	/** Botão de tema dos outros perfis: troca o tema aplicado pelo oposto e o fixa. */
	const toggleTheme = useCallback(
		() => definirPreferencia(themeController.getToggledThemeMode(mode)),
		[definirPreferencia, mode],
	);

	return useMemo(() => ({ mode, preferencia, definirPreferencia, toggleTheme }), [mode, preferencia, definirPreferencia, toggleTheme]);
}
