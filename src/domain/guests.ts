import type {
	AppState,
	Couple,
	Guest,
	GuestGroup,
	GuestId,
	WeddingPlanV1,
} from "./types";
import { normalizeGuestName, PlanValidationError } from "./validation";

export const createStableId = (): string => crypto.randomUUID();

export const cleanGuestName = (name: string): string =>
	name.trim().replace(/\s+/g, " ");

export const assertUniqueGuestName = (
	guests: Guest[],
	name: string,
	excludingId?: GuestId,
): void => {
	const cleaned = cleanGuestName(name);
	if (!cleaned) throw new PlanValidationError("Enter a guest name.");
	const normalized = normalizeGuestName(cleaned);
	if (
		guests.some(
			(guest) =>
				guest.id !== excludingId &&
				normalizeGuestName(guest.name) === normalized,
		)
	) {
		throw new PlanValidationError(`“${cleaned}” is already on the guest list.`);
	}
};

export const createGuest = (
	guests: Guest[],
	name: string,
	id: string = createStableId(),
): Guest => {
	assertUniqueGuestName(guests, name);
	return { id, name: cleanGuestName(name) };
};

export const renameGuest = (
	guests: Guest[],
	id: GuestId,
	name: string,
): Guest[] => {
	assertUniqueGuestName(guests, name, id);
	return guests.map((guest) =>
		guest.id === id ? { ...guest, name: cleanGuestName(name) } : guest,
	);
};

export const createGroup = (
	groups: GuestGroup[],
	name: string,
	weight: number,
	memberIds: GuestId[],
	id: string = createStableId(),
): GuestGroup => {
	const cleaned = name.trim();
	if (!cleaned) throw new PlanValidationError("Give this group a label.");
	if (!Number.isInteger(weight) || weight < 1 || weight > 5) {
		throw new PlanValidationError("Closeness must be from 1 to 5.");
	}
	if (memberIds.length < 2 || new Set(memberIds).size !== memberIds.length) {
		throw new PlanValidationError("Choose at least two distinct members.");
	}
	if (
		groups.some(
			(group) => group.name.toLocaleLowerCase() === cleaned.toLocaleLowerCase(),
		)
	) {
		throw new PlanValidationError(`A group named “${cleaned}” already exists.`);
	}
	return { id, name: cleaned, weight, memberIds };
};

export const createCouple = (
	couples: Couple[],
	partnerIds: [GuestId, GuestId],
	id: string = createStableId(),
): Couple => {
	if (partnerIds[0] === partnerIds[1])
		throw new PlanValidationError("Choose two different partners.");
	const unavailable = new Set(couples.flatMap((couple) => couple.partnerIds));
	if (partnerIds.some((partnerId) => unavailable.has(partnerId))) {
		throw new PlanValidationError("Each guest can belong to only one couple.");
	}
	return { id, partnerIds };
};

export const deleteGuestCascade = (
	state: AppState,
	guestId: GuestId,
): AppState => {
	const groups = state.plan.groups
		.map((group) => ({
			...group,
			memberIds: group.memberIds.filter((id) => id !== guestId),
		}))
		.filter((group) => group.memberIds.length >= 2);
	const plan: WeddingPlanV1 = {
		...state.plan,
		guests: state.plan.guests.filter((guest) => guest.id !== guestId),
		groups,
		couples: state.plan.couples.filter(
			(couple) => !couple.partnerIds.includes(guestId),
		),
	};
	return { plan };
};
