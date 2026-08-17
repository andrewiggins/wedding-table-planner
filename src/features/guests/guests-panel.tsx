import { Alert, Button, Card, Dialog, Input, Label, Select } from "kinu";
import type { JSX } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import type { AppState, Guest, GuestGroup } from "../../domain/types";
import {
	createCouple,
	createGroup,
	createGuest,
	deleteGuestCascade,
	renameGuest,
} from "../../domain/guests";
import type { AppAction } from "../../state/reducer";
import { GuestNameInput } from "./guest-name-input";
import { RelationshipGraphView } from "./relationship-graph";

interface GuestsPanelProps {
	state: AppState;
	dispatch: (action: AppAction) => void;
}

interface EditableGuestProps {
	guest: Guest;
	guests: Guest[];
	onRename: (guests: Guest[]) => void;
	onDelete: () => void;
}

const EditableGuest = ({
	guest,
	guests,
	onRename,
	onDelete,
}: EditableGuestProps): JSX.Element => {
	const [name, setName] = useState(guest.name);
	const [error, setError] = useState<string>();
	useEffect(() => setName(guest.name), [guest.name]);
	const save = (): void => {
		try {
			onRename(renameGuest(guests, guest.id, name));
			setError(undefined);
		} catch (caught) {
			setName(guest.name);
			setError(
				caught instanceof Error
					? caught.message
					: "That name could not be saved.",
			);
		}
	};
	return (
		<li class="guest-row">
			<div class="guest-avatar" aria-hidden="true">
				{guest.name
					.split(/\s+/)
					.map((part) => part[0])
					.join("")
					.slice(0, 2)
					.toUpperCase()}
			</div>
			<div class="guest-row-main">
				<label class="sr-only" for={`guest-name-${guest.id}`}>
					Guest name
				</label>
				<Input
					id={`guest-name-${guest.id}`}
					value={name}
					invalid={Boolean(error)}
					onInput={(event) => setName(event.currentTarget.value)}
					onBlur={save}
					onKeyDown={(event) => {
						if (event.key === "Enter") event.currentTarget.blur();
					}}
				/>
				{error && (
					<span class="field-error" role="alert">
						{error}
					</span>
				)}
			</div>
			<Dialog>
				<Dialog.Trigger>
					<Button
						class="remove-button"
						variant="ghost"
						size="sm"
						aria-label={`Delete ${guest.name}`}
					>
						Remove
					</Button>
				</Dialog.Trigger>
				<Dialog.Content
					class="import-dialog"
					aria-labelledby={`delete-${guest.id}`}
				>
					<p class="eyebrow">Remove guest</p>
					<h2 id={`delete-${guest.id}`}>Delete {guest.name}?</h2>
					<p>
						This also removes them from groups, couples, and any generated
						arrangement. Groups with fewer than two people will be removed.
					</p>
					<div class="dialog-actions">
						<Dialog.Close>
							<Button variant="ghost">Cancel</Button>
						</Dialog.Close>
						<Dialog.Close>
							<Button variant="destructive" onClick={onDelete}>
								Delete guest
							</Button>
						</Dialog.Close>
					</div>
				</Dialog.Content>
			</Dialog>
		</li>
	);
};

interface GroupEditorProps {
	guests: Guest[];
	groups: GuestGroup[];
	initial?: GuestGroup;
	onGuestsChange: (guests: Guest[]) => void;
	onSave: (group: GuestGroup) => void;
	onCancel?: () => void;
}

