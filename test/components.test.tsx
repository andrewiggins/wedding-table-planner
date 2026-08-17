import { act } from "preact/test-utils";
import { render } from "preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/app";
import { ArrangePanel } from "../src/features/arrange/arrange-panel";
import { GuestNameInput } from "../src/features/guests/guest-name-input";
import { TablesPanel } from "../src/features/tables/tables-panel";

const click = (element: Element): void => {
	act(() => {
		element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
	});
};

const input = (element: HTMLInputElement, value: string): void => {
	act(() => {
		element.value = value;
		element.dispatchEvent(new InputEvent("input", { bubbles: true }));
	});
};

describe("workspace components", () => {
	beforeEach(() => {
		window.localStorage.clear();
		document.body.innerHTML = '<div id="test-root"></div>';
	});

	afterEach(() => vi.unstubAllGlobals());

	it("navigates among all three planning steps", () => {
		const root = document.getElementById("test-root")!;
		act(() => render(<App />, root));
		expect(document.querySelector("h1")?.textContent).toContain(
			"Seat every guest",
		);
		const tabs = [...document.querySelectorAll('[role="tab"]')];
		expect(tabs).toHaveLength(3);
		click(tabs[1]!);
		expect(document.querySelector(".step-intro h2")?.textContent).toBe(
			"Shape the room",
		);
		click(tabs[2]!);
		expect(document.querySelector(".step-intro h2")?.textContent).toBe(
			"Find a thoughtful arrangement",
		);
		const generateButton = [...document.querySelectorAll("button")].find(
			(button) => button.textContent === "Create arrangement",
		) as HTMLButtonElement;
		expect(generateButton.disabled).toBe(true);
	});

	it("adds a guest and autosaves it", () => {
		const root = document.getElementById("test-root")!;
		act(() => render(<App />, root));
		const field = document.getElementById("new-guest") as HTMLInputElement;
		input(field, "Grace Hopper");
		const addButton = [...document.querySelectorAll("button")].find(
			(button) => button.textContent === "Add guest",
		)!;
		click(addButton);
		expect(document.querySelector(".guest-list")?.textContent).toContain(
			"Grace Hopper",
		);
		const removeButton = [
			...document.querySelectorAll(".guest-list button"),
		].find((button) => button.textContent === "Remove");
		expect(removeButton?.getAttribute("aria-label")).toBe(
			"Delete Grace Hopper",
		);
		expect(window.localStorage.getItem("wedding-table-planner:v1")).toContain(
			"Grace Hopper",
		);
	});

	it("makes table removal explicit", () => {
		const root = document.getElementById("test-root")!;
		act(() =>
			render(
				<TablesPanel
					plan={{
						guests: [],
						groups: [],
						couples: [],
						tables: [{ id: "table", name: "Family table", capacity: 8 }],
						keepCouplesTogether: true,
					}}
					onChange={vi.fn()}
				/>,
				root,
			),
		);
		const removeButton = [...document.querySelectorAll("button")].find(
			(button) => button.textContent === "Remove table",
		);
		expect(removeButton?.getAttribute("aria-label")).toBe(
			"Remove Family table",
		);
	});

	it("lets unmatched combobox text create a guest", () => {
		const root = document.getElementById("test-root")!;
		const onChoose = vi.fn();
		act(() =>
			render(
				<GuestNameInput guests={[]} excludedIds={[]} onChoose={onChoose} />,
				root,
			),
		);
		const field = document.querySelector(
			".guest-combobox input",
		) as HTMLInputElement;
		input(field, "New Person");
		const addButton = document.querySelector(".guest-combobox button")!;
		click(addButton);
		expect(onChoose).toHaveBeenCalledWith("New Person");
	});

	it("shows available guests when the members field is clicked", () => {
		const root = document.getElementById("test-root")!;
		const onChoose = vi.fn();
		act(() =>
			render(
				<GuestNameInput
					guests={[
						{ id: "ada", name: "Ada Lovelace" },
						{ id: "grace", name: "Grace Hopper" },
					]}
					excludedIds={["ada"]}
					onChoose={onChoose}
				/>,
				root,
			),
		);
		const field = document.querySelector(
			".guest-combobox input",
		) as HTMLInputElement;
		click(field);
		const list = document.querySelector(
			'.guest-combobox [role="listbox"]',
		) as HTMLDialogElement;
		expect(list.open).toBe(true);
		expect(list.textContent).toContain("Grace Hopper");
		expect(list.textContent).not.toContain("Ada Lovelace");
		const option = [...list.querySelectorAll("button")].find(
			(button) => button.textContent === "Grace Hopper",
		)!;
		click(option);
		expect(onChoose).toHaveBeenCalledWith({
			id: "grace",
			name: "Grace Hopper",
		});
	});

	it("switches strategy and can cancel worker optimization", () => {
		class WorkerStub {
			public onmessage: ((event: MessageEvent) => void) | null = null;
			public onerror: (() => void) | null = null;
			public postMessage = vi.fn();
			public terminate = vi.fn();
		}
		vi.stubGlobal("Worker", WorkerStub);
		const root = document.getElementById("test-root")!;
		act(() =>
			render(
				<ArrangePanel
					state={{
						plan: {
							guests: [
								{ id: "a", name: "Ada" },
								{ id: "b", name: "Grace" },
							],
							groups: [],
							couples: [],
							tables: [{ id: "table", name: "Table 1", capacity: 2 }],
							keepCouplesTogether: true,
						},
					}}
					onKeepCouplesChange={vi.fn()}
					onArrangement={vi.fn()}
				/>,
				root,
			),
		);
		const together = [...document.querySelectorAll(".strategy-card")].find(
			(button) => button.textContent?.includes("Sit with people you know"),
		)!;
		click(together);
		expect(together.getAttribute("aria-pressed")).toBe("true");
		const generateButton = [...document.querySelectorAll("button")].find(
			(button) => button.textContent === "Create arrangement",
		)!;
		click(generateButton);
		const cancelButton = [...document.querySelectorAll("button")].find(
			(button) => button.textContent === "Cancel optimization",
		)!;
		click(cancelButton);
		expect(document.body.textContent).toContain("Optimization cancelled");
	});
});
