import type { ThemePreference } from "../../services/theme-service";
import { SegmentedControl } from "../ui";
import { useThemeContext } from "./CustomThemeProvider";

/** Aparência: claro, escuro ou a do aparelho. Usado no menu Configurações e, no celular, na página de Perfil. */
export function SeletorAparencia() {
	const { preferencia, definirPreferencia } = useThemeContext();
	return (
		<SegmentedControl<ThemePreference>
			label="Aparência"
			value={preferencia}
			options={[
				{ value: "system", label: "Sistema", icon: "brightness_auto" },
				{ value: "light", label: "Claro", icon: "light_mode" },
				{ value: "dark", label: "Escuro", icon: "dark_mode" },
			]}
			onChange={definirPreferencia}
		/>
	);
}
