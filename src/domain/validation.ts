import type {
	Couple,
	Guest,
	GuestGroup,
	PersistedWeddingPlanV1,
	SeatingResult,
	WeddingPlanV1,
	WeddingTable,
} from "./types";

export class PlanValidationError extends Error {
	public constructor(message: string) {
		super(message);
		this.name = "PlanValidationError";
	}
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const requireRecord = (
	value: unknown,
	label: string,
): Record<string, unknown> => {
	if (!isRecord(value))
		throw new PlanValidationError(`${label} must be an object.`);
	return value;
};

const requireArray = (value: unknown, label: string): unknown[] => {
	if (!Array.isArray(value))
		throw new PlanValidationError(`${label} must be a list.`);
	return value;
};

const requireString = (value: unknown, label: string): string => {
	if (typeof value !== "string" || !value.trim()) {
		throw new PlanValidationError(`${label} must be a non-empty string.`);
	}
	return value;
};

const requireId = (value: unknown, label: string): string =>
	requireString(value, label);

const ensureUniqueIds = (items: { id: string }[], label: string): void => {
	const ids = new Set<string>();
	for (const item of items) {
		if (ids.has(item.id))
			throw new PlanValidationError(`${label} IDs must be unique.`);
		ids.add(item.id);
	}
};

export const normalizeGuestName = (name: string): string =>
	name.trim().replace(/\s+/g, " ").toLocaleLowerCase();

const parseGuest = (value: unknown, index: number): Guest => {
	const guest = requireRecord(value, `Guest ${index + 1}`);
	return {
		id: requireId(guest.id, `Guest ${index + 1} ID`),
		name: requireString(guest.name, `Guest ${index + 1} name`)
			.trim()
			.replace(/\s+/g, " "),
	};
};

const parseGroup = (value: unknown, index: number): GuestGroup => {
	const group = requireRecord(value, `Group ${index + 1}`);
	if (
		!Number.isInteger(group.weight) ||
		Number(group.weight) < 1 ||
		Number(group.weight) > 5
	) {
		throw new PlanValidationError(
			`Group ${index + 1} weight must be from 1 to 5.`,
		);
	}
	const memberIds = requireArray(
		group.memberIds,
		`Group ${index + 1} members`,
	).map((memberId, memberIndex) =>
		requireId(memberId, `Group ${index + 1} member ${memberIndex + 1}`),
	);
	if (memberIds.length < 2 || new Set(memberIds).size !== memberIds.length) {
		throw new PlanValidationError(
			`Group ${index + 1} must have at least two distinct members.`,
		);
	}
	return {
		id: requireId(group.id, `Group ${index + 1} ID`),
		name: requireString(group.name, `Group ${index + 1} name`).trim(),
		weight: Number(group.weight),
		memberIds,
	};
};

const parseCouple = (value: unknown, index: number): Couple => {
	const couple = requireRecord(value, `Couple ${index + 1}`);
	const ids = requireArray(couple.partnerIds, `Couple ${index + 1} partners`);
	if (ids.length !== 2)
		throw new PlanValidationError(
			`Couple ${index + 1} must have exactly two partners.`,
		);
	const partnerIds: [string, string] = [
		requireId(ids[0], `Couple ${index + 1} first partner`),
		requireId(ids[1], `Couple ${index + 1} second partner`),
	];
	if (partnerIds[0] === partnerIds[1]) {
		throw new PlanValidationError(
			`Couple ${index + 1} partners must be different guests.`,
		);
	}
	return { id: requireId(couple.id, `Couple ${index + 1} ID`), partnerIds };
};

const parseTable = (value: unknown, index: number): WeddingTable => {
	const table = requireRecord(value, `Table ${index + 1}`);
	if (
		!Number.isInteger(table.capacity) ||
		Number(table.capacity) < 1 ||
		Number(table.capacity) > 100
	) {
		throw new PlanValidationError(
			`Table ${index + 1} capacity must be from 1 to 100.`,
		);
	}
	return {
		id: requireId(table.id, `Table ${index + 1} ID`),
		name: requireString(table.name, `Table ${index + 1} name`).trim(),
		capacity: Number(table.capacity),
	};
};

const parsePlan = (value: unknown): WeddingPlanV1 => {
	const raw = requireRecord(value, "Plan");
	const guests = requireArray(raw.guests, "Guests").map(parseGuest);
	if (guests.length > 300)
		throw new PlanValidationError("A plan can contain up to 300 guests.");
	const groups = requireArray(raw.groups, "Groups").map(parseGroup);
	const couples = requireArray(raw.couples, "Couples").map(parseCouple);
	const tables = requireArray(raw.tables, "Tables").map(parseTable);
	if (typeof raw.keepCouplesTogether !== "boolean") {
		throw new PlanValidationError(
			"Keep-couples-together must be true or false.",
		);
	}
	ensureUniqueIds(guests, "Guest");
	ensureUniqueIds(groups, "Group");
	ensureUniqueIds(couples, "Couple");
	ensureUniqueIds(tables, "Table");
	const normalizedNames = guests.map((guest) => normalizeGuestName(guest.name));
	if (new Set(normalizedNames).size !== normalizedNames.length) {
		throw new PlanValidationError(
			"Guest names must be unique (ignoring capitalization). ",
		);
	}
	const guestIds = new Set(guests.map((guest) => guest.id));
	for (const group of groups) {
		if (group.memberIds.some((id) => !guestIds.has(id))) {
			throw new PlanValidationError(
				`Group “${group.name}” refers to a guest that does not exist.`,
			);
		}
	}
	const coupledGuests = new Set<string>();
	for (const couple of couples) {
		for (const id of couple.partnerIds) {
			if (!guestIds.has(id))
				throw new PlanValidationError(
					"A couple refers to a guest that does not exist.",
				);
			if (coupledGuests.has(id))
				throw new PlanValidationError("A guest may belong to only one couple.");
			coupledGuests.add(id);
		}
	}
	return {
		guests,
		groups,
		couples,
		tables,
		keepCouplesTogether: raw.keepCouplesTogether,
	};
};

const parseArrangement = (
	value: unknown,
	plan: WeddingPlanV1,
): SeatingResult => {
	const raw = requireRecord(value, "Arrangement");
	if (
		raw.strategy !== "random" &&
		raw.strategy !== "together" &&
		raw.strategy !== "meet-new"
	) {
		throw new PlanValidationError("Arrangement strategy is not supported.");
	}
	if (!Number.isInteger(raw.seed))
		throw new PlanValidationError("Arrangement seed must be an integer.");
	const assignmentsRaw = requireRecord(
		raw.assignments,
		"Arrangement assignments",
	);
	const tableIds = new Set(plan.tables.map((table) => table.id));
	const guestIds = new Set(plan.guests.map((guest) => guest.id));
	const assignments: Record<string, string[]> = {};
	const seenGuests = new Set<string>();
	for (const [tableId, rawIds] of Object.entries(assignmentsRaw)) {
		if (!tableIds.has(tableId))
			throw new PlanValidationError(
				"Arrangement refers to a table that does not exist.",
			);
		const ids = requireArray(rawIds, `Assignments for ${tableId}`).map((id) =>
			requireId(id, "Assigned guest ID"),
		);
		const table = plan.tables.find((candidate) => candidate.id === tableId);
		if (table && ids.length > table.capacity)
			throw new PlanValidationError(
				`Arrangement exceeds ${table.name}’s capacity.`,
			);
		for (const id of ids) {
			if (!guestIds.has(id))
				throw new PlanValidationError(
					"Arrangement refers to a guest that does not exist.",
				);
			if (seenGuests.has(id))
				throw new PlanValidationError(
					"Arrangement assigns a guest more than once.",
				);
			seenGuests.add(id);
		}
		assignments[tableId] = ids;
	}
	if (seenGuests.size !== guestIds.size)
		throw new PlanValidationError(
			"Arrangement must assign every guest exactly once.",
		);
	if (plan.keepCouplesTogether) {
		for (const couple of plan.couples) {
			if (
				!Object.values(assignments).some((ids) =>
					couple.partnerIds.every((id) => ids.includes(id)),
				)
			) {
				throw new PlanValidationError(
					"Arrangement separates a couple that must stay together.",
				);
			}
		}
	}
	const metricsRaw = requireRecord(raw.metrics, "Arrangement metrics");
	const values = [
		metricsRaw.knownPairWeight,
		metricsRaw.familiarTablematePercentage,
		metricsRaw.unfamiliarPairPercentage,
	];
	if (
		values.some(
			(metric) => typeof metric !== "number" || !Number.isFinite(metric),
		)
	) {
		throw new PlanValidationError("Arrangement metrics must be valid numbers.");
	}
	return {
		assignments,
		strategy: raw.strategy,
		seed: Number(raw.seed),
		metrics: {
			knownPairWeight: Number(metricsRaw.knownPairWeight),
			familiarTablematePercentage: Number(
				metricsRaw.familiarTablematePercentage,
			),
			unfamiliarPairPercentage: Number(metricsRaw.unfamiliarPairPercentage),
		},
	};
};

export const parsePersistedPlan = (value: unknown): PersistedWeddingPlanV1 => {
	const root = requireRecord(value, "Imported file");
	if (root.schemaVersion !== 1) {
		throw new PlanValidationError(
			`Unsupported plan version: ${String(root.schemaVersion)}. This app supports version 1.`,
		);
	}
	const plan = parsePlan(root.plan);
	const result: PersistedWeddingPlanV1 = { schemaVersion: 1, plan };
	if (root.arrangement !== undefined)
		result.arrangement = parseArrangement(root.arrangement, plan);
	return result;
};

export const parsePersistedPlanJson = (
	json: string,
): PersistedWeddingPlanV1 => {
	let value: unknown;
	try {
		value = JSON.parse(json) as unknown;
	} catch {
		throw new PlanValidationError("That file is not valid JSON.");
	}
	return parsePersistedPlan(value);
};
