export type GuestId = string;
export type GroupId = string;
export type CoupleId = string;
export type TableId = string;

export interface Guest {
	id: GuestId;
	name: string;
}

export interface GuestGroup {
	id: GroupId;
	name: string;
	weight: number;
	memberIds: GuestId[];
}

export interface Couple {
	id: CoupleId;
	partnerIds: [GuestId, GuestId];
}

export interface WeddingTable {
	id: TableId;
	name: string;
	capacity: number;
}

export type SeatingStrategy = "random" | "together" | "meet-new";

export interface SeatingOptions {
	keepCouplesTogether: boolean;
	seed: number;
}

export interface SeatingMetrics {
	knownPairWeight: number;
	familiarTablematePercentage: number;
	unfamiliarPairPercentage: number;
}

export interface SeatingResult {
	assignments: Record<TableId, GuestId[]>;
	strategy: SeatingStrategy;
	seed: number;
	metrics: SeatingMetrics;
}

export interface WeddingPlanV1 {
	guests: Guest[];
	groups: GuestGroup[];
	couples: Couple[];
	tables: WeddingTable[];
	keepCouplesTogether: boolean;
}

export interface PersistedWeddingPlanV1 {
	schemaVersion: 1;
	plan: WeddingPlanV1;
	arrangement?: SeatingResult;
}

export interface AppState {
	plan: WeddingPlanV1;
	arrangement?: SeatingResult;
}

export const createEmptyPlan = (): WeddingPlanV1 => ({
	guests: [],
	groups: [],
	couples: [],
	tables: [],
	keepCouplesTogether: true,
});

export const createInitialState = (): AppState => ({ plan: createEmptyPlan() });
