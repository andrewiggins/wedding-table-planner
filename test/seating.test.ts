import { describe, expect, it } from "vitest";
import type { WeddingPlanV1 } from "../src/domain/types";
import {
	assertValidSeating,
	generateRandomSeating,
} from "../src/domain/seating";
import {
	createTables,
	getBalancedTargetOccupancies,
	getSeatSummary,
	getSeatingBlockers,
} from "../src/domain/tables";

const planFixture = (): WeddingPlanV1 => ({
	guests: Array.from({ length: 9 }, (_, index) => ({
		id: `g${index + 1}`,
		name: `Guest ${index + 1}`,
	})),
	groups: [
		{
			id: "friends",
			name: "Friends",
			weight: 4,
			memberIds: ["g1", "g2", "g3"],
		},
	],
	couples: [{ id: "couple", partnerIds: ["g1", "g2"] }],
	tables: [
		{ id: "small", name: "Small", capacity: 4 },
		{ id: "large", name: "Large", capacity: 7 },
	],
	keepCouplesTogether: true,
});

describe("tables", () => {
	it("creates a named bulk set and supports mixed capacities", () => {
		const tables = createTables([], 2, 8);
		tables[1]!.capacity = 10;
		expect(tables.map((table) => [table.name, table.capacity])).toEqual([
			["Table 1", 8],
			["Table 2", 10],
		]);
	});

	it("summarizes seats and balances target occupancy", () => {
		const plan = planFixture();
		expect(getSeatSummary(plan.guests, plan.tables)).toEqual({
			totalGuests: 9,
			totalSeats: 11,
			remainingSeats: 2,
		});
		expect(getBalancedTargetOccupancies(9, plan.tables)).toEqual({
			small: 4,
			large: 5,
		});
	});

	it("reports insufficient and couple-incompatible capacity", () => {
		const plan = planFixture();
		expect(
			getSeatingBlockers(
				plan.guests,
				[{ id: "tiny", name: "Tiny", capacity: 1 }],
				plan.couples,
				true,
			),
		).toEqual(
			expect.arrayContaining([
				expect.stringContaining("more seat"),
				expect.stringContaining("cannot keep every couple"),
			]),
		);
	});
});

describe("random seating strategy", () => {
	it("is deterministic for a fixed seed and satisfies the strategy contract", () => {
		const plan = planFixture();
		const first = generateRandomSeating(plan, 2468);
		const second = generateRandomSeating(plan, 2468);
		expect(first).toEqual(second);
		expect(() => assertValidSeating(plan, first)).not.toThrow();
	});

	it("does not special-case couples when the option is disabled", () => {
		const plan = planFixture();
		plan.keepCouplesTogether = false;
		for (let seed = 1; seed < 30; seed += 1)
			expect(() =>
				assertValidSeating(plan, generateRandomSeating(plan, seed)),
			).not.toThrow();
	});

	it("safely handles a disconnected social graph", () => {
		const plan = planFixture();
		plan.groups = [];
		const result = generateRandomSeating(plan, 42);
		expect(result.metrics.knownPairWeight).toBe(0);
		expect(result.metrics.unfamiliarPairPercentage).toBe(100);
	});
});
