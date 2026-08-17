import { Alert, Button, Card, Progress, Switch } from "kinu";
import type { JSX } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type {
	AppState,
	SeatingResult,
	SeatingStrategy,
} from "../../domain/types";
import {
	generateRandomSeating,
	newArrangementSeed,
} from "../../domain/seating";
import { getSeatingBlockers } from "../../domain/tables";
import type {
	OptimizeRequest,
	OptimizeResponse,
} from "../../workers/optimizer.worker";

interface ArrangePanelProps {
	state: AppState;
	onKeepCouplesChange: (value: boolean) => void;
	onArrangement: (arrangement: SeatingResult) => void;
}

interface StrategyChoice {
	id: SeatingStrategy;
	icon: string;
	title: string;
	description: string;
}

const STRATEGIES: StrategyChoice[] = [
	{
		id: "random",
		icon: "⌁",
		title: "Shuffle everyone",
		description: "A fair, reproducible shuffle balanced across your tables.",
	},
	{
		id: "together",
		icon: "♡",
		title: "Sit with people you know",
		description: "Maximize the strongest familiar connections at each table.",
	},
	{
		id: "meet-new",
		icon: "✦",
		title: "Meet new people",
		description: "Favor fresh tablemate pairings and minimize existing ties.",
	},
];

const formatPercent = (value: number): string => `${Math.round(value)}%`;

export const ArrangePanel = ({
	state,
	onKeepCouplesChange,
	onArrangement,
}: ArrangePanelProps): JSX.Element => {
	const [strategy, setStrategy] = useState<SeatingStrategy>(
		state.arrangement?.strategy ?? "random",
	);
	const [error, setError] = useState<string>();
	const [notice, setNotice] = useState<string>();
	const [progress, setProgress] = useState(0);
	const [isOptimizing, setIsOptimizing] = useState(false);
	const workerRef = useRef<Worker>();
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

	useEffect(() => () => workerRef.current?.terminate(), []);

	const generate = (): void => {
		setError(undefined);
		setNotice(undefined);
		const seed = newArrangementSeed();
		if (strategy === "random") {
			try {
				onArrangement(generateRandomSeating(state.plan, seed));
			} catch (caught) {
				setError(
					caught instanceof Error
						? caught.message
						: "An arrangement could not be generated.",
				);
			}
			return;
		}
		const worker = new Worker(
			new URL("../../workers/optimizer.worker.ts", import.meta.url),
			{ type: "module" },
		);
		workerRef.current = worker;
		setProgress(0);
		setIsOptimizing(true);
		worker.onmessage = (event: MessageEvent<OptimizeResponse>): void => {
			if (event.data.type === "progress") setProgress(event.data.value);
			if (event.data.type === "complete") {
				onArrangement(event.data.result);
				setIsOptimizing(false);
				worker.terminate();
				workerRef.current = undefined;
			}
			if (event.data.type === "error") {
				setError(event.data.message);
				setIsOptimizing(false);
				worker.terminate();
				workerRef.current = undefined;
			}
		};
		worker.onerror = (): void => {
			setError(
				"The optimizer stopped unexpectedly. Your existing plan is still safe; try again or use Shuffle everyone.",
			);
			setIsOptimizing(false);
			worker.terminate();
			workerRef.current = undefined;
		};
		worker.postMessage({
			plan: state.plan,
			strategy,
			seed,
		} satisfies OptimizeRequest);
	};

	const cancel = (): void => {
		workerRef.current?.terminate();
		workerRef.current = undefined;
		setIsOptimizing(false);
		setNotice(
			"Optimization cancelled. Your previous arrangement, if any, was kept.",
		);
	};

	const resultTitle =
		state.arrangement?.strategy === "together"
			? "Familiar faces arrangement"
			: state.arrangement?.strategy === "meet-new"
				? "Fresh connections arrangement"
				: "Balanced random arrangement";

	return (
		<div class="feature-stack">
			<Card padding="lg" class="arrange-controls feature-card">
				<fieldset class="strategy-options" disabled={isOptimizing}>
					<legend class="sr-only">Seating strategy</legend>
					{STRATEGIES.map((choice) => (
						<button
							type="button"
							class={`strategy-card${strategy === choice.id ? " selected" : ""}`}
							aria-pressed={strategy === choice.id}
							key={choice.id}
							onClick={() => setStrategy(choice.id)}
						>
							<span class="strategy-icon" aria-hidden="true">
								{choice.icon}
							</span>
							<span>
								<strong>{choice.title}</strong>
								<span class="strategy-description">{choice.description}</span>
							</span>
							{strategy === choice.id && (
								<span class="selected-label">Selected</span>
							)}
						</button>
					))}
				</fieldset>
				<label class="switch-row">
					<span>
						<strong>Keep couples together</strong>
						<small>Partners are treated as one two-person unit.</small>
					</span>
					<Switch
						checked={state.plan.keepCouplesTogether}
						disabled={isOptimizing}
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
				{notice && <Alert role="status">{notice}</Alert>}
				{isOptimizing ? (
					<div class="optimization-progress" aria-live="polite">
						<div>
							<strong>Finding the best arrangement…</strong>
							<span>{progress}%</span>
						</div>
						<Progress value={progress} max={100} />
						<Button variant="outline" onClick={cancel}>
							Cancel optimization
						</Button>
					</div>
				) : (
					<Button size="lg" disabled={blockers.length > 0} onClick={generate}>
						{state.arrangement
							? "Create a new arrangement"
							: "Create arrangement"}
					</Button>
				)}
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
							<span>Unfamiliar pairs</span>
							<strong>
								{formatPercent(
									state.arrangement.metrics.unfamiliarPairPercentage,
								)}
							</strong>
						</Card>
					</div>
					<div class="arrangement-heading">
						<div>
							<p class="eyebrow">
								Seating chart ·{" "}
								{
									STRATEGIES.find(
										(choice) => choice.id === state.arrangement?.strategy,
									)?.title
								}
							</p>
							<h3>{resultTitle}</h3>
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
