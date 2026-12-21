import { Children, createContext, isValidElement, useContext, useRef, useState, type ReactElement, type ReactNode, type SyntheticEvent } from "react";
import { MenuItem, Select as MuiSelect, TextField, type SelectProps, type TextFieldProps } from "@mui/material";

type InputProps = Omit<TextFieldProps, "variant" | "size"> & {
	readOnly?: boolean;
	inputMode?: "text" | "numeric" | "decimal" | "email" | "search" | "tel" | "url";
	maxLength?: number;
	min?: number | string;
	max?: number | string;
	step?: number | string;
};

/** Campo de texto do design (TextField pequeno, contornado). O aria-label vai para o próprio campo
 * (no TextField ele ficaria na div externa e o leitor de tela não o anunciaria no input). */
export function Input({ readOnly, inputMode, maxLength, min, max, step, slotProps, "aria-label": ariaLabel, ...rest }: InputProps) {
	return (
		<TextField
			{...rest}
			size="small"
			variant="outlined"
			slotProps={{ ...slotProps, htmlInput: { readOnly, inputMode, maxLength, min, max, step, "aria-label": ariaLabel } }}
		/>
	);
}

export function Textarea(props: Omit<TextFieldProps, "variant" | "size" | "multiline">) {
	return <TextField {...props} size="small" variant="outlined" multiline />;
}

type OptionElement = ReactElement<{ value?: string | number; children?: ReactNode }>;

/**
 * Select do design. Aceita `<option>` como filhos (como no protótipo) e os converte
 * em `MenuItem`; sem `value`/`defaultValue`, começa na primeira opção.
 */
/**
 * Seletores no estilo de lista suspensa: o menu abre abaixo do campo, a 4 px, em vez de por
 * cima dele. Ligado pelo AppLayout só onde a conta fica na barra lateral (perfil Discente); o visual está em
 * `.menu-select` (index.css).
 */
export const MenuAbaixoContext = createContext(false);

export function Select({ children, ...props }: Omit<SelectProps<string>, "size"> & { children: ReactNode }) {
	const abaixo = useContext(MenuAbaixoContext);
	const campo = useRef<HTMLDivElement>(null);
	// Altura do menu = espaço livre abaixo do campo: a lista rola ali dentro, em vez de o menu
	// subir e cobrir o campo quando não cabe.
	const [alturaMenu, setAlturaMenu] = useState<number | undefined>(undefined);
	const aoAbrir = (evento: SyntheticEvent) => {
		if (abaixo && campo.current) {
			const espaco = window.innerHeight - campo.current.getBoundingClientRect().bottom - 4 - 16;
			setAlturaMenu(Math.max(160, espaco));
		}
		props.onOpen?.(evento);
	};
	const options = Children.toArray(children).filter(isValidElement) as OptionElement[];
	const valorDe = (option: OptionElement) => String(option.props.value ?? option.props.children ?? "");
	const fallback = options[0] ? valorDe(options[0]) : "";
	return (
		<MuiSelect
			{...(abaixo
				? {
						MenuProps: {
							anchorOrigin: { vertical: "bottom", horizontal: "left" },
							transformOrigin: { vertical: "top", horizontal: "left" },
							slotProps: { paper: { className: "menu-select", style: { maxHeight: alturaMenu } } },
						},
					}
				: {})}
			{...props}
			ref={campo}
			onOpen={aoAbrir}
			size="small"
			defaultValue={props.defaultValue ?? (props.value === undefined ? fallback : undefined)}
		>
			{options.map((option, index) => (
				<MenuItem key={`${valorDe(option)}-${index}`} value={valorDe(option)}>
					{option.props.children}
				</MenuItem>
			))}
		</MuiSelect>
	);
}
