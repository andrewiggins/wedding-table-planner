import { Alert, Button, Card, Input, Label } from "kinu";
import type { JSX } from "preact";
import { useMemo, useState } from "preact/hooks";
import type { WeddingPlanV1, WeddingTable } from "../../domain/types";
import { createTables, getSeatSummary } from "../../domain/tables";

interface TablesPanelProps {
	plan: WeddingPlanV1;
	onChange: (tables: WeddingTable[]) => void;
}

export const TablesPanel = ({
	plan,
	onChange,
}: TablesPanelProps): JSX.Element => {
	const [count, setCount] = useState(8);
	const [capacity, setCapacity] = useState(10);
	const [error, setError] = useState<string>();
	const summary = useMemo(
		() => getSeatSummary(plan.guests, plan.tables),
		[plan.guests, plan.tables],
	);
	const addTables = (): void => {
		try {
			onChange([...plan.tables, ...createTables(plan.tables, count, capacity)]);
			setError(undefined);
		} catch (caught) {
			setError(
				caught instanceof Error
					? caught.message
					: "Those tables could not be added.",
			);
		}
	};
	const updateTable = (id: string, patch: Partial<WeddingTable>): void =>
		onChange(
			plan.tables.map((table) =>
				table.id === id ? { ...table, ...patch } : table,
			),
		);
	return (
		<div class="feature-stack">
			<div class="summary-grid" aria-label="Seat summary">
				<Card class="summary-card">
					<span>Guests</span>
					<strong>{summary.totalGuests}</strong>
				</Card>
				<Card class="summary-card">
					<span>Total seats</span>
					<strong>{summary.totalSeats}</strong>
				</Card>
				<Card
					class={`summary-card${summary.remainingSeats < 0 ? " summary-danger" : ""}`}
				>
					<span>
						{summary.remainingSeats < 0 ? "Seats needed" : "Seats remaining"}
					</span>
					<strong>{Math.abs(summary.remainingSeats)}</strong>
				</Card>
			</div>
			<Card padding="lg" class="feature-card bulk-card">
				<div class="section-heading">
					<div>
						<p class="eyebrow">Quick setup</p>
						<h3>Add tables in a batch</h3>
					</div>
				</div>
				<div class="bulk-fields">
					<div class="field">
						<Label for="table-count">Number of tables</Label>
						<Input
							id="table-count"
							type="number"
							min={1}
							max={100}
							value={count}
							onInput={(event) => setCount(Number(event.currentTarget.value))}
						/>
					</div>
					<div class="field">
						<Label for="table-capacity">Seats per table</Label>
						<Input
							id="table-capacity"
							type="number"
							min={1}
							max={100}
							value={capacity}
							onInput={(event) =>
								setCapacity(Number(event.currentTarget.value))
							}
						/>
					</div>
					<Button onClick={addTables}>
						Add {count} table{count === 1 ? "" : "s"}
					</Button>
				</div>
				{error && (
					<Alert variant="destructive" role="alert">
						{error}
					</Alert>
				)}
			</Card>
			{plan.tables.length === 0 ? (
				<Card padding="lg" class="empty-state">
					<div class="empty-icon" aria-hidden="true">
						⌑
					</div>
					<h3>No tables yet</h3>
					<p>
						Use quick setup to add a matching set, then customize any table
						below.
					</p>
				</Card>
			) : (
				<div class="table-editor-grid">
					{plan.tables.map((table, index) => (
						<Card padding="lg" class="table-editor" key={table.id}>
							<div class="table-number">{index + 1}</div>
							<div class="field">
								<Label for={`table-name-${table.id}`}>Table name</Label>
								<Input
									id={`table-name-${table.id}`}
									value={table.name}
									onInput={(event) =>
										updateTable(table.id, { name: event.currentTarget.value })
									}
									onBlur={(event) => {
										if (!event.currentTarget.value.trim())
											updateTable(table.id, { name: `Table ${index + 1}` });
									}}
								/>
							</div>
							<div class="field">
								<Label for={`table-capacity-${table.id}`}>Capacity</Label>
								<Input
									id={`table-capacity-${table.id}`}
									type="number"
									min={1}
									max={100}
									value={table.capacity}
									onInput={(event) =>
										updateTable(table.id, {
											capacity: Math.min(
												100,
												Math.max(1, Number(event.currentTarget.value) || 1),
											),
										})
									}
								/>
							</div>
							<Button
								class="remove-button"
								variant="outline"
								size="sm"
								aria-label={`Remove ${table.name}`}
								onClick={() =>
									onChange(plan.tables.filter((item) => item.id !== table.id))
								}
							>
								Remove table
							</Button>
						</Card>
					))}
				</div>
			)}
		</div>
	);
};
