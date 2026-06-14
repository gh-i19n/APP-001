---
product: "Event Orchestrator Platform"
tagline: "The operating system for complex real-world events"
version: "MVP"
phase: "0–6 months"
category: "B2B SaaS — Event Operations & Workflow Orchestration"
subcategory: "Corporate Event Planning"
primary-platform: "Web (desktop-first dashboard)"
secondary-platform: "Responsive web (tablet day-of execution, no native mobile for MVP)"
tech-stack: "React 19 + Next.js 16 + TypeScript + Tailwind CSS + shadcn/ui"
design-system: "shadcn/ui New York style, CSS variables, light + dark themes"
icon-library: "Lucide + Iconsax"
layout-pattern: "Persistent collapsible sidebar (256px) + contained content area"
real-time: "WebSocket-driven live updates"
auth: "Email/password JWT, multi-tenant organization isolation"
---

# Design Brief — Event Orchestrator Platform

## What to do with this document

This is a design brief for a design AI (such as relume.io, v0, or a human designer).

It describes **what** the product is, **who** uses it, **what** they need to accomplish,
and **how** it should feel. It does not prescribe colors, fonts, or pixel values.

The output you produce — a color palette, type scale, component tokens, and a
visual language — should emerge from the constraints described here, not from
default templates.

---

## 1. Product Identity

The Event Orchestrator Platform (EOP) is a **command center for planning,
orchestrating, and executing complex real-world events**. It models events as
directed acyclic graphs (DAGs) of tasks, resources, actors, and dependencies.

Unlike project management tools (Asana, Monday) that treat everything as flat
task lists, and unlike event platforms (Eventbrite, Cvent) that face the
attendee, EOP faces **the planner and the operational team**. It is the internal
control plane for events — the tool the production team runs the show from.

### Core concepts the UI must communicate

| Concept | What it means in the interface |
|---|---|
| **Event as a Graph** | Tasks aren't a list — they're nodes in a DAG with directional edges. The graph view is the primary mental model. |
| **Real-Time Operational State** | Nothing is stale. Task completions, blockers, and status changes propagate instantly via WebSocket. The dashboard is alive. |
| **Human-in-the-Loop** | The platform handles deterministic work (dependency resolution, notifications). Humans handle judgment, creativity, exception management. |
| **Dynamic Re-planning** | When a task blocks, the system identifies the impact radius and surfaces affected tasks. The planner re-routes, the system recalculates. |
| **Auditability by Default** | Every state change is recorded. The audit trail is not a feature — it's ambient. |

---

## 2. Market Position

### Category

The product creates a **new software category**: event orchestration. It does
not fit neatly into existing boxes.

- **Not** a project management tool (no flat task lists, no kanban boards)
- **Not** a calendar app (time is one dimension, not the only dimension)
- **Not** an attendee-facing event platform (no ticketing, no registration)
- **Not** a workflow automation tool (humans are first-class participants, not edge cases)
- **Closest conceptual neighbor**: n8n's visual workflow canvas meets a
  real-time operations dashboard, but for physical events with human actors,
  physical resources, and real-world constraints.

### Competitive landscape

The upper-right quadrant of the market — high technical power (orchestration
engine, DAG traversal, real-time state) combined with deep event-domain
specificity — is **unoccupied**. EOP is the first product in that space.

### Pricing tier context

This is a **premium B2B SaaS product**. Target pricing starts at $49/month
(independent planners) and scales to custom enterprise deals. The interface
must feel worth the price — it competes with tools that cost $0 (spreadsheets),
so the experience must be dramatically better, not marginally better.

---

## 3. Users

### Primary persona: Marcus — Corporate Event Manager

**Who he is**: 35–45 years old, 8–15 years experience. Manages internal events
for a mid-to-large company (500–5,000 employees). Plans quarterly all-hands
(200–2,000 attendees), annual leadership offsites (50–100 executives), monthly
training bootcamps.

**Current tools**: Jira, Slack, Google Calendar, Excel, Eventbrite. He lives
in 5 different tools and spends 40% of his time chasing status updates.

**What he needs from the interface**:
- A single screen that tells him "is this event on track?" without calling anyone
- The ability to model dependencies so one vendor delay cascades impact analysis automatically
- A dashboard his executive team can view without asking him for a status update
- Transferable event plans — the knowledge must live in the tool, not in his head

**Tech comfort**: Medium. Comfortable with SaaS but not technical. Will abandon
a tool if it takes more than 15 minutes to understand. Expects polished,
consumer-grade UX in a professional tool.

### Secondary persona: Priya — Festival Operations Director

