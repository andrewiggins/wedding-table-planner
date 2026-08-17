import type {
	AppState,
	Couple,
	Guest,
	GuestGroup,
	SeatingResult,
	WeddingPlanV1,
	WeddingTable,
} from "../domain/types";

export type AppAction =
	| { type: "replace"; state: AppState }
	| { type: "set-guests"; guests: Guest[] }
	| { type: "set-groups"; groups: GuestGroup[] }
	| { type: "set-couples"; couples: Couple[] }
	| { type: "set-tables"; tables: WeddingTable[] }
	| { type: "set-keep-couples"; value: boolean }
	| { type: "set-arrangement"; arrangement: SeatingResult }
	| { type: "clear-arrangement" };

const invalidate = (plan: WeddingPlanV1): AppState => ({ plan });

export const appReducer = (state: AppState, action: AppAction): AppState => {
	switch (action.type) {
		case "replace":
			return action.state;
		case "set-guests":
			return invalidate({ ...state.plan, guests: action.guests });
		case "set-groups":
			return invalidate({ ...state.plan, groups: action.groups });
		case "set-couples":
			return invalidate({ ...state.plan, couples: action.couples });
		case "set-tables":
			return invalidate({ ...state.plan, tables: action.tables });
		case "set-keep-couples":
			return invalidate({ ...state.plan, keepCouplesTogether: action.value });
		case "set-arrangement":
			return { ...state, arrangement: action.arrangement };
		case "clear-arrangement": {
			const { arrangement: _arrangement, ...rest } = state;
			return rest;
		}
	}
};
