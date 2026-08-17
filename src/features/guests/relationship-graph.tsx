import { Card } from "kinu";
import type { JSX } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Couple, Guest, GuestGroup } from "../../domain/types";
import {
	createGraphSimulation,
	deriveRelationshipGraph,
} from "../../domain/graph";
import type { GraphLink, GraphNode } from "../../domain/graph";

interface RelationshipGraphProps {
	guests: Guest[];
	groups: GuestGroup[];
	couples: Couple[];
}

const endpoint = (value: string | number | GraphNode): GraphNode | undefined =>
	typeof value === "object" ? value : undefined;

export const RelationshipGraphView = ({
	guests,
	groups,
	couples,
}: RelationshipGraphProps): JSX.Element => {
	const graph = useMemo(
		() => deriveRelationshipGraph(guests, groups, couples),
		[couples, groups, guests],
	);
	const [layout, setLayout] = useState<{
		nodes: GraphNode[];
		links: GraphLink[];
	}>({ nodes: [], links: [] });
	const [focusedId, setFocusedId] = useState<string | undefined>();
	const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
	const panStart = useRef<{
		x: number;
		y: number;
		originX: number;
		originY: number;
	}>();
	const simulationRef =
		useRef<ReturnType<typeof createGraphSimulation>["simulation"]>();

	useEffect(() => {
		const next = createGraphSimulation(graph, 760, 430);
		simulationRef.current = next.simulation;
		if (
			typeof window.matchMedia === "function" &&
			window.matchMedia("(prefers-reduced-motion: reduce)").matches
		) {
			next.simulation.stop();
			for (let tick = 0; tick < 120; tick += 1) next.simulation.tick();
			setLayout({ nodes: [...next.nodes], links: [...next.links] });
		} else {
			next.simulation.on("tick", () =>
				setLayout({ nodes: [...next.nodes], links: [...next.links] }),
			);
		}
		return () => next.simulation.stop();
	}, [graph]);

	const nameById = useMemo(
		() => new Map(guests.map((guest) => [guest.id, guest.name])),
		[guests],
	);
	const focused = guests.find((guest) => guest.id === focusedId);
	const focusedLinks = focusedId
		? graph.edges.filter(
				(edge) => edge.sourceId === focusedId || edge.targetId === focusedId,
			)
		: [];

	if (guests.length === 0) return <></>;
	return (
		<Card padding="none" class="relationship-card">
			<div class="section-heading graph-heading">
				<div>
					<p class="eyebrow">Social map</p>
					<h3>How everyone connects</h3>
				</div>
				<div class="graph-legend" aria-label="Graph legend">
					<span>
						<i class="legend-line" /> Group
					</span>
					<span>
						<i class="legend-line couple" /> Couple
					</span>
				</div>
			</div>
			<div class="graph-canvas">
				<svg
					viewBox="0 0 760 430"
					role="img"
					aria-label="Interactive guest relationship graph. Use the accessible relationship list below for the same information."
					onWheel={(event) => {
						event.preventDefault();
						setView((current) => ({
							...current,
							scale: Math.min(
								2.5,
								Math.max(0.55, current.scale * (event.deltaY > 0 ? 0.9 : 1.1)),
							),
						}));
					}}
					onPointerDown={(event) => {
						if (event.target === event.currentTarget)
							panStart.current = {
								x: event.clientX,
								y: event.clientY,
								originX: view.x,
								originY: view.y,
							};
					}}
					onPointerMove={(event) => {
						if (panStart.current)
							setView((current) => ({
								...current,
								x:
									panStart.current!.originX +
									event.clientX -
									panStart.current!.x,
								y:
									panStart.current!.originY +
									event.clientY -
									panStart.current!.y,
							}));
					}}
					onPointerUp={() => {
						panStart.current = undefined;
					}}
					onPointerLeave={() => {
						panStart.current = undefined;
					}}
				>
					<g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
						{layout.links.map((link, index) => {
							const source = endpoint(link.source);
							const target = endpoint(link.target);
							if (!source || !target) return null;
							return (
								<line
									key={`${source.id}-${target.id}-${index}`}
									x1={source.x}
									y1={source.y}
									x2={target.x}
									y2={target.y}
									class={link.type === "couple" ? "couple-link" : "group-link"}
									stroke-width={
										link.type === "couple" ? 4 : 0.7 + link.weight * 0.65
									}
									stroke-opacity={
										link.type === "couple" ? 0.92 : 0.2 + link.weight * 0.12
									}
								/>
							);
						})}
						{layout.nodes.map((node) => (
							<g
								key={node.id}
								class={`graph-node${focusedId === node.id ? " focused" : ""}`}
								transform={`translate(${node.x ?? 0} ${node.y ?? 0})`}
								tabIndex={0}
								role="button"
								aria-label={`Show relationships for ${node.name}`}
								onFocus={() => setFocusedId(node.id)}
								onMouseEnter={() => setFocusedId(node.id)}
								onKeyDown={(event) => {
									if (event.key === "Enter" || event.key === " ")
										setFocusedId(node.id);
								}}
								onPointerDown={(event) => {
									event.stopPropagation();
									node.fx = node.x;
									node.fy = node.y;
									simulationRef.current?.alphaTarget(0.25).restart();
								}}
								onPointerMove={(event) => {
									if (node.fx !== undefined && node.fx !== null) {
										node.fx += event.movementX / view.scale;
										node.fy = (node.fy ?? 0) + event.movementY / view.scale;
									}
								}}
								onPointerUp={() => {
									node.fx = null;
									node.fy = null;
									simulationRef.current?.alphaTarget(0);
								}}
							>
								<circle r="18" />
								<text text-anchor="middle" y="4">
									{node.name
										.split(/\s+/)
										.map((part) => part[0])
										.join("")
										.slice(0, 2)
										.toUpperCase()}
								</text>
							</g>
						))}
					</g>
				</svg>
				{focused && (
					<div class="graph-detail" role="status">
						<strong>{focused.name}</strong>
						<span>
							{focusedLinks.length === 0
								? "No saved connections yet"
								: `${focusedLinks.length} saved connection${focusedLinks.length === 1 ? "" : "s"}`}
						</span>
					</div>
				)}
			</div>
			<details class="relationship-list">
				<summary>Accessible relationship list ({graph.edges.length})</summary>
				{graph.edges.length === 0 ? (
					<p>No relationships have been added.</p>
				) : (
					<ul>
						{graph.edges.map((edge, index) => (
							<li key={`${edge.sourceId}-${edge.targetId}-${index}`}>
								<strong>{nameById.get(edge.sourceId)}</strong> and{" "}
								<strong>{nameById.get(edge.targetId)}</strong> —{" "}
								{edge.type === "couple"
									? "couple"
									: `closeness ${edge.weight} of 5`}
							</li>
						))}
					</ul>
				)}
			</details>
		</Card>
	);
};