const GroupEditor = ({
	guests,
	groups,
	initial,
	onGuestsChange,
	onSave,
	onCancel,
}: GroupEditorProps): JSX.Element => {
	const [name, setName] = useState(initial?.name ?? "");
	const [weight, setWeight] = useState(initial?.weight ?? 3);
	const [memberIds, setMemberIds] = useState<string[]>(
		initial?.memberIds ?? [],
	);
	const [error, setError] = useState<string>();
	const addMember = (guestOrName: Guest | string): void => {
		try {
			if (typeof guestOrName === "string" && guests.length >= 300)
				throw new Error("A plan can contain up to 300 guests.");
			const guest =
				typeof guestOrName === "string"
					? createGuest(guests, guestOrName)
					: guestOrName;
			if (typeof guestOrName === "string") onGuestsChange([...guests, guest]);
			setMemberIds((current) => [...current, guest.id]);
			setError(undefined);
		} catch (caught) {
			setError(
				caught instanceof Error
					? caught.message
					: "That guest could not be added.",
			);
		}
	};
	const save = (): void => {
		try {
			const others = initial
				? groups.filter((group) => group.id !== initial.id)
				: groups;
			onSave(createGroup(others, name, weight, memberIds, initial?.id));
			setError(undefined);
			if (!initial) {
				setName("");
				setWeight(3);
				setMemberIds([]);
			}
		} catch (caught) {
			setError(
				caught instanceof Error
					? caught.message
					: "That group could not be saved.",
			);
		}
	};
	return (
		<div class="group-editor">
			<div class="two-field-grid">
				<div class="field">
					<Label for={`group-name-${initial?.id ?? "new"}`}>Group label</Label>
					<Input
						id={`group-name-${initial?.id ?? "new"}`}
						value={name}
						placeholder="College friends"
						onInput={(event) => setName(event.currentTarget.value)}
					/>
				</div>
				<div class="field">
					<Label for={`group-weight-${initial?.id ?? "new"}`}>Closeness</Label>
					<Select
						id={`group-weight-${initial?.id ?? "new"}`}
						value={String(weight)}
						onChange={(event) => setWeight(Number(event.currentTarget.value))}
					>
						{[1, 2, 3, 4, 5].map((value) => (
							<option value={value} key={value}>
								{value} —{" "}
								{value === 1
									? "Acquainted"
									: value === 5
										? "Very close"
										: "Connected"}
							</option>
						))}
					</Select>
				</div>
			</div>
			<div class="field">
				<Label>Members</Label>
				<div class="member-chips">
					{memberIds.map((id) => {
						const guest = guests.find((item) => item.id === id);
						return guest ? (
							<button
								type="button"
								class="member-chip"
								key={id}
								onClick={() =>
									setMemberIds((current) =>
										current.filter((memberId) => memberId !== id),
									)
								}
							>
								{guest.name}
								<span aria-hidden="true">×</span>
								<span class="sr-only">Remove {guest.name}</span>
							</button>
						) : null;
					})}
				</div>
				<GuestNameInput
					guests={guests}
					excludedIds={memberIds}
					onChoose={addMember}
				/>
				<small>Type a new name and press Enter to create that guest.</small>
			</div>
			{error && (
				<Alert variant="destructive" role="alert">
					{error}
				</Alert>
			)}
			<div class="editor-actions">
				{onCancel && (
					<Button type="button" variant="ghost" onClick={onCancel}>
						Cancel
					</Button>
				)}
				<Button type="button" onClick={save}>
					{initial ? "Save group" : "Add group"}
				</Button>
			</div>
		</div>
	);
};

