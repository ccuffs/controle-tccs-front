import { createContext, useContext, useEffect, type ReactNode } from "react";
import { ThemeProvider, CssBaseline } from "@mui/material";
import { useTheme as useCustomTheme } from "../../hooks/useTheme";
import { useMuiTheme } from "../../hooks/useMuiTheme";
import type { ThemeMode, ThemePreference } from "../../services/theme-service";

interface ThemeContextValue {
	/** Tema aplicado. */
	mode: ThemeMode;
	/** Escolha da pessoa, que pode ser a do aparelho. */
	preferencia: ThemePreference;
	definirPreferencia: (preferencia: ThemePreference) => void;
	toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
	mode: "light",
	preferencia: "system",
	definirPreferencia: () => {},
	toggleTheme: () => {},
});

export const useThemeContext = () => useContext(ThemeContext);

export default function CustomThemeProvider({ children }: { children: ReactNode }) {
	const tema = useCustomTheme();
	const { mode } = tema;
	const theme = useMuiTheme(mode);

	// Os tokens escuros de index.css dependem da classe `.dark`; ela fica no <html>
	// para valer também nos portais do MUI (Drawer, Dialog, Menu).
	useEffect(() => {
		document.documentElement.classList.toggle("dark", mode === "dark");
	}, [mode]);

	return (
		<ThemeContext.Provider value={tema}>
			<ThemeProvider theme={theme}>
				<CssBaseline />
				{children}
			</ThemeProvider>
		</ThemeContext.Provider>
	);
}
