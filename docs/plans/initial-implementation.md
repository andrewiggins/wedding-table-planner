# Wedding Table Planner — Phased Implementation Plan

## Summary

Build a client-only Preact application using Kinu (https://github.com/developit/kinu) for UI primitives, localStorage for autosave, and versioned JSON import/export. V1 will assign guests to tables—not exact seats—and support random, familiar-table, and meet-new-people strategies for up to 300 guests.

Use a small domain layer for data integrity and algorithms, Preact components for presentation, and a reducer for application state. Avoid a backend, routing framework, global state library, and generalized factory/adapter layers.

Let's commit each phase separately and make sure each phase is functional before moving on to the next. You can skip commit signing when committing.

## Phased Delivery

### Phase 1 — Foundation and persisted plan

- Replace the starter screen with a responsive three-step workspace: Guests, Tables, and Arrange.
- Import Kinu styles and use its tabs, cards, forms, alerts, dialogs, switches, and buttons. Update Preact to satisfy Kinu 0.1.4’s peer requirement.
- Correct the HTML entry point to reference the TypeScript entry file.
- Define a single WeddingPlanV1 model and pure reducer actions; keep temporary form state inside components.
- Autosave valid state to localStorage after changes.
- Add versioned JSON export/import, runtime validation, destructive-import confirmation, and friendly error reporting.
- Invalidate an existing generated arrangement whenever guests, relationships, couples, or tables change.

### Phase 2 — Guest relationships and social graph

- Model:
  - Guest { id, name }
  - GuestGroup { id, name, weight, memberIds }
  - Couple { id, partnerIds: [GuestId, GuestId] }

- Assign stable UUIDs so renaming guests never breaks references.
- Enforce trimmed, case-insensitive unique names while preserving entered capitalization.
- Provide a guest roster plus group editors. Member inputs use Kinu’s controlled combobox to filter/select existing guests while allowing unmatched text to create a guest.

- Give groups a required label, at least two distinct members, and a closeness weight from 1–5.
- Derive a graph edge for every pair in a group. If a pair shares multiple groups, use the strongest weight.
- Provide a separate couples editor; partners must differ and each guest may belong to at most one couple.
- Confirm guest deletion and cascade it from groups, couples, and generated results.
- Render a responsive SVG force-directed graph using the focused d3-force dependency:
  - node per guest;
  - edge thickness/opacity based on relationship weight;
  - visually distinct couple links;
  - pan, zoom, drag, hover/focus details, legend, and an accessible relationship-list alternative.

- Keep graph derivation and layout separate from form components; no generalized graph abstraction is needed.

### Phase 3 — Tables and first end-to-end arrangement

- Store canonical table instances as Table { id, name, capacity }.
- Offer a bulk control such as “add 8 tables with 10 seats,” then allow individual names and capacities to be edited for mixed table sizes.
- Show total guests, total seats, remaining seats, and per-table capacity.
- Block generation when there are no guests/tables, total capacity is insufficient, or “keep couples together” cannot be satisfied by the available table capacities.
- Implement the shared seating engine around:
  - SeatingStrategy = "random" | "together" | "meet-new"
  - SeatingOptions { keepCouplesTogether, seed }
  - SeatingResult { assignments, strategy, seed, metrics }

- Treat couples as indivisible two-person units only when the toggle is enabled. When disabled, they receive no special constraint or bonus.
- Establish balanced target occupancies before optimization, distributing unused seats across tables rather than unnecessarily crowding one table.

- Implement seeded random assignment first, ensuring every guest appears exactly once and no capacity is exceeded.
- Display table cards containing assigned guests, empty-seat counts, selected strategy, and summary metrics. V1 does not support manual moves or exact seat positions.

### Phase 4 — Social optimization strategies

- Build a weighted relationship matrix once per generation.
- Implement both optimized strategies with multi-start greedy construction followed by bounded move/swap local search:
  - Sit with people you know: maximize the sum of relationship weights among tablemates.
  - Meet new people: maximize unfamiliar tablemate pairs and minimize existing relationship weight.
- Preserve target occupancies, capacities, and couple units throughout optimization.
- Run optimized strategies in a Web Worker so lists near 300 guests do not block the UI.
- Use a fixed seed in worker messages for reproducible tests; each user-triggered generation creates and stores a new seed.
- Bound iterations/time, return the best valid result found, expose progress, and allow cancellation.
- Show strategy explanations and comparable metrics such as known-pair weight, familiar tablemate percentage, and unfamiliar-pair percentage.

### Phase 5 — Release hardening

- Add empty states, inline validation, keyboard navigation, screen-reader labels, responsive layouts, reduced-motion behavior, and print-friendly seating charts.
- Add loading and recovery states for optimizer failures or cancelled runs.
- Document the data format, privacy model, scoring semantics, algorithms, limitations, and GitHub Pages workflow.
- Verify production build and deployment base path.
- Record manual table edits and exact seat ordering as follow-up features, outside V1.

## Interfaces and Architecture

- Use one application reducer and explicit actions; do not add Redux, dependency injection, repositories, or strategy factories.
- Strategies implement one small function contract and may share scoring and constraint utilities directly.
- Persist { schemaVersion: 1, plan, arrangement? }; imported data must validate IDs, unique normalized names, references, weight/capacity ranges, couple uniqueness, and assignment completeness before replacing current state.

## Test Plan

- Guest tests: normalization, case-insensitive uniqueness, rename stability, group membership, strongest-overlap scoring, couple exclusivity, and delete cascades.
- Table tests: bulk creation, mixed capacities, seat totals, insufficient capacity, and couple-aware feasibility.
- Strategy contract tests for all algorithms: every guest exactly once, valid table IDs, capacity respected, couples together when enabled, deterministic fixed seeds, and safe handling of disconnected graphs.
- Objective tests: optimized “together” results never score below their initial valid baseline; “meet-new” results never reduce its unfamiliarity objective.
- Persistence tests: autosave round-trip, valid import/export, malformed JSON, unsupported versions, dangling references, and corrupt localStorage recovery.
- Component tests: creatable combobox behavior, validation messages, navigation gating, strategy switching, cancellation, and arrangement invalidation after input edits.
- Visual/manual checks at mobile and desktop widths with empty, small, dense, and approximately 300-guest datasets.
- CI acceptance: formatting, TypeScript, Vitest coverage, Vite production build, and GitHub Pages artifact generation all pass.

## Assumptions and Defaults

- V1 is private and entirely browser-local; it has no accounts, collaboration, or server.
- Groups form complete relationship cliques and use a 1–5 closeness scale.
- Multiple shared groups use the strongest relationship weight rather than adding or averaging.
- “Keep couples together” is enabled by default; disabling it removes the constraint but does not force couples apart.
- Optimization concerns tablemates because exact chair adjacency is deferred.
- All tables the user defines participate where guest count permits; spare capacity is distributed approximately evenly.
- Manual reassignment, exact seats, drag-and-drop, CSV import, invitations, and cloud synchronization are follow-up work.
