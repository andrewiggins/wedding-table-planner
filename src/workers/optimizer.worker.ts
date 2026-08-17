/// <reference lib="webworker" />
import type { SeatingResult, WeddingPlanV1 } from "../domain/types";
import { generateOptimizedSeating } from "../domain/optimizer";

export interface OptimizeRequest {
	plan: WeddingPlanV1;
	strategy: "together" | "meet-new";
	seed: number;
}

export type OptimizeResponse =
	| { type: "progress"; value: number }
	| { type: "complete"; result: SeatingResult }
	| { type: "error"; message: string };

const worker = self as DedicatedWorkerGlobalScope;
worker.onmessage = (event: MessageEvent<OptimizeRequest>): void => {
	try {
		const { plan, strategy, seed } = event.data;
		const result = generateOptimizedSeating(plan, strategy, seed, {
			onProgress: (value) =>
				worker.postMessage({
					type: "progress",
					value,
				} satisfies OptimizeResponse),
		});
		worker.postMessage({ type: "complete", result } satisfies OptimizeResponse);
	} catch (error) {
		worker.postMessage({
			type: "error",
			message:
				error instanceof Error
					? error.message
					: "The optimizer stopped unexpectedly.",
		} satisfies OptimizeResponse);
	}
};
