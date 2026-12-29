"use client";

import {
	IconAlertTriangle,
	IconBasket,
	IconChartBar,
	IconCheck,
	IconLoader2,
	IconLock,
	IconPlayerPlay,
	IconReceipt,
	IconSettings,
	IconTrash,
	IconUsers,
	IconX,
} from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { useToast } from "@/components/ui/use-toast";
import {
	activateEvent,
	closeEvent,
	deleteEvent,
	executeSettlement,
	leaveEvent,
	previewSettlement,
	startEvent,
} from "@/features/events/actions";
import { formatTime } from "@/features/events/agenda";
import { formatDate } from "@/lib/dates";

import { EventForm } from "../create/event-form";
import { EventDashboard } from "./_components/event-dashboard";
import { EventExpenses } from "./_components/event-expenses";
import { EventParticipants } from "./_components/event-participants";
import { EventProducts } from "./_components/event-products";
import { EventRevenues } from "./_components/event-revenues";

interface ParticipantData {
	userId: string;
	status: string;
	user: {
		id: string;
		prenom: string;
		nom: string;
		username: string;
		email: string;
		bucque: string | null;
		balance: number;
	};
}

interface EventData {
	id: string;
	shopId: string;
	name: string;
	status: string;
	type: string;
	startDate: Date | string;
	endDate: Date | string | null;
	startTime: string | null;
	endTime: string | null;
	acompte: number | null;
	revenues: Record<string, unknown>[];
	participants: ParticipantData[];
	maxParticipants: number | null;
	description: string | null;
	customMargin: number | null;
}

interface SettlementPreviewData {
	totalExpenses: number;
	totalWeight: number;
	costPerUnit: number;
	breakdown: Array<{
		userId: string;
		name: string;
		weight: number;
		alreadyPaid: number;
		diff: number;
	}>;
}

interface Props {
	event: EventData;
	slug: string;
	stats: Record<string, unknown>;
}

