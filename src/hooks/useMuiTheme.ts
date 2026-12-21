import { useMemo } from "react";
import { createTheme, type Theme } from "@mui/material";
import type { ThemeMode } from "../services/theme-service";

/** Tema MUI do novo design (design/App.tsx). As cores finas ficam nos tokens CSS de index.css. */
export function useMuiTheme(mode: ThemeMode): Theme {
	return useMemo(() => {
		const dark = mode === "dark";
		return createTheme({
			palette: {
				mode,
				primary: { main: "#20707C", light: "#70C8B7", dark: "#185B68", contrastText: "#FFFFFF" },
				secondary: { main: "#FDAE16", contrastText: "#302106" },
				success: { main: "#23845C" },
				warning: { main: "#C27608" },
				error: { main: "#B9363F" },
				info: { main: "#3478B8" },
				background: { default: dark ? "#101617" : "#F5F4F6", paper: dark ? "#182123" : "#FFFFFF" },
				text: { primary: dark ? "#F4F5F4" : "#1D1B1B", secondary: dark ? "#AEB7B7" : "#686565" },
				divider: dark ? "#2D3A3C" : "#E5E1E2",
			},
			shape: { borderRadius: 8 },
			typography: {
				fontFamily: "'Inter Variable', Inter, system-ui, sans-serif",
				button: { textTransform: "none", fontWeight: 600, fontSize: "0.8125rem" },
			},
			components: {
				MuiButton: {
					defaultProps: { disableRipple: false },
					styleOverrides: {
						root: { minHeight: 40, borderRadius: 8, boxShadow: "none" },
						// Botões sem fundo (texto e contornado) usam a cor de texto/ícone, clara no tema escuro:
						// primary.main (#20707c) só tem 2,9:1 sobre as superfícies escuras.
						textPrimary: { color: "var(--primary-fg)" },
						outlinedPrimary: { color: "var(--primary-fg)" },
					},
				},
				MuiChip: {
					styleOverrides: { root: { borderRadius: 999, fontWeight: 700 }, label: { paddingLeft: 8, paddingRight: 8 } },
				},
				// Campos (busca, select, texto, área de texto) no corpo do texto do sistema (14px),
				// em vez dos 16px padrão do MUI. No celular ficam em 16px: abaixo disso o Safari
				// do iPhone aumenta o zoom da página ao tocar no campo.
				MuiInputBase: {
					styleOverrides: {
						root: {
							fontSize: 14,
							"@media (max-width:520px)": { fontSize: 16 },
							// O MUI calcula a altura pela fonte (1.4375em); fixa os 23px de antes para manter os campos com 40px.
							"& input.MuiInputBase-input": { height: 23 },
							"& .MuiSelect-select.MuiInputBase-input": { minHeight: 23, lineHeight: "23px" },
						},
					},
				},
				// Texto de ajuda abaixo do campo igual ao <small> do design (9px, cor suave, alinhado ao rótulo),
				// em vez dos 12px recuados padrão do MUI.
				MuiFormHelperText: {
					styleOverrides: {
						root: {
							fontSize: 9,
							lineHeight: 1.4,
							margin: "5px 0 0",
							color: "var(--subtle)",
							"&.Mui-error": { color: "var(--danger-fg)" },
						},
					},
				},
				// Opções dos selects e dos menus no mesmo tamanho dos campos.
				MuiMenuItem: { styleOverrides: { root: { fontSize: 14 } } },
				MuiDialog: { styleOverrides: { paper: { borderRadius: 14 } } },
				MuiDrawer: { styleOverrides: { paper: { backgroundImage: "none" } } },
			},
		});
	}, [mode]);
}
