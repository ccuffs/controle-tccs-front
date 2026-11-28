import type { ReactNode } from "react";
import type { Origem } from "../../hooks/useVoltar";
import { BotaoVoltar } from "./BotaoVoltar";

interface PageHeaderProps {
	eyebrow?: string;
	title: string;
	description?: ReactNode;
	action?: ReactNode;
	/** Tela de onde se veio por um atalho: mostra "← <tela>" acima do título. */
	voltar?: Origem | null;
}

export function PageHeader({ eyebrow, title, description, action, voltar }: PageHeaderProps) {
	return (
		<>
			{voltar && <BotaoVoltar origem={voltar} className="page-back" />}
			<header className="page-header">
				<div>
					{eyebrow && <div className="eyebrow">{eyebrow}</div>}
					<h1>{title}</h1>
					{description && <p>{description}</p>}
				</div>
				{action && <div className="header-action">{action}</div>}
			</header>
		</>
	);
}
