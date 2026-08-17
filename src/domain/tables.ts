import type { Couple, Guest, WeddingTable } from "./types";
import { createStableId } from "./guests";

export interface SeatSummary {
	totalGuests: number;
	totalSeats: number;
	remainingSeats: number;
}

export const createTables = (
	existing: WeddingTable[],
	count: number,
	capacity: number,
): WeddingTable[] => {
	if (!Number.isInteger(count) || count < 1 || count > 100)
		throw new Error("Add between 1 and 100 tables at a time.");
	if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100)
		throw new Error("Table capacity must be from 1 to 100.");
	return Array.from({ length: count }, (_, index) => ({
		id: createStableId(),
		name: `Table ${existing.length + index + 1}`,
		capacity,
	}));
};

export const getSeatSummary = (
	guests: Guest[],
	tables: WeddingTable[],
): SeatSummary => {
	const totalSeats = tables.reduce((sum, table) => sum + table.capacity, 0);
	return {
		totalGuests: guests.length,
		totalSeats,
		remainingSeats: totalSeats - guests.length,
	};
};

export const getBalancedTargetOccupancies = (
	guestCount: number,
	tables: WeddingTable[],
): Record<string, number> => {
	const targets = Object.fromEntries(
		tables.map((table) => [table.id, 0]),
	) as Record<string, number>;
	for (let assigned = 0; assigned < guestCount; assigned += 1) {
		const available = tables.filter(
			(table) => (targets[table.id] ?? 0) < table.capacity,
		);
		if (available.length === 0) break;
		available.sort((left, right) => {
			const leftCount = targets[left.id] ?? 0;
			const rightCount = targets[right.id] ?? 0;
			return (
				leftCount - rightCount ||
				leftCount / left.capacity - rightCount / right.capacity ||
				left.id.localeCompare(right.id)
			);
		});
		const selected = available[0];
		if (selected) targets[selected.id] = (targets[selected.id] ?? 0) + 1;
	}
	return targets;
};

export const getSeatingBlockers = (
	guests: Guest[],
	tables: WeddingTable[],
	couples: Couple[],
	keepCouplesTogether: boolean,
): string[] => {
	const blockers: string[] = [];
	if (guests.length === 0) blockers.push("Add at least one guest.");
	if (tables.length === 0) blockers.push("Add at least one table.");
	const totalCapacity = tables.reduce((sum, table) => sum + table.capacity, 0);
	if (guests.length > totalCapacity)
		blockers.push(
			`Add ${guests.length - totalCapacity} more seat${guests.length - totalCapacity === 1 ? "" : "s"}.`,
		);
	if (keepCouplesTogether && couples.length > 0) {
		const remaining = tables
			.map((table) => table.capacity)
			.sort((a, b) => b - a);
		for (const _couple of couples) {
			const index = remaining.findIndex((capacity) => capacity >= 2);
			if (index === -1) {
				blockers.push(
					"The current table capacities cannot keep every couple together.",
				);
				break;
			}
			remaining[index] = (remaining[index] ?? 0) - 2;
			remaining.sort((a, b) => b - a);
		}
	}
	return blockers;
};
