import {
	forceCenter,
	forceCollide,
	forceLink,
	forceManyBody,
	forceSimulation,
} from "d3-force";
import type {
	Simulation,
	SimulationLinkDatum,
	SimulationNodeDatum,
} from "d3-force";
import type { Couple, Guest, GuestGroup, GuestId } from "./types";

export interface RelationshipEdge {
	sourceId: GuestId;
	targetId: GuestId;
	weight: number;
	type: "relationship" | "couple";
}

export interface RelationshipGraph {
	nodes: Guest[];
	edges: RelationshipEdge[];
}

export interface GraphNode extends SimulationNodeDatum {
	id: GuestId;
	name: string;
}

export interface GraphLink extends SimulationLinkDatum<GraphNode> {
	source: GuestId | GraphNode;
	target: GuestId | GraphNode;
	weight: number;
	type: "relationship" | "couple";
}

const pairKey = (left: string, right: string): string =>
	left < right ? `${left}\u0000${right}` : `${right}\u0000${left}`;

export const deriveRelationshipGraph = (
	guests: Guest[],
	groups: GuestGroup[],
	couples: Couple[],
): RelationshipGraph => {
	const byPair = new Map<string, RelationshipEdge>();
	for (const group of groups) {
		for (let left = 0; left < group.memberIds.length; left += 1) {
			for (let right = left + 1; right < group.memberIds.length; right += 1) {
				const sourceId = group.memberIds[left];
				const targetId = group.memberIds[right];
				if (!sourceId || !targetId) continue;
				const key = pairKey(sourceId, targetId);
				const current = byPair.get(key);
				if (!current || group.weight > current.weight) {
					byPair.set(key, {
						sourceId,
						targetId,
						weight: group.weight,
						type: "relationship",
					});
				}
			}
		}
	}
	for (const couple of couples) {
		const [sourceId, targetId] = couple.partnerIds;
		byPair.set(`couple:${pairKey(sourceId, targetId)}`, {
			sourceId,
			targetId,
			weight: 5,
			type: "couple",
		});
	}
	return { nodes: guests, edges: [...byPair.values()] };
};

export const createGraphSimulation = (
	graph: RelationshipGraph,
	width: number,
	height: number,
): {
	nodes: GraphNode[];
	links: GraphLink[];
	simulation: Simulation<GraphNode, GraphLink>;
} => {
	const nodes: GraphNode[] = graph.nodes.map((guest) => ({
		id: guest.id,
		name: guest.name,
	}));
	const links: GraphLink[] = graph.edges.map((edge) => ({
		source: edge.sourceId,
		target: edge.targetId,
		weight: edge.weight,
		type: edge.type,
	}));
	const simulation = forceSimulation<GraphNode>(nodes)
		.force(
			"link",
			forceLink<GraphNode, GraphLink>(links)
				.id((node) => node.id)
				.distance((link) =>
					link.type === "couple" ? 62 : 125 - link.weight * 11,
				)
				.strength((link) =>
					link.type === "couple" ? 0.9 : 0.12 + link.weight * 0.07,
				),
		)
		.force("charge", forceManyBody().strength(-190))
		.force("center", forceCenter(width / 2, height / 2))
		.force("collide", forceCollide(28));
	return { nodes, links, simulation };
};