**Who she is**: 35–50 years old, 10–20 years in live events. Runs 2–5 day
festivals with 10–20 stages, 100–300 artists, 300–800 staff. Manages $1M–$10M
production budgets.

**Current tools**: Custom spreadsheets (built over years), two-way radios,
printed run-of-show documents, specialized production software.

**What she needs from the interface**:
- A real-time operational control plane visible to all stage managers simultaneously
- Dependency impact analysis: "Stage A delayed 15 min → affects B, C, D"
- Post-event replay and forensics (what actually happened vs. the plan)
- Scenario planning (rain plan, heat plan, crowd surge plan) as switchable modes

**Tech comfort**: High for production tools, **zero patience for consumer-grade
fluff**. Needs a professional tool that feels like equipment, not entertainment.

### Additional personas (not MVP-primary but inform design decisions)

- **Carlos** — Wedding Planner: 30–40 weddings/year, 15–25 vendors per wedding.
  Lower tech comfort. Needs simplicity above all.
- **Dana** — Internal Operations Lead: Monthly onboarding bootcamps, cross-department
  coordination. High tech comfort. Needs automation.

### What all users share

1. They are **busy during events**. The interface must deliver information at a
   glance — no drilling, no hunting, no reading paragraphs.
2. They are **interrupted constantly**. The UI must survive context switches.
   Return to the dashboard and immediately know what changed.
3. They are **not project managers**. Don't give them Gantt charts as the default
   view. Give them the graph.
4. They carry **high cognitive load** during execution. The interface must reduce
   it, not add to it.

---

## 4. MVP Feature Scope & Required Screens

### Screens that must be designed

| Screen | Priority | Core purpose |
|---|---|---|
| **Event List** | P0 | Browse/search all events in the organization. Paginated table with status, dates, task progress. Empty state with CTA. |
| **Create Event** | P0 | Form: name, type, dates, venue. Clean, minimal, fast to complete. |
| **Event Dashboard** | P0 | Real-time overview of a single event. Progress bars, critical path duration, recent activity feed, navigation tabs. Auto-updates via WebSocket. |
| **Task List** | P0 | Tabular view of all tasks in an event. Filterable by status, assignee. Status transitions directly from rows. |
| **DAG Graph Editor** | P1 | Canvas-based visual editor. Tasks as nodes, dependencies as directed edges. Drag nodes, draw edges. Color-coded by status. Up to 500 nodes. |
| **Timeline View** | P1 | Gantt-style timeline with dependency arrows. Critical path highlighting. Day/week/month zoom. |
| **Resource Manager** | P0 | CRUD for resources. Assign to tasks. Conflict detection with warning display. |
| **Actor Manager** | P0 | Add/remove team members. Role assignment (OWNER/EDITOR/VIEWER). Assign to tasks. |
| **Audit Log** | P1 | Paginated, filterable event history. Immutable display. Timestamp, user, action, before/after. |
| **Notifications** | P0 | In-app notification bell in header. Unread count badge. Click navigates to entity. |
| **Login / Register** | P0 | Email/password auth. Organization creation on first use. Clean, trust-building. |
| **Settings** | P1 | Organization profile, member management, notification preferences. |

### Key user flows

1. **First-time setup**: Register → Create organization → Create first event →
   Add tasks → Define dependencies → Invite team → Execute
2. **Daily planning**: Login → Event list → Open event dashboard → Check
   critical path → Update task statuses → Resolve blockers → Check activity feed
3. **Day-of execution**: Dashboard open, real-time monitoring → Alert: task blocked →
   View impact radius → Re-assign or adjust schedule → All stakeholders see update
   instantly → Event completes → Post-event audit review

---

## 5. Layout Architecture

The application uses a **persistent sidebar + contained content area** layout.
There is no top navigation bar — the sidebar is the sole persistent chrome.

### Shell structure

```
┌──────────┬──────────────────────────────────────────┐
│          │  Page Header (title + primary action)     │
│          │  ───────────────────────────────────────  │
│ Sidebar  │                                          │
│ 256px    │  Content Area                             │
│          │  (max-width 1152px, 24px gutters)        │
│          │                                          │
│ collapsi-│  Cards / Tables / Graph Canvas            │
│ ble to   │                                          │
│ 64px     │                                          │
│          │                                          │
└──────────┴──────────────────────────────────────────┘
```

### Sidebar requirements

- Deep visual distinction from the content area (it frames the workspace)
- Navigation sections: Events, Resources, Actors, Settings
- Organization name/branding at top
- User avatar + menu at bottom
- Collapsible to icon-only mode (64px)
- Active state clearly indicated on current navigation item
- Badge counts for notifications

