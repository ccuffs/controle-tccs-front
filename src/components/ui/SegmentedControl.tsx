import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { Icon } from "./Icon";

export interface SegmentedOption<V extends string> {
	value: V;
	label: string;
	icon?: string;
}

interface SegmentedControlProps<V extends string> {
	value: V;
	options: SegmentedOption<V>[];
	onChange: (valor: V) => void;
	/** Nome do grupo para leitores de tela (ex.: "Modo de exibição"). */
	label: string;
	className?: string;
}

/** Controle segmentado (escolha exclusiva entre poucas opções), ex.: modo de exibição de uma tabela. */
export function SegmentedControl<V extends string>({ value, options, onChange, label, className = "" }: SegmentedControlProps<V>) {
	return (
		<ToggleButtonGroup
			exclusive
			value={value}
			onChange={(_, novo: V | null) => novo !== null && onChange(novo)}
			aria-label={label}
			className={`segmented ${className}`}
		>
			{options.map((opcao) => (
				<ToggleButton key={opcao.value} value={opcao.value} disableRipple>
					{opcao.icon && <Icon name={opcao.icon} size={17} />}
					{opcao.label}
				</ToggleButton>
			))}
		</ToggleButtonGroup>
	);
}
