# Wedding Table Planner

A private, client-only wedding table assignment tool built with Preact, Kinu,
Vite, and `d3-force`. It supports up to 300 guests, mixed table sizes,
relationship groups, couples, and three reproducible seating strategies.

## What it does

1. Add guests, relationship groups, and couples. Group membership creates a
   connection between every pair of members; overlapping groups keep the
   strongest closeness value.
2. Add tables in a batch, then customize each table's name and capacity.
3. Create a balanced random arrangement, maximize familiar tablemates, or
   encourage new conversations. Couples can be treated as indivisible
   two-person units.

The relationship map is interactive and also has an accessible text
alternative. Seating charts are print-friendly. V1 assigns guests to tables,
not to exact chairs, and does not support manual moves.

## Privacy and persistence

There is no backend, account, tracking, or cloud synchronization. The current
plan and most recent arrangement are autosaved to this browser's
`localStorage` under `wedding-table-planner:v1`. Clearing site data removes the
saved plan, so use **Export** for backups or to move a plan between browsers.

Import validates the complete file before showing a destructive replacement
confirmation. Corrupt browser data is ignored with a recovery message rather
than preventing the app from opening.

## Version 1 data format

Exports are UTF-8 JSON with this top-level shape:

```json
{
	"schemaVersion": 1,
	"plan": {
		"guests": [{ "id": "uuid", "name": "Ada Lovelace" }],
		"groups": [
			{
				"id": "uuid",
				"name": "College friends",
				"weight": 4,
				"memberIds": ["guest-uuid-1", "guest-uuid-2"]
			}
		],
		"couples": [
			{ "id": "uuid", "partnerIds": ["guest-uuid-1", "guest-uuid-2"] }
		],
		"tables": [{ "id": "uuid", "name": "Table 1", "capacity": 10 }],
		"keepCouplesTogether": true
	},
	"arrangement": {
		"assignments": { "table-uuid": ["guest-uuid-1"] },
		"strategy": "random",
		"seed": 123456,
		"metrics": {
			"knownPairWeight": 0,
			"familiarTablematePercentage": 0,
			"unfamiliarPairPercentage": 100
		}
	}
}
```

IDs are stable UUIDs, so renaming a guest does not break references. Validation
checks unique normalized names and IDs, reference integrity, weight and
capacity ranges, couple exclusivity, and complete valid assignments. Unknown
schema versions are rejected rather than guessed.

## Scoring and algorithms

- **Shuffle everyone** uses a seeded pseudo-random generator. It establishes
  balanced target occupancies first, places couple units when enabled, and
  never exceeds capacity.
- **Sit with people you know** maximizes the sum of strongest relationship
  weights among tablemates.
- **Meet new people** maximizes unfamiliar tablemate pairs while penalizing
  existing relationship weight.

The optimized strategies build a relationship matrix once, run deterministic
multi-start greedy construction, then use bounded same-size unit swaps. They
run in a Web Worker, report progress, and can be cancelled without losing the
previous arrangement. A generated seed is stored with each result for
reproducibility.

Metrics count all unordered tablemate pairs. `knownPairWeight` sums group
weights, `familiarTablematePercentage` is the share with a saved relationship,
and `unfamiliarPairPercentage` is the complementary share. Couples add a
placement constraint only when enabled; they never add a scoring bonus.

## Development

Requires the Node and pnpm versions declared by the repository.

```sh
pnpm install
pnpm start
pnpm run lint
pnpm run test -- --run
pnpm run test -- --run --coverage
pnpm run build
```

The Vite base path is `/wedding-table-planner/`. Pull requests run formatting,
TypeScript, tests with coverage, a production build, and upload the GitHub Pages
artifact. Pushes to `main` deploy that artifact through
[the Pages workflow](.github/workflows/deploy.yml).

## V1 limits and follow-ups

V1 is single-device and browser-local. It has no invitations, CSV import,
collaboration, server storage, manual reassignment, drag-and-drop seating, or
exact chair ordering. Manual table edits and exact seats are intentionally
reserved for a later version.
