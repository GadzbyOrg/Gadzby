import { readdirSync, readFileSync } from "fs";
import { join, relative } from "path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");
/** Relations vers `users` : préciser les colonnes. */
const WHOLE_USER = /^(?!\s*(?:\*|\/\/)).*\b(user|issuer|targetUser|receiverUser|creator):\s*true\b/;

const sources = readdirSync(SRC, { recursive: true, encoding: "utf8" })
	.filter((file) => /\.tsx?$/.test(file) && !file.includes("__tests__"))
	.map((file) => join(SRC, file));

describe("relations vers users", () => {
	it("aucune relation ne charge un utilisateur entier", () => {
		const offenders = sources.flatMap((file) =>
			readFileSync(file, "utf8")
				.split("\n")
				.flatMap((line, i) =>
					WHOLE_USER.test(line) ? [`${relative(SRC, file)}:${i + 1}`] : [],
				),
		);
		expect(offenders).toEqual([]);
	});
});
