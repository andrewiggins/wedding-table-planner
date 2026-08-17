import { Alert, Button, Dialog, Tab, TabList, TabPanel } from "kinu";
import type { JSX } from "preact";
import { useEffect, useMemo, useReducer, useState } from "preact/hooks";
import type { AppState } from "./domain/types";
import { ArrangePanel } from "./features/arrange/arrange-panel";
import { GuestsPanel } from "./features/guests/guests-panel";
import { TablesPanel } from "./features/tables/tables-panel";
import {
	deserializeState,
	loadState,
	saveState,
	serializeState,
} from "./state/persistence";
import { appReducer } from "./state/reducer";

type WorkspaceStep = "guests" | "tables" | "arrange";

const STEP_COPY: Record<
	WorkspaceStep,
	{ eyebrow: string; title: string; description: string }
> = {
	guests: {
		eyebrow: "Step 1",
		title: "Bring your guest list together",
		description:
			"Add everyone, then capture the groups and couples that make your celebration feel like yours.",
	},
	tables: {
		eyebrow: "Step 2",
		title: "Shape the room",
		description:
			"Set up your tables and capacities. Mixed table sizes are welcome.",
	},
	arrange: {
		eyebrow: "Step 3",
		title: "Find a thoughtful arrangement",
		description:
			"Choose a social goal, keep couples together if you like, and let the planner do the balancing.",
	},
};

const downloadPlan = (state: AppState): void => {
	const blob = new Blob([serializeState(state)], { type: "application/json" });
	const link = document.createElement("a");
	link.href = URL.createObjectURL(blob);
	link.download = "wedding-table-plan.json";
	link.click();
	URL.revokeObjectURL(link.href);
};

export const App = (): JSX.Element => {
	const loaded = useMemo(() => loadState(window.localStorage), []);
	const [state, dispatch] = useReducer(appReducer, loaded.state);
	const [step, setStep] = useState<WorkspaceStep>("guests");
	const [notice, setNotice] = useState<string | undefined>(loaded.error);
	const [importError, setImportError] = useState<string | undefined>();
	const [pendingImport, setPendingImport] = useState<AppState | undefined>();

	useEffect(() => {
		try {
			saveState(window.localStorage, state);
		} catch {
			setNotice(
				"We could not save this change in your browser. Export a copy to keep it safe.",
			);
		}
	}, [state]);

	const readImport = async (
		event: JSX.TargetedEvent<HTMLInputElement, Event>,
	): Promise<void> => {
		const file = event.currentTarget.files?.[0];
		if (!file) return;
		setImportError(undefined);
		try {
			setPendingImport(deserializeState(await file.text()));
		} catch (error) {
			setPendingImport(undefined);
			setImportError(
				error instanceof Error
					? error.message
					: "That plan could not be imported.",
			);
		}
	};

	const confirmImport = (): void => {
		if (!pendingImport) return;
		dispatch({ type: "replace", state: pendingImport });
		setPendingImport(undefined);
		setImportError(undefined);
		setNotice("Plan imported successfully.");
	};

	const activeCopy = STEP_COPY[step];
	return (
		<div class="app-shell">
			<header class="site-header">
				<a class="brand" href="#top" aria-label="Wedding Table Planner home">
					<span class="brand-mark" aria-hidden="true">
						W
					</span>
					<span>Wedding Table Planner</span>
				</a>
				<div class="header-actions">
					<Button
						class="export-button"
						variant="ghost"
						onClick={() => downloadPlan(state)}
					>
						Export
					</Button>
					<Dialog>
						<Dialog.Trigger>
							<Button variant="outline">Import</Button>
						</Dialog.Trigger>
						<Dialog.Content
							aria-labelledby="import-title"
							class="import-dialog"
						>
							<div class="dialog-heading">
								<p class="eyebrow">Restore a plan</p>
								<h2 id="import-title">Import JSON</h2>
								<p>
									Choose a version 1 Wedding Table Planner file. Nothing changes
									until you confirm.
								</p>
							</div>
							<label class="file-picker">
								<span>Plan file</span>
								<input
									type="file"
									accept="application/json,.json"
									onChange={readImport}
								/>
							</label>
							{importError && (
								<Alert variant="destructive" role="alert">
									{importError}
								</Alert>
							)}
							{pendingImport && (
								<Alert role="status">
									<strong>Ready to import.</strong> This will replace the
									current plan with {pendingImport.plan.guests.length} guests
									and {pendingImport.plan.tables.length} tables.
								</Alert>
							)}
							<div class="dialog-actions">
								<Dialog.Close>
									<Button variant="ghost">Cancel</Button>
								</Dialog.Close>
								<Dialog.Close>
									<Button disabled={!pendingImport} onClick={confirmImport}>
										Replace current plan
									</Button>
								</Dialog.Close>
							</div>
						</Dialog.Content>
					</Dialog>
				</div>
			</header>

			<main id="top">
				<section class="hero" aria-labelledby="page-title">
					<div>
						<p class="eyebrow">A calmer way to plan the room</p>
						<h1 id="page-title">Seat every guest with intention.</h1>
						<p class="hero-copy">
							Create an arrangement that balances familiar faces, fresh
							conversations, and the practical limits of your tables.
						</p>
					</div>
					<div class="save-status" aria-live="polite">
						<span aria-hidden="true">✓</span> Saved in this browser
					</div>
				</section>

				{notice && (
					<Alert role="status" class="notice">
						<span>{notice}</span>
						<Button
							size="sm"
							variant="ghost"
							onClick={() => setNotice(undefined)}
							aria-label="Dismiss message"
						>
							Dismiss
						</Button>
					</Alert>
				)}

				<section class="workspace" aria-label="Wedding planning workspace">
					<TabList role="tablist" aria-label="Planning steps">
						{(["guests", "tables", "arrange"] as const).map((item, index) => (
							<Tab
								key={item}
								role="tab"
								aria-selected={step === item}
								onClick={() => setStep(item)}
							>
								<span class="tab-number">{index + 1}</span>
								{item === "guests"
									? "Guests"
									: item === "tables"
										? "Tables"
										: "Arrange"}
							</Tab>
						))}
					</TabList>

					<div class="step-intro">
						<p class="eyebrow">{activeCopy.eyebrow}</p>
						<h2>{activeCopy.title}</h2>
						<p>{activeCopy.description}</p>
					</div>

					<TabPanel role="tabpanel" hidden={step !== "guests"}>
						<GuestsPanel state={state} dispatch={dispatch} />
					</TabPanel>
					<TabPanel role="tabpanel" hidden={step !== "tables"}>
						<TablesPanel
							plan={state.plan}
							onChange={(tables) => dispatch({ type: "set-tables", tables })}
						/>
					</TabPanel>
					<TabPanel role="tabpanel" hidden={step !== "arrange"}>
						<ArrangePanel
							state={state}
							onKeepCouplesChange={(value) =>
								dispatch({ type: "set-keep-couples", value })
							}
							onArrangement={(arrangement) =>
								dispatch({ type: "set-arrangement", arrangement })
							}
						/>
					</TabPanel>
				</section>
			</main>
			<footer>
				<span>Private by design</span>
				<span>Your plan never leaves this device.</span>
			</footer>
		</div>
	);
};
