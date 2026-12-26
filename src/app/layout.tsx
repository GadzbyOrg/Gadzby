import "./globals.css";
import "./christmas.css";

import type { Metadata, Viewport } from "next";
import Script from "next/script";
import React from "react";

import { ServiceWorkerUnregister } from "@/components/ServiceWorkerUnregister";
import { ThemeProvider } from "@/components/theme-provider";
import { THEME_SCRIPT } from "@/components/theme-state";
import { getCampusName } from "@/features/settings/queries";

export async function generateMetadata(): Promise<Metadata> {
	const campusName = await getCampusName();
	const siteTitle = `Gadzby ${campusName}`.trim();

	return {
		title: { default: siteTitle, template: `%s | ${siteTitle}` },
		description: "Borgia 2.0",
		manifest: "/manifest.webmanifest",
		icons: {
			icon: "/icons/web-app-manifest-192x192.png",
			apple: "/apple-touch-icon.png",
		},
		appleWebApp: {
			capable: true,
			statusBarStyle: "default",
			title: "Gadzby",
		},
	};
}

export const viewport: Viewport = {
	themeColor: "#0f172a",
	viewportFit: "cover",
};

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html lang="fr" data-mode="dark" suppressHydrationWarning>
			<head>
				<script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
				<link rel="preconnect" href="https://fonts.googleapis.com" />
				<link
					rel="preconnect"
					href="https://fonts.gstatic.com"
					crossOrigin="anonymous"
				/>
				{/* eslint-disable-next-line @next/next/no-page-custom-font -- layout racine : la police est chargée sur toutes les pages */}
				<link
					href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,400;1,600;1,700&family=Grenze+Gotisch:wght@700&display=swap"
					rel="stylesheet"
				/>
			</head>
			<body>
				<ThemeProvider />
				<ServiceWorkerUnregister />
				{children}
				{process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL && process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID && (
					<Script
						defer
						src={process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL + "/script.js"}
						data-website-id={process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID}
						strategy="afterInteractive"
					/>
				)}
				{process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL && process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID && (
					<Script
						defer
						src={process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL + "/recorder.js"}
						data-website-id={process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID}
						data-sample-rate="0.15"
						data-mask-level="moderate"
						data-max-duration="300000"
					/>
				)}
			</body>
		</html>
	);
}
