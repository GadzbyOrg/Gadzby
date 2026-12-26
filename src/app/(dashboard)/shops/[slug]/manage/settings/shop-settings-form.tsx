"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";
import { updateShop } from "@/features/shops/actions";

interface ShopSettingsFormProps {
	slug: string;
	initialDescription: string | null; // Allow null
	initialSelfService: boolean; // Must be boolean
	initialCatalogPublic: boolean;
	initialDisconnectAfterCheckout: boolean;
	initialDefaultMargin: number;
}

export function ShopSettingsForm({
	slug,
	initialDescription,
	initialSelfService,
	initialCatalogPublic,
	initialDisconnectAfterCheckout,
	initialDefaultMargin,
}: ShopSettingsFormProps) {
	const [description, setDescription] = useState(initialDescription || "");
	const [isSelfService, setIsSelfService] = useState(initialSelfService);
	const [isCatalogPublic, setIsCatalogPublic] = useState(initialCatalogPublic);
	const [disconnectAfterCheckout, setDisconnectAfterCheckout] = useState(initialDisconnectAfterCheckout);
	const [defaultMargin, setDefaultMargin] = useState(initialDefaultMargin);
	const [isLoading, setIsLoading] = useState(false);
	const [message, setMessage] = useState<{
		text: string;
		type: "success" | "error";
	} | null>(null);

	const handleSubmit = async () => {
		setIsLoading(true);
		setMessage(null);

		const result = await updateShop({
			slug,
			data: {
				description,
				isSelfServiceEnabled: isSelfService,
				isCatalogPublic,
				disconnectAfterCheckout,
				defaultMargin,
			},
		});

		if (result.error) {
			setMessage({ text: result.error, type: "error" });
		} else {
			setMessage({ text: "Paramètres mis à jour", type: "success" });
		}

		setIsLoading(false);
	};

	return (
		<div className="rounded-2xl bg-surface-900 border border-border p-6 space-y-6">
			<div className="grid gap-2">
				<label className="text-sm font-medium text-fg">Description</label>
				<textarea
					value={description}
					onChange={(e) => setDescription(e.target.value)}
					className="w-full rounded-lg bg-elevated border border-border px-4 py-2 text-fg focus:outline-none focus:ring-2 focus:ring-accent-500/50 min-h-[100px]"
					placeholder="Description du shop..."
				/>
			</div>

			<div className="grid gap-2">
				<label className="text-sm font-medium text-fg">
					Marge par défaut (%)
				</label>
				<div className="relative">
					<Input
						type="number"
						min="0"
						value={defaultMargin}
						onChange={(e) => setDefaultMargin(Number(e.target.value))}
						className="px-4 py-2 pr-8"
						placeholder="20"
					/>
					<div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
						<span className="text-fg-subtle">%</span>
					</div>
				</div>
				<p className="text-xs text-fg-subtle">
					Cette marge sera appliquée automatiquement lors de l&apos;import de
					produits via Excel.
				</p>
			</div>

			<div className="flex items-center justify-between gap-4 p-4 bg-elevated rounded-lg border border-border">
				<div className="min-w-0 space-y-1">
					<div className="font-medium text-fg">Mode Self-Service</div>
					<div className="text-sm text-fg-muted">
						Autorise les commandes en autonomie sur la page du shop.
					</div>
				</div>
				<button
					onClick={() => setIsSelfService(!isSelfService)}
					className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500/50 ${isSelfService ? "bg-accent-600" : "bg-border"
						}`}
				>
					<span
						className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isSelfService ? "translate-x-6" : "translate-x-1"
							}`}
					/>
				</button>
			</div>

			<div className="flex items-center justify-between gap-4 p-4 bg-elevated rounded-lg border border-border">
				<div className="min-w-0 space-y-1">
					<div className="font-medium text-fg">Catalogue public</div>
					<div className="text-sm text-fg-muted">
						Permet aux utilisateurs de voir les produits et les prix même si le self-service est désactivé.
					</div>
				</div>
				<button
					onClick={() => setIsCatalogPublic(!isCatalogPublic)}
					className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500/50 ${isCatalogPublic ? "bg-accent-600" : "bg-border"
						}`}
				>
					<span
						className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isCatalogPublic ? "translate-x-6" : "translate-x-1"
							}`}
					/>
				</button>
			</div>

			<div className="flex items-center justify-between gap-4 p-4 bg-elevated rounded-lg border border-border">
				<div className="min-w-0 space-y-1">
					<div className="font-medium text-fg">Déconnecter après achat</div>
					<div className="text-sm text-fg-muted">
						Déconnecte automatiquement l&apos;utilisateur du shop après avoir validé un panier en self-service.
					</div>
				</div>
				<button
					onClick={() => setDisconnectAfterCheckout(!disconnectAfterCheckout)}
					className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500/50 ${disconnectAfterCheckout ? "bg-accent-600" : "bg-border"
						}`}
				>
					<span
						className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${disconnectAfterCheckout ? "translate-x-6" : "translate-x-1"
							}`}
					/>
				</button>
			</div>

			{message && (
				<div
					className={`p-3 rounded-lg text-sm ${message.type === "success"
						? "bg-green-500/10 text-green-500"
						: "bg-red-500/10 text-red-500"
						}`}
				>
					{message.text}
				</div>
			)}

			<div className="flex justify-end">
				<button
					onClick={handleSubmit}
					disabled={isLoading}
					className="px-4 py-2 bg-accent-600 hover:bg-accent-500 text-fg rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
				>
					{isLoading ? "Enregistrement..." : "Enregistrer"}
				</button>
			</div>
		</div>
	);
}
