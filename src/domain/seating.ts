import type {
	Couple,
	Guest,
	GuestGroup,
	GuestId,
	SeatingMetrics,
	SeatingResult,
	WeddingPlanV1,
	WeddingTable,
} from "./types";
import { getBalancedTargetOccupancies, getSeatingBlockers } from "./tables";

export type RelationshipMatrix = Map<GuestId, Map<GuestId, number>>;

export const createSeededRandom = (seed: number): (() => number) => {
	let state = seed >>> 0;
	return (): number => {
		state += 0x6d2b79f5;
		let value = state;
		value = Math.imul(value ^ (value >>> 15), value | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
};

export const shuffleSeeded = <T>(items: T[], random: () => number): T[] => {
	const result = [...items];
	for (let index = result.length - 1; index > 0; index -= 1) {
		const swapIndex = Math.floor(random() * (index + 1));
		const current = result[index];
		const swap = result[swapIndex];
		if (current !== undefined && swap !== undefined) {
			result[index] = swap;
			result[swapIndex] = current;
		}
	}
	return result;
};

export const buildRelationshipMatrix = (
	guests: Guest[],
	groups: GuestGroup[],
): RelationshipMatrix => {
	const matrix: RelationshipMatrix = new Map(
		guests.map((guest) => [guest.id, new Map<GuestId, number>()]),
	);
	for (const group of groups) {
		for (let left = 0; left < group.memberIds.length; left += 1) {
			for (let right = left + 1; right < group.memberIds.length; right += 1) {
				const leftId = group.memberIds[left];
				const rightId = group.memberIds[right];
				if (!leftId || !rightId) continue;
				const weight = Math.max(
					group.weight,
					matrix.get(leftId)?.get(rightId) ?? 0,
				);
				matrix.get(leftId)?.set(rightId, weight);
				matrix.get(rightId)?.set(leftId, weight);
			}
		}
	}
	return matrix;
};

export const scoreAssignments = (
	assignments: Record<string, GuestId[]>,
	matrix: RelationshipMatrix,
): SeatingMetrics => {
	let knownPairWeight = 0;
	let knownPairs = 0;
	let totalPairs = 0;
	for (const tablemates of Object.values(assignments)) {
		for (let left = 0; left < tablemates.length; left += 1) {
			for (let right = left + 1; right < tablemates.length; right += 1) {
				const leftId = tablemates[left];
				const rightId = tablemates[right];
				if (!leftId || !rightId) continue;
				totalPairs += 1;
				const weight = matrix.get(leftId)?.get(rightId) ?? 0;
				knownPairWeight += weight;
				if (weight > 0) knownPairs += 1;
			}
		}
	}
	return {
		knownPairWeight,
		familiarTablematePercentage:
			totalPairs === 0 ? 0 : (knownPairs / totalPairs) * 100,
		unfamiliarPairPercentage:
			totalPairs === 0 ? 0 : ((totalPairs - knownPairs) / totalPairs) * 100,
	};
};

interface SeatingUnit {
	guestIds: GuestId[];
}

const createUnits = (
	guests: Guest[],
	couples: Couple[],
	keepTogether: boolean,
): SeatingUnit[] => {
	if (!keepTogether) return guests.map((guest) => ({ guestIds: [guest.id] }));
	const coupled = new Set(couples.flatMap((couple) => couple.partnerIds));
	return [
		...couples.map((couple) => ({ guestIds: [...couple.partnerIds] })),
		...guests
			.filter((guest) => !coupled.has(guest.id))
			.map((guest) => ({ guestIds: [guest.id] })),
	];
};

const chooseTable = (
	unit: SeatingUnit,
	tables: WeddingTable[],
	assignments: Record<string, GuestId[]>,
	targets: Record<string, number>,
	random: () => number,
): WeddingTable | undefined => {
	const fitting = tables.filter(
		(table) =>
			(assignments[table.id]?.length ?? 0) + unit.guestIds.length <=
			table.capacity,
	);
	const withinTarget = fitting.filter(
		(table) =>
			(assignments[table.id]?.length ?? 0) + unit.guestIds.length <=
			(targets[table.id] ?? 0),
	);
	const candidates = withinTarget.length > 0 ? withinTarget : fitting;
	return [...candidates].sort((left, right) => {
		const leftRemaining =
			(targets[left.id] ?? 0) - (assignments[left.id]?.length ?? 0);
		const rightRemaining =
			(targets[right.id] ?? 0) - (assignments[right.id]?.length ?? 0);
		return rightRemaining - leftRemaining || random() - 0.5;
	})[0];
};

export const generateRandomSeating = (
	plan: WeddingPlanV1,
	seed: number,
): SeatingResult => {
	const blockers = getSeatingBlockers(
		plan.guests,
		plan.tables,
		plan.couples,
		plan.keepCouplesTogether,
	);
	if (blockers.length > 0) throw new Error(blockers.join(" "));
	const random = createSeededRandom(seed);
	const targets = getBalancedTargetOccupancies(plan.guests.length, plan.tables);
	const assignments = Object.fromEntries(
		plan.tables.map((table) => [table.id, [] as GuestId[]]),
	) as Record<string, GuestId[]>;
	const units = shuffleSeeded(
		createUnits(plan.guests, plan.couples, plan.keepCouplesTogether),
		random,
	).sort((left, right) => right.guestIds.length - left.guestIds.length);
	for (const unit of units) {
		const table = chooseTable(unit, plan.tables, assignments, targets, random);
		if (!table) throw new Error("Could not find a valid table assignment.");
		assignments[table.id]?.push(...unit.guestIds);
	}
	return {
		assignments,
		strategy: "random",
		seed,
		metrics: scoreAssignments(
			assignments,
			buildRelationshipMatrix(plan.guests, plan.groups),
		),
	};
};

export const assertValidSeating = (
	plan: WeddingPlanV1,
	result: SeatingResult,
): void => {
	const validGuestIds = new Set(plan.guests.map((guest) => guest.id));
	const seen = new Set<string>();
	for (const table of plan.tables) {
		const assigned = result.assignments[table.id] ?? [];
		if (assigned.length > table.capacity)
			throw new Error(`${table.name} exceeds capacity.`);
		for (const id of assigned) {
			if (!validGuestIds.has(id) || seen.has(id))
				throw new Error("Every guest must be assigned exactly once.");
			seen.add(id);
		}
	}
	if (seen.size !== validGuestIds.size)
		throw new Error("Every guest must be assigned exactly once.");
	if (plan.keepCouplesTogether) {
		for (const couple of plan.couples) {
			if (
				!Object.values(result.assignments).some((ids) =>
					couple.partnerIds.every((id) => ids.includes(id)),
				)
			) {
				throw new Error("Every couple must be assigned together.");
			}
		}
	}
};

export const newArrangementSeed = (): number =>
	crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now();
