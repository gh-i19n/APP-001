# Design: Event Orchestrator Platform

Apply style guide tokens to wireframes. Produce high-fidelity screen designs.

**Component styling**: Every component gets final treatment — colors, typography, radius, shadows, spacing from tokens.

- **Buttons**: Primary (solid, most important action), secondary (single most important secondary per screen — never show two), ghost (recedes until hover), destructive (red, unrecoverable), outline (bordered, tertiary). All: 40px height, shared label typography. Hover: background shift only.

- **Cards**: Primary container. 12px radius, elevated surface, subtle shadow. Header: CSS grid, title left, action right. Hover: 2px lift, shadow unchanged. 200ms ease.

- **Sidebar**: 256px, deepest surface color, distinct from content. Menu items: 6px radius, 8px padding. Active: elevated background, medium weight. Group labels: 12px uppercase, reduced opacity.

- **Inputs**: 40px height, 12px H-padding, 6px radius. Default border: muted neutral. Focus: primary border + 2px ring. 150ms transition. 16px font on all native controls.

- **Tables**: Muted header, medium 12px labels. 14px data cells. Row hover: subtle bg change. No striped rows.

- **Badges**: Full radius, 10px H-padding, 2px V-padding. Muted bg of semantic color + saturated text. Never interactive.

- **Progress bars**: 8px tall, muted track, full radius. Success fill animates 400ms emphasized ease on change.

- **Dialogs**: 40% black overlay. Card surface, 12px radius, largest shadow, 24px padding. Title + description + actions.

- **Tooltips**: Foreground surface, background text. 6px radius. Caption type. Compact.

- **Skeletons**: Muted bg, 6px radius. Shape-matching blocks. No shimmer.

**Screen designs** (all 12 screens):

**Event Dashboard (PRIMARY)** — Design first, sets visual tone. Event name + status badge as anchor. Large progress bar first thing the eye lands on. Critical path duration as prominent number. Activity feed compact, scrollable. Tabs clearly active. WebSocket dot subtle.

**DAG Graph Editor (SIGNATURE)** — Disproportionate attention required. This IS the product's visual identity. Nodes: clear shape/size/spacing. Each status (PENDING, READY, IN_PROGRESS, COMPLETED, BLOCKED, AT_RISK) has own visual encoding from semantic palette — distinguishable at a glance. Edges: directional arrows labeled FS/SS, distinguishable styling. Critical path: bolder edges, highlighted nodes. Canvas surface clearly separates from nodes. Nodes legible at both 500-node full view and 5-node close-up.

**Task List**: Compact but not cramped. Row separation clear. Status indicators: color + icon. Inline actions visible but not dominant.

**Login / Register**: Centered, contained, no sidebar. First impression — must communicate premium, professional. Brand presence without marketing page feel.

**Remaining screens** (Event List, Create Event, Timeline, Resource Manager, Actor Manager, Audit Log, Notifications, Settings): Apply token system consistently. All feel like same product family.

**Dark + Light variants** — Show at minimum: Event Dashboard, DAG Graph, Task List in both modes. Validate semantic colors have equal clarity on light and dark surfaces. Card/sidebar surfaces visibly distinct from page backgrounds in both modes. Dark shadows stronger than light.

**States** — Design for Event Dashboard and Task List:

- **Loading**: Skeleton blocks matching layout grid. Card: title bar + content lines. Table: header + 5-8 data rows. Graph: canvas outline. No spinners for page loads.
- **Empty**: Centered, factual ("No events yet"), single CTA. No illustrations. No motivational copy.
- **Error**: Specific message. Actionable next step. Graceful degradation — don't blank the screen.
- **Real-time update**: Changed number/status animates subtly — brief color pulse or scale, not full re-render.
- **Disconnected**: Compact indicator, non-blocking. Last known state usable. Reconnecting pulse.

**What makes this distinctive**: The DAG graph IS the product. It's not a visualization tab — it's the canonical event model. The canvas should be the most visually compelling screen. Nodes should look alive. Critical path should dominate. The graph invites interaction — a workspace, not a diagram.