### Content area requirements

- Generous whitespace — the tool must not feel cramped
- Cards in responsive grids: 2 columns tablet, 3 columns desktop
- Page header always visible as orientation anchor
- Real-time connection status indicator (connected/disconnected)
- Content must work at 15px root font size (density scaling for laptops)

---

## 6. Brand Personality & Tone

### What the product should feel like

| Quality | Manifestation |
|---|---|
| **Capable** | The interface conveys competence. It looks like it was built by people who understand event operations deeply. |
| **Calm** | Even during event execution — when the real world is chaotic — the dashboard is composed. It does not shout. It shows you what needs attention and lets you act. |
| **Professional** | This is a tool for professionals. It should feel like high-end equipment — a Leica camera, a well-machined tool, a pilot's flight deck. |
| **Trustworthy** | The interface never lies. Loading states are honest. Errors are clear. Data is never stale without telling you. |
| **Focused** | Every element earns its place. If removing it doesn't slow the planner down, it shouldn't be there. |

### What the product should NOT feel like

| Avoid | Why |
|---|---|
| **Playful / whimsical** | This is not a consumer app. No confetti, no emoji-as-UI, no cutesy illustrations. |
| **Marketing website** | No hero sections, no "Learn More" cards, no feature-benefit copy in the product. The product is the tool, not the brochure. |
| **Spreadsheet** | No cell-based layouts, no gridlines-as-design, no monospaced data tables as the default view. Data is structured, not tabular by default. |
| **Developer tool** | No monospace-as-default, no dark-only themes, no terminal aesthetics. The primary user is not a developer. |
| **Generic SaaS blue** | No cornflower-blue-everything. No Bootstrap defaults. The palette should be distinctive enough that a screenshot is immediately recognizable. |

### Tone of voice in the UI

- **Labels and CTAs**: Direct, action-oriented. "Create event" not "Get started
  with your first event." "Add task" not "Begin building your workflow."
- **Empty states**: Factual, not whimsical. "No events yet" not "Your event
  journey awaits!"
- **Errors**: Clear about what happened and what to do. "This dependency would
  create a cycle: A → B → C → A" not "Something went wrong."
- **Success**: Silent where possible. Toast for destructive/reversible actions
  only. Don't celebrate routine operations.

---

## 7. Design Direction & Inspirations

### The look and feel to target

This product should feel like it belongs alongside **relume.io** and
**elevenlabs.io** — two products that share a specific design DNA:

| Quality | What they share |
|---|---|
| **Deeply saturated color work** | Both sites use rich, opinionated color — vibrant greens, saturated purples, deep navy, warm amber — not the washed-out pastels of 2010s SaaS. Colors are chosen with conviction and applied with restraint. |
| **Brilliant in both modes** | Neither site treats light mode as an afterthought nor dark mode as a gimmick. Both modes are fully designed — light mode is crisp and airy, dark mode is immersive and dramatic. The same saturated accent palette works in both because the contrast ratios are intentional. |
| **Premium typography** | Clean, modern sans-serif fonts with tight letter-spacing and generous line heights. Typography carries visual weight — headings feel substantial, body text is airy and precise. Fonts are selected, not defaulted. |
| **Confident negative space** | Content never feels cramped. Sections breathe. Cards have room. The layout communicates that the product is in control of its information, not overwhelmed by it. |
| **Technology-forward, not trendy** | Neither site chases design fads. They look like products built by elite engineering teams — the design equivalent of a well-machined precision instrument. Timeless, not fashionable. |
| **Chromatic restraint, high impact** | Neither site uses more than 3–4 accent hues. The power comes from where color is applied, not how many colors exist. A single vibrant green on an otherwise neutral surface draws the eye exactly where it should go. |

The lesson: build a palette with saturated, confident colors that read
beautifully against both light and dark surfaces. Use them sparingly so every
instance of color carries meaning. Let typography and space do the heavy
lifting, and let color be the signal, not the wallpaper.

### Structural references

These are mental-model references for specific parts of the interface:

| Reference | What to take from it |
|---|---|
| **n8n workflow canvas** | Visual DAG editor where nodes connect via edges. Clean, minimal, professional. Nodes communicate state through color. The graph feels like a workspace, not a diagram. |
| **Flight deck / mission control** | Information density with clear hierarchy. Critical data is large and central. Secondary data recedes. Everything updates in real time. The operator feels in command. |

### What makes this product visually distinctive

The DAG graph is the heart of the product. It is not a secondary visualization
of tasks — it **is** the event model. Every other view (list, timeline, dashboard)
is a projection of the graph. The design system must treat the graph as the
canonical representation.

