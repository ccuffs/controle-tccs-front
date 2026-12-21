import type { ThemeMode, ThemePreference } from "../services/theme-service";

/**
 * Controller para processar e validar dados relacionados ao tema
 */

/**
 * Valida se o modo é válido
 */
export function isValidThemeMode(mode: string | null): mode is ThemePreference {
	return mode === "light" || mode === "dark" || mode === "system";
}

/**
 * Preferência padrão de quem nunca escolheu: a do aparelho
 */
export function getDefaultThemeMode(): ThemePreference {
	return "system";
}

/**
 * Processa e valida o tema recuperado do storage
 */
export function processStoredTheme(storedTheme: string | null): ThemePreference {
	if (storedTheme && isValidThemeMode(storedTheme)) {
		return storedTheme;
	}
	return getDefaultThemeMode();
}

/**
 * Alterna entre os modos de tema
 */
export function getToggledThemeMode(currentMode: ThemeMode): ThemeMode {
	return currentMode === "light" ? "dark" : "light";
}

// Exportação padrão para manter compatibilidade
const themeController = {
	isValidThemeMode,
	getDefaultThemeMode,
	processStoredTheme,
	getToggledThemeMode,
};

export default themeController;
