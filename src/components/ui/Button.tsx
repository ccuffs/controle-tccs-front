import type { ComponentProps, ReactNode } from "react";
import { Button as MuiButton, IconButton as MuiIconButton } from "@mui/material";
import { Link } from "react-router";
import { Icon } from "./Icon";

export type ButtonVariant = "primary" | "secondary" | "tertiary" | "danger";

interface ButtonProps {
	children: ReactNode;
	variant?: ButtonVariant;
	icon?: string;
	onClick?: () => void;
	className?: string;
	disabled?: boolean;
	type?: "button" | "submit" | "reset";
	title?: string;
	/** Rota interna: o botão vira link (clique abre na mesma aba; Ctrl/Cmd+clique, em aba nova). */
	to?: string;
	/** Estado de navegação levado pelo link (ex.: a origem para o botão "Voltar" da próxima tela). */
	state?: unknown;
}

/** Botão do design: primary (contained), secondary (outlined), tertiary (texto) e danger. */
export function Button({
	children,
	variant = "primary",
	icon,
	onClick,
	className = "",
	disabled = false,
	type = "button",
	title,
	to,
	state,
}: ButtonProps) {
	const muiVariant: "text" | "outlined" | "contained" =
		variant === "tertiary" ? "text" : variant === "secondary" ? "outlined" : "contained";
	const comum = {
		disableElevation: true,
		title,
		variant: muiVariant,
		color: variant === "danger" ? ("error" as const) : ("primary" as const),
		className: `button ${variant} ${className}`,
		onClick,
		disabled,
		startIcon: icon ? <Icon name={icon} size={18} /> : undefined,
	};
	if (to) {
		return (
			<MuiButton {...comum} component={Link} to={to} state={state}>
				{children}
			</MuiButton>
		);
	}
	return (
		<MuiButton {...comum} type={type}>
			{children}
		</MuiButton>
	);
}

/** Botão de ícone pequeno (classe `icon-button` para o estilo do design). */
export function ActionIconButton({ children, ...props }: ComponentProps<typeof MuiIconButton>) {
	return (
		<MuiIconButton {...props} size="small">
			{children}
		</MuiIconButton>
	);
}

/** Botão sem aparência própria: o visual vem das classes CSS do design. */
export function PlainButton({ children, sx, ...props }: ComponentProps<typeof MuiButton>) {
	return (
		<MuiButton {...props} disableRipple sx={{ minWidth: 0, padding: 0, textTransform: "none", ...sx }}>
			{children}
		</MuiButton>
	);
}