This means:
- Node states (PENDING, READY, IN_PROGRESS, COMPLETED, BLOCKED, AT_RISK) need
  clear, scannable visual encoding using the saturated accent palette
- Edge types (FINISH_TO_START, START_TO_START) need distinguishable styling
- The critical path must be visually dominant when calculated
- The graph must feel like the primary workspace, not a "visualization" tab
- Node colors must read clearly against both light and dark canvas backgrounds

---

## 8. Technical Constraints that Affect Design

### Must accommodate

- **Dark and light themes** — both modes must be fully designed and equally
  polished. Light mode should feel crisp and airy for daytime office environments.
  Dark mode should feel immersive and focused for late-night planning and dim
  control rooms. The same saturated accent palette must read beautifully in both
  modes — contrast ratios should be chosen so that semantic colors (success,
  warning, error) have equal clarity on light and dark surfaces.
- **Real-time connection status** — a persistent indicator showing WebSocket state
  (connected / reconnecting / disconnected).
- **Density scaling** — the CSS uses `rem`-based root font-size changes:
  16px default, 15px at laptop breakpoints (1024px+), 16px at large displays (1536px+).
  All spacing and typography must scale gracefully.
- **Responsive behavior** — mobile is not MVP priority, but the layout must not
  break on tablets (sidebar → offcanvas drawer, grids → single column).
- **Up to 500 DAG nodes** — the graph canvas must be performant at this scale.
  Node design must remain distinguishable at smaller zoom levels.

### shadcn/ui New York style

The component library uses the New York style variant of shadcn/ui (which tends
toward slightly more refined, tighter radius, higher-contrast components than
the Default style). Components are built on Radix UI primitives with Tailwind
CSS. The design system should extend, not replace, the existing component API.

### Existing component catalog

These Radix-based components are already built and styled: Accordion, Alert
Dialog, Avatar, Badge, Breadcrumb, Button, Calendar, Card, Carousel, Chart,
Checkbox, Collapsible, Command (cmdk), Context Menu, Dialog, Drawer, Dropdown
Menu, Form, Hover Card, Input, Input OTP, Label, Menubar, Navigation Menu,
Pagination, Popover, Progress, Radio Group, Resizable Panels, Scroll Area,
Select, Separator, Sheet, Sidebar, Skeleton, Slider, Sonner (toast), Switch,
Table, Tabs, Textarea, Toggle, Toggle Group, Tooltip.

The design system's component tokens should map to these real components, not
to imaginary ones.

---

## 9. Data Display Density

This product is **data-forward**, not **marketing-forward**. The primary views
are dense with structured information:

- **Event dashboard**: 6–8 discrete data points above the fold (progress, critical
  path duration, task breakdown, resource utilization, recent activity)
- **Task list**: Sortable, filterable table with inline status transitions.
  Potentially 50–200 rows per event.
- **DAG graph**: 20–500 nodes with color-coded status, directional edges, and
  critical path highlighting.
- **Timeline**: Gantt-style bars with dependency arrows. Day/week/month zoom levels.
- **Audit log**: Timestamped, paginated table. Hundreds of entries per event.

The design system must support this density without feeling cluttered. Every
pixel of visual separation (borders, backgrounds, spacing) must be intentional.

---

## 10. States to Design For

Every component and screen must account for:

- **Loading**: Skeleton states that match the layout shape. No spinners as the
  primary loading indicator for page-level content.
- **Empty**: Factual, clean, with a single clear CTA. No illustrations. No
  "motivational" copy.
- **Error**: Specific about what went wrong. Actionable next step. Never a raw
  stack trace or HTTP status code in the UI.
- **Real-time update**: When data changes underneath the user (WebSocket push),
  animate the change subtly — don't replace the entire component. The user
  should see what changed, not wonder if the screen blinked.
- **Disconnected**: When the WebSocket drops, show a compact reconnection
  indicator. Don't block the UI. The last known state is still useful.

---

## 11. Design Values (Use as Decision Filters)

When choosing between design options, apply these in order:

1. **Clarity over cleverness.** If a design choice makes something harder to
   understand in exchange for aesthetic appeal, reject it.
2. **Speed over decoration.** If a component takes 50ms longer to parse visually
   because of unnecessary styling, simplify it.
3. **Information density over whitespace dogma.** Whitespace serves legibility.
   Once legibility is achieved, more whitespace is not more better.
4. **Consistency over expression.** The same action should look the same
   everywhere. The same status should use the same visual encoding everywhere.
5. **Professional over friendly.** The interface should feel like equipment, not
   entertainment. Warmth comes from clarity and respect for the user's time,
   not from rounded corners and pastels.

