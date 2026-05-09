# User Personas

## Persona 1 — Corporate Event Manager (Marcus)

**Demographics**: 35–45 years old, 8–15 years experience, manages internal events for a
mid-to-large company (500–5,000 employees).

**Current Tool Stack**: Jira for task tracking, Slack for communication, Google Calendar for
scheduling, Excel for budgets, Eventbrite for external events.

**Responsibilities**:
- Plans quarterly company all-hands (200–2,000 attendees)
- Organizes annual leadership offsites (50–100 executives)
- Runs training bootcamps for new hires (monthly cohorts, 20–50 people)
- Coordinates department-level team-building events

**Pain Points**:
1. "I spend 40% of my time in Slack chasing people for status updates."
2. "When the CEO changes the offsite date, I have to manually re-check 50+ vendor availabilities."
3. "I have no way to prove to finance that we stayed on budget — everything is in my head."
4. "If I get sick the week before an event, nobody else can pick it up. All the knowledge is in my brain."
5. "Internal stakeholders have conflicting requirements and I'm the human router."

**Platform Needs**:
- DAG-based dependency tracking so one change propagates impact analysis
- Real-time dashboard the executive team can view without calling him
- Automated vendor communication (availability checks, confirmations, reminders)
- Budget tracking integrated with task/resources
- Transferable event plan (not locked in one person's head)

**Tech Comfort**: Medium. Comfortable with SaaS tools. Not a developer. Expects polished UX.
Will abandon a tool if it takes more than 15 minutes to understand.

---

## Persona 2 — Wedding Planner (Carlos)

**Demographics**: 28–40 years old, 5–15 years experience, independent or small-agency planner.

**Current Tool Stack**: Google Sheets, WhatsApp groups (one per wedding), Instagram for
inspiration, HoneyBook for contracts, QuickBooks for finances.

**Responsibilities**:
- Plans 30–40 weddings per year
- Coordinates 15–25 vendors per wedding (venue, catering, photography, flowers, music, etc.)
- Manages budgets from $20,000 to $150,000+
- Handles day-of coordination personally (12–16 hour workday)

**Pain Points**:
1. "Every wedding is a custom project. I rebuild my spreadsheet from scratch each time."
2. "Vendors don't talk to each other. I'm the central hub for everything — exhausting."
3. "On the wedding day, I'm running on adrenaline and a printed timeline. One delay and I'm
   manually re-calculating everything in my head."
4. "Couples change their minds constantly. Tracking what was decided when, and by whom, is a mess."
5. "I have no good way to show couples their wedding progress without sending screenshots of
   my spreadsheet."

**Platform Needs**:
- Reusable event templates (a "standard wedding" blueprint to start from)
- Day-of execution dashboard with real-time timeline adjustments
- Vendor portal where suppliers see only their assignments
- Client-facing progress dashboard
- Communication log (who said what, when)

**Tech Comfort**: Varies widely. Some are tech-savvy, others still use paper. The tool must be
dramatically simpler than what they currently use, or they won't switch.

---

## Persona 3 — Festival Operations Director (Priya)

**Demographics**: 35–50 years old, 10–20 years in live events, manages large-scale festivals.

**Current Tool Stack**: Custom spreadsheets (built over years), two-way radios, printed
run-of-show documents, specialized production software (Vectorworks, CAD), Slack/WhatsApp.

**Responsibilities**:
- Runs 2–5 day festivals with 10–20 stages, 100–300 artists, 300–800 staff/volunteers
- Manages $1M–$10M production budgets
- Coordinates stage managers, sound engineers, lighting techs, security, medical, waste management
- Handles real-time crisis management during the event

**Pain Points**:
1. "During the festival, I have 5 radio channels in my ear and I'm making decisions on
   30-second intervals. There's no dashboard — it's all in my head."
2. "When a stage runs 15 minutes late, the ripple effect across food vendors, security shifts,
   and transport schedules is massive. I calculate it manually."
3. "After the festival, the post-mortem is based on people's memories. We repeat the same
   mistakes next year."
4. "Volunteer coordination is chaos — 300 people, rotating shifts, some don't show up."
5. "Weather changes cascade through every plan. Rain plan, wind plan, heat plan — all manual
   decision trees."

**Platform Needs**:
- Real-time operational control plane visible to all stage managers simultaneously
- Dependency impact analysis (Stage A delayed 15 min → affects B, C, D)
- Automated volunteer/staff scheduling with no-show handling
- Post-event replay and analytics (what actually happened vs plan)
- Scenario planning (rain plan, heat plan, crowd surge plan) as switchable execution modes

**Tech Comfort**: High for production tools, low patience for consumer-grade UX. Needs a
professional-grade tool, not a pretty toy.

---

## Persona 4 — Internal Operations Lead (Dana)

**Demographics**: 30–45 years old, manages onboarding, training, and internal company events.

**Current Tool Stack**: Notion, Slack, Google Calendar, Zoom, Lattice (HR), Confluence.

**Responsibilities**:
- Runs monthly new-hire onboarding bootcamps (20–50 people per cohort)
- Organizes quarterly team training sessions
- Manages internal company rituals (hackathons, demo days, all-hands support)
- Coordinates with HR, IT, Facilities, and department leads

**Pain Points**:
1. "Onboarding is the same process every month but I still manually trigger every step."
2. "I have to coordinate with 5 departments (HR, IT, Facilities, Security, Managers) and each
   has their own process that I have to remember."
3. "If someone from IT is on leave, laptops aren't ready for day 1 and the whole bootcamp
   timeline slips. Nobody told me in advance."
4. "I want to automate the repeatable stuff — send calendar invites, create Slack channels,
   order lunch — so I can focus on the human parts."
5. "Leadership wants metrics on onboarding effectiveness and I have nothing structured to give them."

**Platform Needs**:
- Process templates with automated task assignment
- Multi-department workflow coordination with dependency visibility
- Integration with existing tools (Slack, Calendar, HRIS)
- Automation for repeatable tasks
- Progress dashboards and metrics for leadership reporting

**Tech Comfort**: High. Lives in SaaS tools. Expects integrations. Will appreciate automation
but needs control over human judgment steps.

---

## Persona Summary

| Persona | Event Type | Scale | Technical Comfort | Key Differentiator Need |
|---|---|---|---|---|
| Marcus — Corporate Manager | Corporate events, offsites | Medium (50–2,000) | Medium | Dependency management, stakeholder visibility |
| Carlos — Wedding Planner | Weddings | Small (50–300) | Low–Medium | Templates, client portal, day-of execution |
| Priya — Festival Director | Festivals, large events | Large (5,000–50,000) | High | Real-time ops dashboard, impact analysis |
| Dana — Ops Lead | Internal ops, bootcamps | Small–Medium (20–500) | High | Automation, cross-dept coordination, integrations |
