# Workspace Tool Strategy

> Defines where tools live, how they are registered, and how the workspace shell
> resolves them. No tight coupling between the shell and any specific tool.
> Adding a new tool must never require changes to the workspace shell.

---

## Service Ownership Model

Tool ownership depends on service type. This determines which app surfaces the tool
and who operates it.

| Service type | Tool operator | Vendor app role |
|---|---|---|
| Virtual / internal | Assigned team member (inside eventorch-app) | Not involved |
| Physical / external | Planner generates brief using the tool (inside eventorch-app) | Receives brief output — response portal only |

For physical/external services the tool produces a **structured brief**. That brief is
the handoff to the external provider. The provider never touches the tool — they respond
to its output through the vendor app (proposal, documents, delivery confirmation, invoice).

---

## Package Structure

Each tool is an isolated monorepo package. The workspace shell imports nothing from
individual tools — only from `@eventorch/tool-registry`.

```
client/
  packages/
    ui/                        (existing — @eventorch/ui)
    tool-registry/             (@eventorch/tool-registry — interface + registry only)
    tools/
      agenda/                  (@eventorch/tool-agenda)
      registration/            (@eventorch/tool-registration)
      venue-rfp/               (@eventorch/tool-venue-rfp)
      budget/                  (@eventorch/tool-budget)
      floor-plan/              (@eventorch/tool-floor-plan)
      email-campaign/          (@eventorch/tool-email-campaign)
      zoom/                    (@eventorch/tool-zoom)
      canva/                   (@eventorch/tool-canva)
      slido/                   (@eventorch/tool-slido)
  apps/
    eventorch-app/             (planner — imports registry, registers tools at startup)
    vendor/                    (external provider — response portal, no tools)
    portal/                    (client — read surface, no tools)
```

---

## The Tool Contract

Every tool — native or integration — implements the same interface defined in
`@eventorch/tool-registry`. The shell never imports a specific tool directly.

```typescript
// @eventorch/tool-registry

export interface WorkspaceTool {
  id: string
  serviceCategories: ServiceCategory[]
  component: React.LazyExoticComponent<React.ComponentType<WorkspaceToolProps>>
}

export interface WorkspaceToolProps {
  serviceId: string
  planId: string
  eventId: string
  mode: 'planner' | 'team-member'
  onBriefGenerated: (brief: ServiceBrief) => void
}
```

`onBriefGenerated` is the **only communication channel** from tool back to shell.
The tool produces a brief; the shell receives it. No other coupling exists.

---

## Tool Registration

Tools self-register at app startup. The shell never imports them directly.
Adding a new tool = one new package + one line in the registration file.

```typescript
// eventorch-app/src/tools.ts
import { toolRegistry }       from '@eventorch/tool-registry'
import { agendaTool }         from '@eventorch/tool-agenda'
import { venueTool }          from '@eventorch/tool-venue-rfp'
import { registrationTool }   from '@eventorch/tool-registration'
import { budgetTool }         from '@eventorch/tool-budget'
import { zoomTool }           from '@eventorch/tool-zoom'
import { canvaTool }          from '@eventorch/tool-canva'

toolRegistry.register(agendaTool)
toolRegistry.register(venueTool)
toolRegistry.register(registrationTool)
toolRegistry.register(budgetTool)
toolRegistry.register(zoomTool)
toolRegistry.register(canvaTool)
```

---

## Workspace Shell Resolution

The shell resolves the correct tool by `ServiceCategory`. If no tool is registered
for a service, it falls back to the generic brief form — the physical service workflow
still runs, just without a specialised tool panel.

```typescript
const tool = toolRegistry.resolveFor(service.category)

if (!tool) return <GenericBriefForm service={service} />

const Tool = tool.component  // React.lazy — loaded on demand
return (
  <Tool
    serviceId={service.id}
    planId={planId}
    eventId={eventId}
    mode={mode}
    onBriefGenerated={handleBriefGenerated}
  />
)
```

---

## Integration Tools Follow the Same Contract

SDK-embedded tools (Zoom, Canva, Slido) implement `WorkspaceTool` identically to
native tools. The shell never knows the difference.

```typescript
// @eventorch/tool-zoom
export const zoomTool: WorkspaceTool = {
  id: 'zoom',
  serviceCategories: [ServiceCategory.EVENT_TECHNOLOGY],
  component: lazy(() => import('./ZoomWorkspaceTool'))
  // ZoomWorkspaceTool embeds Zoom Web SDK
  // onBriefGenerated fires when planner confirms session config
}
```

---

## Backend Module Structure

The same isolation principle applies server-side. Each tool that requires persistence
owns its own Spring module. No direct JPA relationships cross module boundaries —
the `event` module references other modules by ID only.

```
server/src/main/java/org/i19n/eventorch/modules/
  event/          (existing — plan, workstreams, services, coordination)
  programme/      (agenda, sessions, speakers)
  registration/   (form config, attendee model)
  venue/          (RFP, proposals, spaces)
  budget/         (line items, actuals, POs, invoices)
```

Each module owns its tables, repositories, services, and controllers independently.

---

## Vendor App — Response Portal Only

The vendor app contains no tools. It is the receiving surface for the brief that
the planner generated using the tool workspace.

```
Vendor app surfaces per service:
  ├── Brief viewer        (structured output from planner's tool)
  ├── Proposal submission (quote, line items, scope, terms)
  ├── Document vault      (insurance, contracts, compliance uploads)
  ├── Delivery checklist  (provider confirms milestones)
  └── Invoice submission  (routes to planner's payment service)
```

---

## Design Principles

| Principle | How it is achieved |
|---|---|
| No tight coupling | Shell imports only `@eventorch/tool-registry`, never specific tools |
| Plugin pattern | Tools self-register; adding one = new package + one registration line |
| Lazy loading | Every tool component is `React.lazy()` — loaded only when workspace opens |
| Uniform contract | Native tools and SDK embeds implement identical `WorkspaceToolProps` |
| Fallback safety | Services with no registered tool render the generic brief form |
| Backend isolation | Each tool module owns its own tables — no cross-module JPA relationships |
