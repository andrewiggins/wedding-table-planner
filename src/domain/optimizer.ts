import type {
	GuestId,
	SeatingResult,
	SeatingStrategy,
	WeddingPlanV1,
} from "./types";
import {
	buildRelationshipMatrix,
	createSeededRandom,
	generateRandomSeating,
	scoreAssignments,
	shuffleSeeded,
} from "./seating";
import type { RelationshipMatrix } from "./seating";

interface SeatingUnit {
	id: string;
	guestIds: GuestId[];
}

interface OptimizerOptions {
	starts?: number;
	iterationsPerStart?: number;
	onProgress?: (progress: number) => void;
}

const createUnits = (plan: WeddingPlanV1): SeatingUnit[] => {
	if (!plan.keepCouplesTogether)
		return plan.guests.map((guest) => ({ id: guest.id, guestIds: [guest.id] }));
	const coupled = new Set(plan.couples.flatMap((couple) => couple.partnerIds));
	return [
		...plan.couples.map((couple) => ({
			id: couple.id,
			guestIds: [...couple.partnerIds],
		})),
		...plan.guests
			.filter((guest) => !coupled.has(guest.id))
			.map((guest) => ({ id: guest.id, guestIds: [guest.id] })),
	];
};

const incrementalScore = (
	unit: SeatingUnit,
	tablemates: GuestId[],
	matrix: RelationshipMatrix,
	strategy: Exclude<SeatingStrategy, "random">,
): number => {
	let knownWeight = 0;
	let unfamiliarPairs = 0;
	for (const guestId of unit.guestIds) {
		for (const tablemateId of tablemates) {
			const weight = matrix.get(guestId)?.get(tablemateId) ?? 0;
			knownWeight += weight;
			if (weight === 0) unfamiliarPairs += 1;
		}
	}
	return strategy === "together"
		? knownWeight
		: unfamiliarPairs * 6 - knownWeight;
};

const objective = (
	assignments: Record<string, GuestId[]>,
	matrix: RelationshipMatrix,
	strategy: Exclude<SeatingStrategy, "random">,
): number => {
	const metrics = scoreAssignments(assignments, matrix);
	return strategy === "together"
		? metrics.knownPairWeight
		: metrics.unfamiliarPairPercentage * 10 - metrics.knownPairWeight;
};

const allocationsToAssignments = (
	allocations: Record<string, SeatingUnit[]>,
): Record<string, GuestId[]> =>
	Object.fromEntries(
		Object.entries(allocations).map(([tableId, units]) => [
			tableId,
			units.flatMap((unit) => unit.guestIds),
		]),
	);

const greedyConstruction = (
	plan: WeddingPlanV1,
	targets: Record<string, number>,
	matrix: RelationshipMatrix,
	strategy: Exclude<SeatingStrategy, "random">,
	seed: number,
): Record<string, SeatingUnit[]> => {
	const random = createSeededRandom(seed);
	const allocations = Object.fromEntries(
		plan.tables.map((table) => [table.id, [] as SeatingUnit[]]),
	) as Record<string, SeatingUnit[]>;
	const units = shuffleSeeded(createUnits(plan), random).sort(
		(left, right) => right.guestIds.length - left.guestIds.length,
	);
	for (const unit of units) {
		const candidates = plan.tables
			.filter((table) => {
				const count =
					allocations[table.id]?.reduce(
						(sum, item) => sum + item.guestIds.length,
						0,
					) ?? 0;
				return count + unit.guestIds.length <= (targets[table.id] ?? 0);
			})
			.map((table) => {
				const tablemates =
					allocations[table.id]?.flatMap((item) => item.guestIds) ?? [];
				return {
					table,
					score:
						incrementalScore(unit, tablemates, matrix, strategy) +
						random() * 0.0001,
				};
			})
			.sort((left, right) => right.score - left.score);
		const selected = candidates[0]?.table;
		if (!selected)
			throw new Error("The optimizer could not preserve balanced table sizes.");
		allocations[selected.id]?.push(unit);
	}
	return allocations;
};

