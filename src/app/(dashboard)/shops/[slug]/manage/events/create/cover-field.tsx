"use client";

import { IconPhotoPlus, IconTrash } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { getCoverUrl } from "@/features/events/agenda";

const MAX_SIZE_MB = 10;
const ACCEPTED_TYPES = "image/jpeg,image/png,image/webp";

/** undefined : inchangé, null : à retirer, File : à envoyer. */
export type CoverChange = File | null | undefined;

interface CoverFieldProps {
	savedCover?: string | null;
	change: CoverChange;
	onChange: (change: CoverChange) => void;
}

export function CoverField({ savedCover, change, onChange }: CoverFieldProps) {
	const inputRef = useRef<HTMLInputElement>(null);
	const [error, setError] = useState<string | null>(null);
	const [localPreview, setLocalPreview] = useState<string | null>(null);

	useEffect(() => () => {
		if (localPreview) URL.revokeObjectURL(localPreview);
	}, [localPreview]);

	const savedPreview = savedCover && change === undefined ? getCoverUrl(savedCover) : null;
	const preview = change ? localPreview : savedPreview;

	const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		// Permet de choisir à nouveau le même fichier.
		e.target.value = "";
		if (!file) return;
		if (!ACCEPTED_TYPES.split(",").includes(file.type)) {
			setError("Formats acceptés : JPG, PNG, WebP.");
			return;
		}
		if (file.size > MAX_SIZE_MB * 1024 * 1024) {
			setError(`Image trop lourde (${MAX_SIZE_MB} Mo maximum).`);
			return;
		}
		setError(null);
		setLocalPreview(URL.createObjectURL(file));
		onChange(file);
	};

	const handleRemove = () => {
		setError(null);
		setLocalPreview(null);
		onChange(savedCover ? null : undefined);
	};

	return (
		<div className="flex flex-col gap-2">
			<span className="text-sm font-medium text-fg">Visuel (Optionnel)</span>
			<div className="flex flex-col items-start gap-4 sm:flex-row">
				{preview && (
					// eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:)
					<img
						src={preview}
						alt="Aperçu du visuel"
						className="h-40 w-32 shrink-0 rounded-lg border border-border bg-surface-900 object-contain"
					/>
				)}
				<div className="flex min-w-0 flex-col items-start gap-2">
					<button
						type="button"
						onClick={() => inputRef.current?.click()}
						className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface-900 px-4 text-sm font-medium text-fg transition-colors hover:border-accent-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
					>
						<IconPhotoPlus size={18} />
						{preview ? "Changer" : "Ajouter un visuel"}
					</button>
					{preview && (
						<button
							type="button"
							onClick={handleRemove}
							className="flex min-h-11 items-center gap-2 rounded px-1 text-sm font-medium text-red-500 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
						>
							<IconTrash size={18} />
							Retirer
						</button>
					)}
					<span className="text-xs text-fg-subtle">
						Affiche au format portrait de préférence. JPG, PNG ou WebP, {MAX_SIZE_MB} Mo maximum.
					</span>
					{error && (
						<span role="alert" className="text-xs text-red-400">
							{error}
						</span>
					)}
				</div>
			</div>
			<input
				ref={inputRef}
				type="file"
				accept={ACCEPTED_TYPES}
				aria-label="Fichier du visuel"
				className="hidden"
				onChange={handleFile}
			/>
		</div>
	);
}
