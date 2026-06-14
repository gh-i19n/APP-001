# Wireframes: Event Orchestrator Platform

Produce grayscale wireframes for each sitemap screen. No color, no typography, no styling — validate information architecture and layout only.

**Layout shell (all authenticated screens)**:
```
Sidebar (256px, collapsible to 64px) | Page Header (title + action) |
                                     | Content (max 1152px, 24px gutters) |
```
No top navbar. Sidebar is sole chrome: org name top, nav sections (Events, Resources, Actors, Settings), user avatar bottom. Content: generous whitespace, cards in 2-col (tablet) / 3-col (desktop) grids. Page header always visible. Real-time connection dot in header.

**Screen-by-screen**:

- **Event List**: Header "Events" + "Create Event" btn. Search bar + status chips. Paginated table: name, status badge, dates, progress bar. Row click → Dashboard. Empty: "No events yet" + CTA below header.

- **Create Event**: Centered card form. Name (req), description, type dropdown, dates, venue. Submit btn. On success → Dashboard.

- **Event Dashboard** (PRIMARY SCREEN): Header: event name + status badge + Edit. Above fold: large progress bar + blocked count, critical path duration (large number), resource utilization. Below: dates/venue card, activity feed (latest 10-20). Tabs: Dashboard | Tasks | Graph | Timeline | Resources | Actors | Audit. Real-time indicator top-right.

- **Task List**: Header "Tasks" + "Add Task". Filter: status, assignee, priority. Table: status icon, name, assignee avatar, priority badge, dates, inline action btns. 50-200 rows — compact, readable. Status changes inline.

- **DAG Graph Editor** (SIGNATURE VIEW): Full canvas area. Nodes = task names with status shape. Edges = directional arrows labeled FS/SS. Toolbar: zoom, "Calculate Critical Path." Side panel for task detail on click. Support 500 nodes.

- **Timeline**: Gantt bars per task, positioned by dates. Dependency arrows between bars. Critical path highlighted. Day/week/month zoom toggle.

- **Resource Manager**: Header "Resources" + "Add Resource." Cards or table: name, type, capacity, utilization %. Detail panel: assignments, conflict warnings.

- **Actor Manager**: Header "Team" + "Invite." Table: name, email, role badge, task count. Role change inline. Remove with confirm.

- **Audit Log**: Header "Audit Log." Filters: action, date, user. Paginated table: timestamp, user, action, entity, details. Read-only.

- **Notifications**: Bell icon with count badge. Dropdown: type icon, title, preview, time. Click → navigate. "Mark all read" action.

- **Login / Register**: No sidebar. Centered. Login: email + password + "Sign In" + link to register. Register: org name, names, email, password + "Create Org" + link to login. Inline errors.

- **Settings**: Header "Settings." Sections in cards: Org Profile, Members, Notif Prefs. Standard forms.

**State placeholders**: Mark skeleton positions (matching layout shape), empty state positions (centered, CTA only, no illustration), error banner positions, real-time update annotations.

**Density**: 6-8 data points above fold on Dashboard. 50-200 row tables. 500-node canvas. Every pixel intentional — organized and calm at high density.
