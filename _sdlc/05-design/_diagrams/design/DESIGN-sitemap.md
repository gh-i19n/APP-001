# Sitemap: Event Orchestrator Platform

B2B SaaS command center for corporate event planners. Models events as DAGs of tasks, resources, actors, dependencies. Not a PM tool, not a calendar, not attendee-facing.

**Primary user**: Marcus, corporate event manager, 35-45. Plans all-hands, off-sites, bootcamps. Currently juggles Jira, Slack, Calendar, Excel, Eventbrite. Needs one screen to answer "is this event on track?" Medium tech comfort, 15-min learning tolerance.

**Screens to map (12 total)**:

| # | Screen | Pri | Purpose |
|---|---|---|---|
| 1 | Event List | P0 | All org events. Table with name, status, dates, task progress. Search + filter. Empty state + CTA. |
| 2 | Create Event | P0 | Form: name, type, dates, venue. |
| 3 | Event Dashboard | P0 | Real-time overview: progress bars, critical path, activity feed. Tabs to sub-views. WebSocket updates. |
| 4 | Task List | P0 | Filterable task table. Inline status transitions. 50-200 rows. |
| 5 | DAG Graph Editor | P1 | Canvas: task nodes + dependency edges. Drag, connect. Status color-coding. Up to 500 nodes. |
| 6 | Timeline View | P1 | Gantt-style bars, dependency arrows, critical path. Zoom day/week/month. |
| 7 | Resource Manager | P0 | CRUD resources. Assign to tasks. Conflict warnings. |
| 8 | Actor Manager | P0 | Team members. Roles: OWNER/EDITOR/VIEWER. |
| 9 | Audit Log | P1 | Paginated event history. Immutable. Filterable. |
| 10 | Notifications | P0 | Bell + unread badge in header. Click navigates to entity. |
| 11 | Login / Register | P0 | Email/password. No sidebar. Centered, trust-building. |
| 12 | Settings | P1 | Org profile, members, notif prefs. |

**Key flows**: (1) Register → Create org → Create event → Add tasks → Dependencies → Invite → Execute. (2) Login → Event list → Dashboard → Check critical path → Update statuses. (3) Dashboard monitoring → Alert blocked → View impact → Re-assign → Stakeholders updated → Complete → Audit review.

**Navigation**: Sidebar: Events, Resources, Actors, Settings. Within event: tabs for Dashboard, Tasks, Graph, Timeline, Resources, Actors, Audit. Notifications from header bell.

**Primary workspaces**: Event Dashboard, DAG Graph Editor, Task List. **Supporting**: Resource Manager, Actor Manager, Audit Log, Settings. **Ambient**: Notifications.

**Output**: Hierarchical sitemap of all 12 screens + sub-screens + modals. Navigation relationships. Complete paths for all 3 user flows.
