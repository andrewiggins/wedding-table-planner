import {
	Button,
	Combobox,
	ComboboxInput,
	ComboboxList,
	ComboboxOption,
} from "kinu";
import type { JSX } from "preact";
import { useMemo, useState } from "preact/hooks";
import type { Guest } from "../../domain/types";
import { normalizeGuestName } from "../../domain/validation";

interface GuestNameInputProps {
	guests: Guest[];
	excludedIds: string[];
	onChoose: (guest: Guest | string) => void;
}

export const GuestNameInput = ({
	guests,
	excludedIds,
	onChoose,
}: GuestNameInputProps): JSX.Element => {
	const [query, setQuery] = useState("");
	const available = useMemo(
		() =>
			guests.filter(
				(guest) =>
					!excludedIds.includes(guest.id) &&
					(!query ||
						normalizeGuestName(guest.name).includes(normalizeGuestName(query))),
			),
		[excludedIds, guests, query],
	);
	const exact = guests.find(
		(guest) => normalizeGuestName(guest.name) === normalizeGuestName(query),
	);
	const choose = (value: Guest | string): void => {
		onChoose(value);
		setQuery("");
	};
	return (
		<Combobox class="guest-combobox">
			<div class="combobox-row">
				<ComboboxInput
					value={query}
					placeholder="Find or create a guest…"
					onInput={(event) => setQuery(event.currentTarget.value)}
					onKeyDown={(event) => {
						if (event.key === "Enter" && query.trim()) {
							event.preventDefault();
							choose(exact ?? query);
						}
					}}
				/>
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={!query.trim()}
					onClick={() => choose(exact ?? query)}
				>
					Add
				</Button>
			</div>
			<ComboboxList
				role="listbox"
				open={Boolean(query && available.length > 0)}
				aria-label="Matching guests"
			>
				{query &&
					available.map((guest) => (
						<ComboboxOption
							type="button"
							key={guest.id}
							onClick={() => choose(guest)}
						>
							{guest.name}
						</ComboboxOption>
					))}
			</ComboboxList>
		</Combobox>
	);
};