---

## 12. Design Workflow

Work through this brief in four sequential steps. Each step builds on the
previous one. Do not skip ahead — the sitemap constrains the wireframes,
the wireframes inform the style guide, and the style guide tokens are
applied to produce the final designs.

---

### Step 1 — Sitemap

Map out every screen the application needs, using the MVP feature scope in
section 4 as your inventory. Produce:

- A hierarchical map of all screens (12 screens listed in section 4, plus
  any sub-screens or modal views you identify)
- For each screen, a one-line description of its purpose
- The navigation relationships between screens (which screen links to which)
- Identification of which screens are the "primary workspaces" (Event Dashboard,
  DAG Graph Editor, Task List) vs. supporting screens (Settings, Audit Log)

The sitemap ensures nothing is missed before layout work begins.

---

### Step 2 — Wireframes

For each screen from the sitemap, produce a low-fidelity wireframe. Focus on:

- **Content hierarchy**: What information is most important? What comes second?
  What recedes? The event dashboard should surface progress, critical path,
  and blockers above the fold.
- **Layout structure**: Apply the sidebar + content area shell described in
  section 5. Position page headers, card grids, tables, and the graph canvas.
- **Navigation placement**: Where do tabs live? How does the user move between
  Task List, Graph, Timeline, Resources, Actors, and Audit views within an event?
- **Component selection**: Which existing shadcn/ui components (section 8)
  are used where? Card for event summary? Table for task list? Canvas for graph?
- **State placeholders**: Mark where loading skeletons, empty states, and
  error states will appear. Don't design them yet — just note their positions.

Wireframes should be grayscale. No color, no typography choices, no styling.
The goal is to validate that the information architecture and layout work
before any visual design decisions are made.

---

### Step 3 — Style Guide

Now produce the design token system. Using the brand personality (section 6),
design inspirations (section 7), and data-display requirements (section 9),
create:

1. **Color system** — light and dark palettes with semantic roles (primary,
   secondary, success, warning, error, info) plus surface/background/muted
   neutrals. Every color must justify itself against the decision filters in
   section 11. The palette should be distinctive and opinionated — not a
   generic SaaS blue.

2. **Typography scale** — heading and body styles with font family
   recommendations, sizes, weights, and line heights. Optimized for dashboard
   data density at 14px–16px reading sizes. Headings need enough presence to
   create clear hierarchy; body text needs enough air to stay readable across
   50–75 character lines.

3. **Spacing scale** — an 8px-based spacing scale, container widths, sidebar
   width (256px), card padding, grid gaps. The scale must support the dense
   data views described in section 9 without feeling cramped.

4. **Radius scale** — border-radius tokens from none to full. Buttons, inputs,
   cards, dialogs, badges — each needs a radius value that serves its function.

5. **Shadow tokens** — shadow scale for light and dark modes separately.
   Dark shadows need higher opacity to read against dark surfaces.

6. **Motion tokens** — duration and easing curves for hover states (fast),
   component transitions (normal), and page entrances (slow).

7. **Component tokens** — key components (buttons, cards, inputs, sidebar
   items, badges, tables, progress bars, dialogs, tooltips, skeletons) mapped
   to the token system using design.md `{path.to.token}` reference syntax.

8. **Free-form description** — how the colors feel, how the typography reads,
   how the layout breathes, how elevation and motion create a sense of place.
   This is where the emotional intent from section 6 lives.

Output this step as a valid `DESIGN.md` file per the
[design.md spec](https://github.com/google-labs-code/design.md):
YAML frontmatter with all structured tokens, followed by the Markdown
description.

---

### Step 4 — Design

Apply the style guide tokens to the wireframes. Produce high-fidelity designs:

- **Component styling**: Every component from the catalog (section 8) gets
  its final visual treatment — colors, typography, radius, shadows, spacing —
  all drawn from the style guide tokens.
- **Screen mockups**: Each wireframe from step 2 is now rendered with real
  visual design. The 12 screens from the sitemap become finished designs.
- **Dark and light variants**: Key screens shown in both modes to validate
  that the palette works across the full surface range.
- **State designs**: Loading (skeletons), empty (clean + single CTA), error
  (specific + actionable), and real-time update (subtle change animation)
  for at least the Event Dashboard and Task List screens.
- **DAG graph treatment**: The graph canvas gets its visual identity — node
  shapes, status colors, edge styles, critical path highlighting, zoom
  behavior. This is the product's signature view and needs disproportionate
  design attention.

The final output is a complete design system and screen library that a
frontend engineer can implement directly against the existing shadcn/ui
component catalog.