const allocationsFromBaseline = (
	plan: WeddingPlanV1,
	assignments: Record<string, GuestId[]>,
): Record<string, SeatingUnit[]> => {
	const units = createUnits(plan);
	const tableByGuest = new Map<string, string>();
	for (const [tableId, guestIds] of Object.entries(assignments))
		for (const guestId of guestIds) tableByGuest.set(guestId, tableId);
	const allocations = Object.fromEntries(
		plan.tables.map((table) => [table.id, [] as SeatingUnit[]]),
	) as Record<string, SeatingUnit[]>;
	for (const unit of units) {
		const tableId = tableByGuest.get(unit.guestIds[0] ?? "");
		if (!tableId || !allocations[tableId])
			throw new Error("The initial arrangement is invalid.");
		allocations[tableId]?.push(unit);
	}
	return allocations;
};

const improveWithSwaps = (
	initial: Record<string, SeatingUnit[]>,
	matrix: RelationshipMatrix,
	strategy: Exclude<SeatingStrategy, "random">,
	random: () => number,
	iterations: number,
): { assignments: Record<string, GuestId[]>; score: number } => {
	const allocations = Object.fromEntries(
		Object.entries(initial).map(([id, units]) => [id, [...units]]),
	) as Record<string, SeatingUnit[]>;
	const tableIds = Object.keys(allocations);
	let assignments = allocationsToAssignments(allocations);
	let currentScore = objective(assignments, matrix, strategy);
	for (let iteration = 0; iteration < iterations; iteration += 1) {
		const leftTableId = tableIds[Math.floor(random() * tableIds.length)];
		const rightTableId = tableIds[Math.floor(random() * tableIds.length)];
		if (!leftTableId || !rightTableId || leftTableId === rightTableId) continue;
		const leftUnits = allocations[leftTableId] ?? [];
		const rightUnits = allocations[rightTableId] ?? [];
		if (leftUnits.length === 0 || rightUnits.length === 0) continue;
		const leftIndex = Math.floor(random() * leftUnits.length);
		const leftUnit = leftUnits[leftIndex];
		if (!leftUnit) continue;
		const matchingRightIndices = rightUnits
			.map((unit, index) =>
				unit.guestIds.length === leftUnit.guestIds.length ? index : -1,
			)
			.filter((index) => index >= 0);
		const rightIndex =
			matchingRightIndices[Math.floor(random() * matchingRightIndices.length)];
		if (rightIndex === undefined) continue;
		const rightUnit = rightUnits[rightIndex];
		if (!rightUnit) continue;
		leftUnits[leftIndex] = rightUnit;
		rightUnits[rightIndex] = leftUnit;
		const candidate = allocationsToAssignments(allocations);
		const candidateScore = objective(candidate, matrix, strategy);
		if (candidateScore >= currentScore) {
			assignments = candidate;
			currentScore = candidateScore;
		} else {
			leftUnits[leftIndex] = leftUnit;
			rightUnits[rightIndex] = rightUnit;
		}
	}
	return { assignments, score: currentScore };
};

export const generateOptimizedSeating = (
	plan: WeddingPlanV1,
	strategy: Exclude<SeatingStrategy, "random">,
	seed: number,
	options: OptimizerOptions = {},
): SeatingResult => {
	const starts = options.starts ?? 6;
	const iterations =
		options.iterationsPerStart ??
		Math.min(1600, Math.max(500, plan.guests.length * 5));
	const baseline = generateRandomSeating(plan, seed);
	const targets = Object.fromEntries(
		plan.tables.map((table) => [
			table.id,
			baseline.assignments[table.id]?.length ?? 0,
		]),
	) as Record<string, number>;
	const matrix = buildRelationshipMatrix(plan.guests, plan.groups);
	let best = improveWithSwaps(
		allocationsFromBaseline(plan, baseline.assignments),
		matrix,
		strategy,
		createSeededRandom(seed ^ 0x51f15e),
		iterations,
	);
	options.onProgress?.(Math.round(100 / (starts + 1)));
	for (let start = 0; start < starts; start += 1) {
		const startSeed = (seed + Math.imul(start + 1, 2654435761)) >>> 0;
		const initial = greedyConstruction(
			plan,
			targets,
			matrix,
			strategy,
			startSeed,
		);
		const candidate = improveWithSwaps(
			initial,
			matrix,
			strategy,
			createSeededRandom(startSeed ^ 0xa53a9d),
			iterations,
		);
		if (candidate.score > best.score) best = candidate;
		options.onProgress?.(Math.round(((start + 2) / (starts + 1)) * 100));
	}
	return {
		assignments: best.assignments,
		strategy,
		seed,
		metrics: scoreAssignments(best.assignments, matrix),
	};
};
