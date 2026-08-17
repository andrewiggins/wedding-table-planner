import { beforeEach, describe, expect, it } from "vitest";
import { createInitialState } from "../src/domain/types";
import { PlanValidationError } from "../src/domain/validation";
import {
	deserializeState,
	loadState,
	saveState,
	serializeState,
	STORAGE_KEY,
} from "../src/state/persistence";
import { appReducer } from "../src/state/reducer";

describe("persistence", () => {
	beforeEach(() => window.localStorage.clear());

	it("round-trips a valid version 1 plan", () => {
		const state = createInitialState();
		state.plan.guests.push({ id: "guest-1", name: "Ada Lovelace" });
		expect(deserializeState(serializeState(state))).toEqual(state);
	});

	it("autosaves and loads from localStorage", () => {
		const state = createInitialState();
		saveState(window.localStorage, state);
		expect(window.localStorage.getItem(STORAGE_KEY)).toContain(
			'"schemaVersion": 1',
		);
		expect(loadState(window.localStorage)).toEqual({ state });
	});

	it("reports malformed JSON and unsupported versions", () => {
		expect(() => deserializeState("not json")).toThrow("not valid JSON");
		expect(() => deserializeState('{"schemaVersion":2,"plan":{}}')).toThrow(
			"Unsupported plan version",
		);
	});

	it("recovers safely from corrupt localStorage", () => {
		window.localStorage.setItem(STORAGE_KEY, "broken");
		const loaded = loadState(window.localStorage);
		expect(loaded.state).toEqual(createInitialState());
		expect(loaded.error).toContain("could not be opened");
	});

	it("rejects dangling group references", () => {
		const state = createInitialState();
		state.plan.guests.push({ id: "guest-1", name: "Ada" });
		state.plan.groups.push({
			id: "group-1",
			name: "Friends",
			weight: 3,
			memberIds: ["guest-1", "missing"],
		});
		expect(() => deserializeState(serializeState(state))).toThrow(
			PlanValidationError,
		);
	});

	it("rejects an imported arrangement that separates a required couple", () => {
		const state = createInitialState();
		state.plan.guests = [
			{ id: "one", name: "One" },
			{ id: "two", name: "Two" },
		];
		state.plan.couples = [{ id: "couple", partnerIds: ["one", "two"] }];
		state.plan.tables = [
			{ id: "left", name: "Left", capacity: 1 },
			{ id: "right", name: "Right", capacity: 1 },
		];
		state.arrangement = {
			assignments: { left: ["one"], right: ["two"] },
			strategy: "random",
			seed: 1,
			metrics: {
				knownPairWeight: 0,
				familiarTablematePercentage: 0,
				unfamiliarPairPercentage: 0,
			},
		};
		expect(() => deserializeState(serializeState(state))).toThrow(
			"separates a couple",
		);
	});
});

describe("app reducer", () => {
	it("invalidates an arrangement when plan inputs change", () => {
		const state = createInitialState();
		const arranged = appReducer(state, {
			type: "set-arrangement",
			arrangement: {
				assignments: {},
				strategy: "random",
				seed: 12,
				metrics: {
					knownPairWeight: 0,
					familiarTablematePercentage: 0,
					unfamiliarPairPercentage: 0,
				},
			},
		});
		expect(
			appReducer(arranged, { type: "set-tables", tables: [] }).arrangement,
		).toBeUndefined();
	});
});