export const GuestsPanel = ({
	state,
	dispatch,
}: GuestsPanelProps): JSX.Element => {
	const { guests, groups, couples } = state.plan;
	const [newGuestName, setNewGuestName] = useState("");
	const [guestError, setGuestError] = useState<string>();
	const [editingGroupId, setEditingGroupId] = useState<string>();
	const [firstPartnerId, setFirstPartnerId] = useState("");
	const [secondPartnerId, setSecondPartnerId] = useState("");
	const [coupleError, setCoupleError] = useState<string>();
	const coupledIds = useMemo(
		() => new Set(couples.flatMap((couple) => couple.partnerIds)),
		[couples],
	);
	const guestName = (id: string): string =>
		guests.find((guest) => guest.id === id)?.name ?? "Unknown guest";

	const addGuest = (): void => {
		try {
			dispatch({
				type: "set-guests",
				guests: [...guests, createGuest(guests, newGuestName)],
			});
			setNewGuestName("");
			setGuestError(undefined);
		} catch (caught) {
			setGuestError(
				caught instanceof Error
					? caught.message
					: "That guest could not be added.",
			);
		}
	};
	const saveGroup = (group: GuestGroup): void => {
		const next = groups.some((item) => item.id === group.id)
			? groups.map((item) => (item.id === group.id ? group : item))
			: [...groups, group];
		dispatch({ type: "set-groups", groups: next });
		setEditingGroupId(undefined);
	};
	const addCouple = (): void => {
		try {
			if (!firstPartnerId || !secondPartnerId)
				throw new Error("Choose both partners.");
			dispatch({
				type: "set-couples",
				couples: [
					...couples,
					createCouple(couples, [firstPartnerId, secondPartnerId]),
				],
			});
			setFirstPartnerId("");
			setSecondPartnerId("");
			setCoupleError(undefined);
		} catch (caught) {
			setCoupleError(
				caught instanceof Error
					? caught.message
					: "That couple could not be added.",
			);
		}
	};

	return (
		<div class="feature-stack">
			<div class="feature-grid">
				<Card padding="lg" class="feature-card">
					<div class="section-heading">
						<div>
							<p class="eyebrow">Guest roster</p>
							<h3>
								{guests.length} {guests.length === 1 ? "guest" : "guests"}
							</h3>
						</div>
						<span class="count-badge">{guests.length}/300</span>
					</div>
					<div class="add-row">
						<label class="sr-only" for="new-guest">
							New guest name
						</label>
						<Input
							id="new-guest"
							value={newGuestName}
							placeholder="Guest name"
							invalid={Boolean(guestError)}
							onInput={(event) => setNewGuestName(event.currentTarget.value)}
							onKeyDown={(event) => {
								if (event.key === "Enter") addGuest();
							}}
						/>
						<Button onClick={addGuest} disabled={guests.length >= 300}>
							Add guest
						</Button>
					</div>
					{guestError && (
						<p class="field-error" role="alert">
							{guestError}
						</p>
					)}
					{guests.length === 0 ? (
						<div class="compact-empty">
							<p>Add your first guest to begin.</p>
						</div>
					) : (
						<ul class="guest-list">
							{guests.map((guest) => (
								<EditableGuest
									key={guest.id}
									guest={guest}
									guests={guests}
									onRename={(nextGuests) =>
										dispatch({ type: "set-guests", guests: nextGuests })
									}
									onDelete={() =>
										dispatch({
											type: "replace",
											state: deleteGuestCascade(state, guest.id),
										})
									}
								/>
							))}
						</ul>
					)}
				</Card>

				<div class="side-stack">
					<Card padding="lg" class="feature-card">
						<div class="section-heading">
							<div>
								<p class="eyebrow">Groups</p>
								<h3>People who know each other</h3>
							</div>
							<span class="count-badge">{groups.length}</span>
						</div>
						<p class="helper-copy">
							Groups create a connection between every pair of members. The
							strongest shared group wins.
						</p>
						<div class="saved-groups">
							{groups.map((group) =>
								editingGroupId === group.id ? (
									<GroupEditor
										key={group.id}
										initial={group}
										guests={guests}
										groups={groups}
										onGuestsChange={(next) =>
											dispatch({ type: "set-guests", guests: next })
										}
										onSave={saveGroup}
										onCancel={() => setEditingGroupId(undefined)}
									/>
								) : (
									<div class="saved-item" key={group.id}>
										<div>
											<strong>{group.name}</strong>
											<span>
												{group.memberIds.length} members · closeness{" "}
												{group.weight}/5
											</span>
										</div>
										<div>
											<Button
												size="sm"
												variant="ghost"
												onClick={() => setEditingGroupId(group.id)}
											>
												Edit
											</Button>
											<Button
												class="remove-button"
												size="sm"
												variant="ghost"
												aria-label={`Delete ${group.name}`}
												onClick={() =>
													dispatch({
														type: "set-groups",
														groups: groups.filter(
															(item) => item.id !== group.id,
														),
													})
												}
											>
												Remove
											</Button>
										</div>
									</div>
								),
							)}
						</div>
						{editingGroupId === undefined && (
							<GroupEditor
								guests={guests}
								groups={groups}
								onGuestsChange={(next) =>
									dispatch({ type: "set-guests", guests: next })
								}
								onSave={saveGroup}
							/>
						)}
					</Card>

					<Card padding="lg" class="feature-card">
						<div class="section-heading">
							<div>
								<p class="eyebrow">Couples</p>
								<h3>Keep partners connected</h3>
							</div>
							<span class="count-badge">{couples.length}</span>
						</div>
						<div class="couple-form">
							<div class="two-field-grid">
								<div class="field">
									<Label for="partner-one">First partner</Label>
									<Select
										id="partner-one"
										value={firstPartnerId}
										onChange={(event) =>
											setFirstPartnerId(event.currentTarget.value)
										}
									>
										<option value="">Choose a guest</option>
										{guests
											.filter((guest) => !coupledIds.has(guest.id))
											.map((guest) => (
												<option key={guest.id} value={guest.id}>
													{guest.name}
												</option>
											))}
									</Select>
								</div>
								<div class="field">
									<Label for="partner-two">Second partner</Label>
									<Select
										id="partner-two"
										value={secondPartnerId}
										onChange={(event) =>
											setSecondPartnerId(event.currentTarget.value)
										}
									>
										<option value="">Choose a guest</option>
										{guests
											.filter(
												(guest) =>
													!coupledIds.has(guest.id) &&
													guest.id !== firstPartnerId,
											)
											.map((guest) => (
												<option key={guest.id} value={guest.id}>
													{guest.name}
												</option>
											))}
									</Select>
								</div>
							</div>
							{coupleError && (
								<p class="field-error" role="alert">
									{coupleError}
								</p>
							)}
							<Button onClick={addCouple} disabled={guests.length < 2}>
								Add couple
							</Button>
						</div>
						<div class="saved-groups">
							{couples.map((couple) => (
								<div class="saved-item" key={couple.id}>
									<div>
										<strong>
											{guestName(couple.partnerIds[0])} +{" "}
											{guestName(couple.partnerIds[1])}
										</strong>
										<span>Couple</span>
									</div>
									<Button
										class="remove-button"
										size="sm"
										variant="ghost"
										aria-label={`Delete couple ${guestName(couple.partnerIds[0])} and ${guestName(couple.partnerIds[1])}`}
										onClick={() =>
											dispatch({
												type: "set-couples",
												couples: couples.filter(
													(item) => item.id !== couple.id,
												),
											})
										}
									>
										Remove
									</Button>
								</div>
							))}
						</div>
					</Card>
				</div>
			</div>
			<RelationshipGraphView
				guests={guests}
				groups={groups}
				couples={couples}
			/>
		</div>
	);
};
