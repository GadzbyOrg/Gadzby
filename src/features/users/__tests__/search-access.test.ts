import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/db";
import { getLoginHideUserDetails } from "@/features/settings/queries";
import { getUserFamss } from "@/features/shops/queries";
import { verifySession } from "@/lib/session";

import { getUsers, searchUsersPublicAction, searchUsersWithBalanceAction } from "../actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({ verifySession: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logAction: vi.fn() }));
vi.mock("@/features/settings/queries", () => ({ getLoginHideUserDetails: vi.fn() }));
vi.mock("@/db", () => ({
	db: {
		query: {
			users: { findMany: vi.fn() },
			shopUsers: { findMany: vi.fn() },
			famsMembers: { findMany: vi.fn() },
		},
		select: vi.fn(() => ({ from: () => ({ where: async () => [{ count: 0 }] }) })),
	},
}));

const row = { id: "u2", username: "12li223", nom: "Doe", prenom: "Jo", promss: "223", image: "a.png" };
const login = (permissions: string[] = []) =>
	vi.mocked(verifySession).mockResolvedValue({ userId: "u1", permissions } as any);
const worksWith = (permissions: string[]) =>
	vi.mocked(db.query.shopUsers.findMany).mockResolvedValue([{ shopRole: { permissions } }] as any);

describe("accès aux recherches d'utilisateurs", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(verifySession).mockResolvedValue(null);
		vi.mocked(getLoginHideUserDetails).mockResolvedValue(false);
		vi.mocked(db.query.users.findMany).mockResolvedValue([row] as any);
		vi.mocked(db.query.shopUsers.findMany).mockResolvedValue([]);
		vi.mocked(db.query.famsMembers.findMany).mockResolvedValue([]);
	});

	it("refuse la recherche avec soldes sans session, puis sans droit de vente", async () => {
		expect(await searchUsersWithBalanceAction("a")).toEqual({ error: "Non autorisé" });
		login();
		worksWith(["VIEW_STATS"]);
		expect(await searchUsersWithBalanceAction("a")).toEqual({ error: "Non autorisé" });
		expect(db.query.users.findMany).not.toHaveBeenCalled();
	});

	it("autorise la recherche avec soldes aux vendeurs et aux administrateurs", async () => {
		login();
		worksWith(["SELL"]);
		expect(await searchUsersWithBalanceAction("a")).toEqual({ users: [row] });
		login(["ADMIN_ACCESS"]);
		expect(await searchUsersWithBalanceAction("a")).toEqual({ users: [row] });
	});

	it("ne renvoie jamais l'email ni le solde dans la recherche publique", async () => {
		await searchUsersPublicAction("a");
		const { columns } = vi.mocked(db.query.users.findMany).mock.calls[0][0]!;
		expect(columns).not.toHaveProperty("email");
		expect(columns).not.toHaveProperty("balance");
	});

	it("applique le masquage des identités côté serveur sur la page de connexion", async () => {
		vi.mocked(getLoginHideUserDetails).mockResolvedValue(true);
		expect(await searchUsersPublicAction("a")).toEqual({
			users: [{ id: "u2", username: "12li223", promss: "223" }],
		});
		login();
		expect(await searchUsersPublicAction("a")).toEqual({ users: [row] });
	});

	it("réserve les Fam'ss d'autrui aux vendeurs", async () => {
		login();
		expect((await getUserFamss({ userId: "u2" })).error).toBe("Non autorisé");
		expect((await getUserFamss({})).famss).toEqual([]);
		worksWith(["SELL"]);
		expect((await getUserFamss({ userId: "u2" })).famss).toEqual([]);
	});

	it("exclut les secrets de la liste d'administration", async () => {
		login(["MANAGE_USERS"]);
		await getUsers();
		expect(vi.mocked(db.query.users.findMany).mock.calls[0][0]!.columns).toEqual({
			passwordHash: false,
			resetPasswordToken: false,
			resetPasswordExpires: false,
		});
	});
});