export function EventDetailsView({ event, slug, stats }: Props) {
	const router = useRouter();
	const [activeTab, setActiveTab] = useState<
		| "dashboard"
		| "participants"
		| "products"
		| "expenses"
		| "revenues"

		| "settings"
	>(event.type === "COMMERCIAL" ? "dashboard" : "participants");
	const [isPending, startTransition] = useTransition();
	const { toast } = useToast();

	// Settlement State
	const [settleOpen, setSettleOpen] = useState(false);
	const [settlementPreview, setSettlementPreview] = useState<SettlementPreviewData | null>(null);
	const [isSettling, setIsSettling] = useState(false);

	const isPayUpfront = (event.acompte || 0) > 0;

	const handleActivate = () => {
		if (!confirm("Voulez-vous vraiment activer cet événement ?")) return;
		startTransition(async () => {
			try {
				interface ActivateEventResult {
					insufficientUsers?: Array<{ id: string; name: string; }>;
					error?: string;
				}
				let result = (await activateEvent({
					shopId: event.shopId,
					eventId: event.id,
				})) as ActivateEventResult;

				if (result?.insufficientUsers) {
					const names = result.insufficientUsers
						.map((u: { name: string }) => u.name)
						.join("\n- ");
					const confirmRemove = confirm(
						`Les utilisateurs suivants n'ont pas assez de solde pour l'acompte :\n- ${names}\n\nVoulez-vous les retirer de l'événement et continuer l'activation ?`
					);

					if (confirmRemove) {
						let removeErrors = false;
						for (const user of result.insufficientUsers) {
							const removeResult = await leaveEvent({
								shopId: event.shopId,
								eventId: event.id,
								userId: user.id,
							});
							if (removeResult?.error) {
								toast({
									title: "Erreur suppression",
									description: `Impossible de retirer ${user.name}: ${removeResult.error}`,
									variant: "destructive",
								});
								removeErrors = true;
							}
						}

						if (removeErrors) return; // Stop if removal failed

						// Retry activation
						result = await activateEvent({
							shopId: event.shopId,
							eventId: event.id,
						});
					} else {
						return; // User cancelled
					}
				}

				if (result?.error) {
					toast({
						title: "Erreur",
						description: result.error,
						variant: "destructive",
					});
					return;
				}
				toast({ title: "Succès", description: "Événement activé" });
			} catch (e: unknown) {
				toast({
					title: "Erreur",
					description: (e as Error).message,
					variant: "destructive",
				});
			}
		});
	};

	const handleStart = () => {
		if (!confirm("Voulez-vous démarrer l'événement ? Les participants ne pourront plus quitter.")) return;
		startTransition(async () => {
			try {
				const result = await startEvent({
					shopId: event.shopId,
					eventId: event.id,
				});

				if (result?.error) {
					toast({
						title: "Erreur",
						description: result.error,
						variant: "destructive",
					});
					return;
				}
				toast({ title: "Succès", description: "Événement démarré" });
			} catch (e: unknown) {
				toast({
					title: "Erreur",
					description: (e as Error).message,
					variant: "destructive",
				});
			}
		});
	};

	const handleClose = () => {
		const isPayUpfront = (event.acompte || 0) > 0;
		const confirmMessage = isPayUpfront
			? "Voulez-vous vraiment solder cet événement ?\nCela calculera le bilan final pour chaque participant."
			: "Voulez-vous vraiment clôturer cet événement ?";


		if (isPayUpfront) {
			handlePreviewSettlement();
			return;
		}

		if (!confirm(confirmMessage)) return;
		startTransition(async () => {
			try {
				const result = await closeEvent({ eventId: event.id });
				if (result?.error) {
					toast({
						title: "Erreur",
						description: result.error,
						variant: "destructive",
					});
					return;
				}
				toast({
					title: "Succès",
					description: isPayUpfront ? "Événement soldé" : "Événement clôturé",
				});
			} catch (e: unknown) {
				toast({
					title: "Erreur",
					description: (e as Error).message,
					variant: "destructive",
				});
			}
		});
	};

	const handleDelete = () => {
		const confirmMessage =
			"ATTENTION: Cette action est irréversible.\nVoulez-vous vraiment supprimer cet événement ?";
		if (!confirm(confirmMessage)) return;

		startTransition(async () => {
			try {
				const result = await deleteEvent({
					shopId: event.shopId,
					eventId: event.id,
				});
				if (result?.error) {
					toast({
						title: "Erreur",
						description: result.error,
						variant: "destructive",
					});
					return;
				}
				toast({ title: "Succès", description: "Événement supprimé" });
				router.push(`/shops/${slug}/manage/events`);
			} catch (e: unknown) {
				toast({
					title: "Erreur",
					description: (e as Error).message,
					variant: "destructive",
				});
			}
		});
	};

	const handlePreviewSettlement = async () => {
		const result = await previewSettlement({
			shopId: event.shopId,
			eventId: event.id,
		});
		if (result?.error) {
			toast({
				title: "Erreur",
				description: result.error,
				variant: "destructive",
			});
			return;
		}
		setSettlementPreview(result);
		setSettleOpen(true);
	};

	const handleExecuteSettlement = async () => {
		if (
			!confirm(
				"Ceci va appliquer les remboursements/paiements et clôturer l'événement. Continuer ?"
			)
		)
			return;
		setIsSettling(true);
		try {
			const result = await executeSettlement({
				shopId: event.shopId,
				eventId: event.id,
			});

			if (result?.error) throw new Error(result.error);

			toast({
				title: "Succès",
				description: "Événement soldé et clôturé",
				variant: "default",
			});
			setSettleOpen(false);
			router.refresh();
		} catch (error: unknown) {
			toast({
				title: "Erreur",
				description: (error as Error).message || "Erreur lors du solde",
				variant: "destructive",
			});
		} finally {
			setIsSettling(false);
		}
	};

	const getStatusBadge = (status: string) => {
		switch (status) {
			case "DRAFT":
				return (
					<span className="bg-fg-subtle/10 text-fg-muted px-2 py-0.5 rounded text-xs border border-fg-subtle/20">
						Brouillon
					</span>
				);
			case "OPEN":
				return (
					<span className="bg-green-500/10 text-green-400 px-2 py-0.5 rounded text-xs border border-green-500/20">
						En cours
					</span>
				);
			case "STARTED":
				return (
					<span className="bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded text-xs border border-purple-500/20">
						Démarré
					</span>
				);
			case "CLOSED":
				return (
					<span className="bg-red-500/10 text-red-400 px-2 py-0.5 rounded text-xs border border-red-500/20">
						Clôturé
					</span>
				);
			case "ARCHIVED":
				return (
					<span className="bg-fg-subtle/10 text-fg-muted px-2 py-0.5 rounded text-xs border border-fg-subtle/20">
						Archivé
					</span>
				);
			default:
				return null;
		}
	};

	return (
		<div className="flex flex-col gap-6 p-4 md:p-8">
			{/* Header */}
			<div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
				<div>
					<div className="flex items-center gap-3 mb-1">
						<h1 className="text-2xl font-bold text-fg">{event.name}</h1>
						{getStatusBadge(event.status)}
					</div>
					<p className="text-fg-muted text-sm">
						{event.type === "SHARED_COST" ? "Coûts Partagés" : "Commercial"} •
						Du {formatDate(event.startDate)}
						{event.startTime && ` à ${formatTime(event.startTime)}`}
						{event.endDate &&
							` au ${formatDate(event.endDate)}`}
						{event.endTime &&
							(event.endDate
								? ` à ${formatTime(event.endTime)}`
								: ` jusqu'à ${formatTime(event.endTime)}`)}
					</p>
				</div>
				<div className="flex flex-wrap gap-4">
					{event.status === "DRAFT" && (
						<button
							onClick={handleActivate}
							disabled={isPending}
							className="flex items-center gap-2 px-4 py-2 rounded-md bg-green-500/10 text-green-400 hover:bg-green-500/20 border border-green-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
						>
							{isPending ? (
								<IconLoader2 size={16} className="animate-spin" />
							) : (
								<IconCheck size={16} />
							)}
							Activer l&apos;événement
						</button>
					)}

					{event.status === "OPEN" && (
						<>
							{event.type === "SHARED_COST" ? (
								<button
									onClick={handleStart}
									disabled={isPending}
									className="flex items-center gap-2 px-4 py-2 rounded-md bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 border border-orange-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
								>
									{isPending ? (
										<IconLoader2 size={16} className="animate-spin" />
									) : (
										<IconPlayerPlay size={16} />
									)}
									Démarrer l&apos;événement
								</button>
							) : (
								<button
									onClick={handleClose}
									disabled={isPending}
									className="flex items-center gap-2 px-4 py-2 rounded-md bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 border border-orange-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
								>
									{isPending ? (
										<IconLoader2 size={16} className="animate-spin" />
									) : (
										<IconLock size={16} />
									)}
									{isPayUpfront
										? "Solder l'événement"
										: "Clôturer l'événement"}
								</button>
							)}
						</>
					)}

					{event.status === "STARTED" && (
						<button
							onClick={handleClose}
							disabled={isPending}
							className="flex items-center gap-2 px-4 py-2 rounded-md bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 border border-orange-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
						>
							{isPending ? (
								<IconLoader2 size={16} className="animate-spin" />
							) : (
								<IconLock size={16} />
							)}
							{isPayUpfront ? "Solder l'événement" : "Clôturer l'événement"}
						</button>
					)}
				</div>
			</div>

			{/* Tabs Header */}
			<div className="flex border-b border-border overflow-x-auto">
				<button
					onClick={() => setActiveTab("dashboard")}
					className={`flex items-center gap-2 px-4 py-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap ${activeTab === "dashboard"
						? "border-accent-500 text-accent-400"
						: "border-transparent text-fg-muted hover:text-fg hover:border-border"
						}`}
				>
					<IconChartBar size={16} /> Tableau de bord
				</button>

				{event.type !== "COMMERCIAL" && (
					<button
						onClick={() => setActiveTab("participants")}
						className={`flex items-center gap-2 px-4 py-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap ${activeTab === "participants"
							? "border-accent-500 text-accent-400"
							: "border-transparent text-fg-muted hover:text-fg hover:border-border"
							}`}
					>
						<IconUsers size={16} /> Participants
					</button>
				)}

				{event.type === "COMMERCIAL" && (
					<button
						onClick={() => setActiveTab("products")}
						className={`flex items-center gap-2 px-4 py-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap ${activeTab === "products"
							? "border-accent-500 text-accent-400"
							: "border-transparent text-fg-muted hover:text-fg hover:border-border"
							}`}
					>
						<IconBasket size={16} /> Produits
					</button>
				)}

				<button
					onClick={() => setActiveTab("expenses")}
					className={`flex items-center gap-2 px-4 py-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap ${activeTab === "expenses"
						? "border-accent-500 text-accent-400"
						: "border-transparent text-fg-muted hover:text-fg hover:border-border"
						}`}
				>
					<IconReceipt size={16} /> Dépenses
				</button>
				<button
					onClick={() => setActiveTab("revenues")}
					className={`flex items-center gap-2 px-4 py-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap ${activeTab === "revenues"
						? "border-accent-500 text-accent-400"
						: "border-transparent text-fg-muted hover:text-fg hover:border-border"
						}`}
				>
					<IconReceipt size={16} /> Revenus
				</button>


				<button
					onClick={() => setActiveTab("settings")}
					className={`flex items-center gap-2 px-4 py-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap ${activeTab === "settings"
						? "border-accent-500 text-accent-400"
						: "border-transparent text-fg-muted hover:text-fg hover:border-border"
						}`}
				>
					<IconSettings size={16} /> Paramètres
				</button>
			</div>

			{/* Tabs Content */}
			<div className="py-4">
				{activeTab === "dashboard" && (
					<EventDashboard
						stats={stats}
						event={event}
						slug={slug}
						onActivate={handleActivate}
						onClose={handleClose}
						isPending={isPending}
					/>
				)}
				{activeTab === "participants" && (
					<EventParticipants event={event} slug={slug} />
				)}
				{activeTab === "products" && <EventProducts event={event} />}
				{activeTab === "expenses" && <EventExpenses event={event} />}
				{activeTab === "revenues" && (
					<EventRevenues event={event} revenues={event.revenues} />
				)}


				{activeTab === "settings" && (
					<div className="grid gap-8">
						{/* Edit Form */}
						<div>
							<h3 className="text-lg font-medium text-fg mb-4">
								Modifier l&apos;événement
							</h3>
							<EventForm
								shopId={event.shopId}
								slug={slug}
								initialData={event}
							/>
						</div>

						{/* Actions */}
						<div className="bg-elevated border border-border/50 rounded-lg p-6">
							<h3 className="text-lg font-medium text-fg mb-4 flex items-center gap-2">
								<IconAlertTriangle className="text-orange-400" />
								Actions
							</h3>
							<div className="flex flex-wrap gap-4">
								{event.status === "DRAFT" && (
									<button
										onClick={handleActivate}
										disabled={isPending}
										className="flex items-center gap-2 px-4 py-2 rounded-md bg-green-600 text-fg hover:bg-green-700 transition-colors disabled:opacity-50"
									>
										{isPending ? (
											<IconLoader2 size={16} className="animate-spin" />
										) : (
											<IconCheck size={16} />
										)}
										Activer l&apos;événement
									</button>
								)}

								{event.status === "OPEN" && (
									<button
										onClick={handleClose}
										disabled={isPending}
										className="flex items-center gap-2 px-4 py-2 rounded-md bg-orange-600 text-fg hover:bg-orange-700 transition-colors disabled:opacity-50"
									>
										{isPending ? (
											<IconLoader2 size={16} className="animate-spin" />
										) : (
											<IconCheck size={16} />
										)}
										Clôturer l&apos;événement
									</button>
								)}

								<button
									onClick={handleDelete}
									disabled={isPending}
									className="flex items-center gap-2 px-4 py-2 rounded-md bg-red-600 text-fg hover:bg-red-700 transition-colors disabled:opacity-50"
								>
									{isPending ? (
										<IconLoader2 size={16} className="animate-spin" />
									) : (
										<IconTrash size={16} />
									)}
									Supprimer l&apos;événement
								</button>
							</div>
						</div>
					</div>
				)}
			</div>


			{/* Settlement Modal */}
			{settleOpen && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
					<div className="bg-elevated border border-border rounded-lg shadow-xl w-full max-w-2xl p-6 flex flex-col gap-6 max-h-[90vh] overflow-y-auto">
						<div className="flex justify-between items-center">
							<h3 className="text-lg font-bold text-fg">
								Prévisualisation du Solde
							</h3>
							<button
								onClick={() => setSettleOpen(false)}
								className="text-fg-subtle hover:text-fg"
							>
								<IconX size={20} />
							</button>
						</div>

						{settlementPreview && (
							<div className="flex flex-col gap-6">
								<div className="grid grid-cols-3 gap-4">
									<div className="bg-surface-900 border border-border p-3 rounded-lg text-center">
										<div className="text-xs text-fg-subtle uppercase">
											Coût Total
										</div>
										<div className="text-lg font-bold text-fg">
											{(settlementPreview.totalExpenses / 100).toFixed(2)} €
										</div>
									</div>
									<div className="bg-surface-900 border border-border p-3 rounded-lg text-center">
										<div className="text-xs text-fg-subtle uppercase">
											Poids Total
										</div>
										<div className="text-lg font-bold text-fg">
											{settlementPreview.totalWeight}
										</div>
									</div>
									<div className="bg-surface-900 border border-border p-3 rounded-lg text-center">
										<div className="text-xs text-fg-subtle uppercase">
											Coût / Part
										</div>
										<div className="text-lg font-bold text-fg">
											{(settlementPreview.costPerUnit / 100).toFixed(2)} €
										</div>
									</div>
								</div>

								<div className="border border-border rounded-lg overflow-hidden max-h-60 overflow-y-auto custom-scrollbar">
									<table className="w-full text-sm text-left text-fg-muted">
										<thead className="bg-surface-900 text-fg uppercase text-xs sticky top-0">
											<tr>
												<th className="px-4 py-2">User</th>
												<th className="px-4 py-2">Part</th>
												<th className="px-4 py-2">Déjà Payé</th>
												<th className="px-4 py-2">Différence</th>
											</tr>
										</thead>
										<tbody className="divide-y divide-border">
											{settlementPreview.breakdown.map((item) => (
												<tr key={item.userId}>
													<td className="px-4 py-2">{item.name}</td>
													<td className="px-4 py-2">
														{(
															(settlementPreview.costPerUnit * item.weight) /
															100
														).toFixed(2)}{" "}
														€
													</td>
													<td className="px-4 py-2">
														{(item.alreadyPaid / 100).toFixed(2)} €
													</td>
													<td
														className={`px-4 py-2 font-medium ${item.diff > 0
															? "text-green-400"
															: item.diff < 0
																? "text-red-400"
																: "text-fg-subtle"
															}`}
													>
														{item.diff > 0 ? "+" : ""}
														{(item.diff / 100).toFixed(2)} €
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</div>

								<div className="flex justify-end gap-3">
									<button
										onClick={() => setSettleOpen(false)}
										className="px-4 py-2 rounded-md bg-elevated text-fg hover:bg-elevated transition-colors text-sm"
									>
										Annuler
									</button>
									<button
										onClick={handleExecuteSettlement}
										disabled={isSettling}
										className="px-4 py-2 rounded-md bg-orange-600 text-fg hover:bg-orange-700 transition-colors text-sm font-medium disabled:opacity-50"
									>
										{isSettling ? "..." : "Confirmer et Solder"}
									</button>
								</div>
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
