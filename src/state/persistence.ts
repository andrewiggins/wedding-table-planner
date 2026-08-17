import type { AppState, PersistedWeddingPlanV1 } from "../domain/types";
import { createInitialState } from "../domain/types";
import {
	parsePersistedPlan,
	parsePersistedPlanJson,
} from "../domain/validation";

export const STORAGE_KEY = "wedding-table-planner:v1";

export interface LoadResult {
	state: AppState;
	error?: string;
}

export const serializeState = (state: AppState): string => {
	const persisted: PersistedWeddingPlanV1 = {
		schemaVersion: 1,
		plan: state.plan,
	};
	if (state.arrangement) persisted.arrangement = state.arrangement;
	return JSON.stringify(persisted, null, 2);
};

export const deserializeState = (json: string): AppState => {
	const persisted = parsePersistedPlanJson(json);
	return persisted.arrangement
		? { plan: persisted.plan, arrangement: persisted.arrangement }
		: { plan: persisted.plan };
};

export const loadState = (storage: Pick<Storage, "getItem">): LoadResult => {
	const saved = storage.getItem(STORAGE_KEY);
	if (!saved) return { state: createInitialState() };
	try {
		return { state: deserializeState(saved) };
	} catch (error) {
		return {
			state: createInitialState(),
			error:
				error instanceof Error
					? `Your saved plan could not be opened: ${error.message}`
					: "Your saved plan could not be opened.",
		};
	}
};

export const saveState = (
	storage: Pick<Storage, "setItem">,
	state: AppState,
): void => {
	parsePersistedPlan(JSON.parse(serializeState(state)) as unknown);
	storage.setItem(STORAGE_KEY, serializeState(state));
};
