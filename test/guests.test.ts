import { describe, expect, it } from "vitest";
import { createInitialState } from "../src/domain/types";
import {
	createCouple,
	createGroup,
	createGuest,
	deleteGuestCascade,
	renameGuest,
} from "../src/domain/guests";
import { deriveRelationshipGraph } from "../src/domain/graph";

describe("guest domain", () => {
	it("normalizes names and enforces case-insensitive uniqueness", () => {
		const ada = createGuest([], "  Ada   Lovelace  ", "ada");
		expect(ada.name).toBe("Ada Lovelace");
		expect(() => createGuest([ada], "ada lovelace")).toThrow(
			"already on the guest list",
		);
	});

	it("keeps stable IDs when renaming", () => {
		const guests = renameGuest(
			[{ id: "ada", name: "Ada" }],
			"ada",
			"Augusta Ada",
		);
		expect(guests).toEqual([{ id: "ada", name: "Augusta Ada" }]);
	});

	it("requires valid groups and exclusive couples", () => {
		expect(() => createGroup([], "Friends", 3, ["ada"])).toThrow(
			"at least two",
		);
		const couple = createCouple([], ["ada", "charles"], "couple-1");
		expect(() => createCouple([couple], ["ada", "grace"])).toThrow(
			"only one couple",
		);
	});

	it("uses the strongest weight when groups overlap", () => {
		const graph = deriveRelationshipGraph(
			[
				{ id: "a", name: "A" },
				{ id: "b", name: "B" },
			],
			[
				{ id: "g1", name: "Work", weight: 2, memberIds: ["a", "b"] },
				{ id: "g2", name: "Family", weight: 5, memberIds: ["a", "b"] },
			],
			[],
		);
		expect(graph.edges).toEqual([
			{ sourceId: "a", targetId: "b", weight: 5, type: "relationship" },
		]);
	});

	it("cascades guest deletion through groups, couples, and arrangement", () => {
		const state = createInitialState();
		state.plan.guests = [
			{ id: "a", name: "A" },
			{ id: "b", name: "B" },
			{ id: "c", name: "C" },
		];
		state.plan.groups = [
			{ id: "group", name: "Friends", weight: 4, memberIds: ["a", "b", "c"] },
		];
		state.plan.couples = [{ id: "couple", partnerIds: ["a", "b"] }];
		state.arrangement = {
			assignments: {},
			strategy: "random",
			seed: 1,
			metrics: {
				knownPairWeight: 0,
				familiarTablematePercentage: 0,
				unfamiliarPairPercentage: 0,
			},
		};
		const result = deleteGuestCascade(state, "a");
		expect(result.plan.groups[0]?.memberIds).toEqual(["b", "c"]);
		expect(result.plan.couples).toEqual([]);
		expect(result.arrangement).toBeUndefined();
	});
});
