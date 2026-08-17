import { Alert, Button, Card, Switch } from "kinu";
import type { JSX } from "preact";
import { useMemo, useState } from "preact/hooks";
import type { AppState, SeatingResult } from "../../domain/types";
import {
	generateRandomSeating,
	newArrangementSeed,
} from "../../domain/seating";
import { getSeatingBlockers } from "../../domain/tables";

interface ArrangePanelProps {
	state: AppState;
	onKeepCouplesChange: (value: boolean) => void;
	onArrangement: (arrangement: SeatingResult) => void;
}

const formatPercent = (value: number): string => `${Math.round(value)}%`;

export const ArrangePanel = ({
	state,
	onKeepCouplesChange,
	onArrangement,
}: ArrangePanelProps): JSX.Element => {
	const [error, setError] = useState<string>();
	const blockers = useMemo(
		() =>
			getSeatingBlockers(
				state.plan.guests,
				state.plan.tables,
				state.plan.couples,
				state.plan.keepCouplesTogether,
			),
		[state.plan],
	);
	const names = useMemo(
		() => new Map(state.plan.guests.map((guest) => [guest.id, guest.name])),
		[state.plan.guests],
	);
	const generate = (): void => {
		try {
			onArrangement(generateRandomSeating(state.plan, newArrangementSeed()));
			setError(undefined);
		} catch (caught) {
			setError(
				caught instanceof Error
					? caught.message
					: "An arrangement could not be generated.",
			);
		}
	};
	return (
		<div class="feature-stack">
			<Card padding="lg" class="arrange-controls feature-card">
				<div class="strategy-card selected">
					<span class="strategy-icon" aria-hidden="true">
						⌁
					</span>
					<div>
						<strong>Shuffle everyone</strong>
						<p>A fair, reproducible shuffle balanced across your tables.</p>
					</div>
					<span class="selected-label">Selected</span>
				</div>
				<label class="switch-row">
					<span>
						<strong>Keep couples together</strong>
						<small>Partners are treated as one two-person unit.</small>
					</span>
					<Switch
						checked={state.plan.keepCouplesTogether}
						onChange={(event) =>
							onKeepCouplesChange(event.currentTarget.checked)
						}
						aria-label="Keep couples together"
					/>
				</label>
				{blockers.length > 0 && (
					<Alert variant="destructive" role="alert">
						<strong>Before you arrange:</strong>
						<ul>
							{blockers.map((blocker) => (
								<li key={blocker}>{blocker}</li>
							))}
						</ul>
					</Alert>
				)}
				{error && (
					<Alert variant="destructive" role="alert">
						{error}
					</Alert>
				)}
				<Button size="lg" disabled={blockers.length > 0} onClick={generate}>
					{state.arrangement ? "Shuffle again" : "Create arrangement"}
				</Button>
			</Card>
			{state.arrangement ? (
				<>
					<div class="metrics-grid">
						<Card class="metric-card">
							<span>Known-pair weight</span>
							<strong>{state.arrangement.metrics.knownPairWeight}</strong>
						</Card>
						<Card class="metric-card">
							<span>Familiar tablemates</span>
							<strong>
								{formatPercent(
									state.arrangement.metrics.familiarTablematePercentage,
								)}
							</strong>
						</Card>
						<Card class="metric-card">
							<span>New connections</span>
							<strong>
								{formatPercent(
									state.arrangement.metrics.unfamiliarPairPercentage,
								)}
							</strong>
						</Card>
					</div>
					<div class="arrangement-heading">
						<div>
							<p class="eyebrow">Seating chart</p>
							<h3>Balanced random arrangement</h3>
						</div>
						<span>Seed {state.arrangement.seed}</span>
					</div>
					<div class="assignment-grid">
						{state.plan.tables.map((table, index) => {
							const guestIds = state.arrangement?.assignments[table.id] ?? [];
							return (
								<Card padding="lg" class="assignment-card" key={table.id}>
									<div class="assignment-top">
										<span class="table-number">{index + 1}</span>
										<span>
											{guestIds.length}/{table.capacity}
										</span>
									</div>
									<h3>{table.name}</h3>
									{guestIds.length === 0 ? (
										<p class="empty-table">No guests assigned</p>
									) : (
										<ol>
											{guestIds.map((id) => (
												<li key={id}>
													<span class="seat-dot" aria-hidden="true" />
													{names.get(id)}
												</li>
											))}
										</ol>
									)}
									<div class="empty-seat-count">
										{table.capacity - guestIds.length} empty seat
										{table.capacity - guestIds.length === 1 ? "" : "s"}
									</div>
								</Card>
							);
						})}
					</div>
				</>
			) : (
				<Card padding="lg" class="empty-state">
					<div class="empty-icon" aria-hidden="true">
						✦
					</div>
					<h3>Ready when your room is</h3>
					<p>
						Once every guest has a seat available, create a balanced arrangement
						here.
					</p>
				</Card>
			)}
		</div>
	);
};
