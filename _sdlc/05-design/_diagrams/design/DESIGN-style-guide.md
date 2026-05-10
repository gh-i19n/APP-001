# Style Guide: Event Orchestrator Platform

Produce a complete `DESIGN.md` with YAML frontmatter tokens + Markdown description.

**Brand personality**: Capable, calm, professional, trustworthy, focused. Feels like a precision instrument — a pilot's flight deck, not a toy. No confetti. No emoji-as-UI. No "Your journey awaits!" copy. CTAs are direct: "Create event" not "Get started." Errors are specific: "This dependency creates a cycle: A → B → C → A." Success is silent — toast only for destructive actions.

**Design inspiration**: This product belongs alongside **relume.io** and **elevenlabs.io**. Both share: deeply saturated, opinionated color work (no pastels, no generic blue); equally polished light and dark modes (crisp/airy light, immersive/dramatic dark); premium typography (fonts selected, not defaulted); confident negative space; chromatic restraint (3-4 accent hues max, used sparingly for high impact). Also reference **n8n** for the DAG canvas and **mission control** for information hierarchy.

**Design values** (apply in order): 1) Clarity over cleverness. 2) Speed over decoration. 3) Information density over whitespace dogma — space serves legibility, then stop. 4) Consistency over expression — same action looks the same everywhere. 5) Professional over friendly — equipment, not entertainment.

**Data context**: Data-forward product. Event dashboard: 6-8 data points above fold. Task list: 50-200 rows. DAG: 20-500 nodes with color-coded status and directional edges. Timeline: Gantt bars with dependency arrows. Audit: hundreds of entries.

**Technical constraints**: Dark + light both fully designed — same accent palette must work in both. CSS rem-based density scaling (16px → 15px at 1024px+ → 16px at 1536px+). Real-time WebSocket indicator needed. 500 DAG nodes must remain distinguishable at small zoom. shadcn/ui New York style — 47+ existing Radix components to extend, not replace.

**Token categories to produce**:

1. **Colors**: Light + dark palettes. Primary, secondary, success, warning, error, info. Surface/background/card/muted/popover neutrals. Border, input, ring. Sidebar-specific colors. Distinctive and opinionated — inspired by relume/elevenlabs saturated palettes. No generic blue.

2. **Typography**: Two font families (headings + body). Size scale xs through display. Weights, line heights, letter-spacing per level. Optimized for 14-16px body sizes in dashboard density. Clear heading hierarchy.

3. **Spacing**: 8px scale: xs(4px), sm(8px), md(16px), lg(24px), xl(32px), 2xl(48px), 3xl(64px). Container padding 24px. Card padding 24px. Card gap 16px. Section gap 40px. Sidebar 256px. Content max 1152px. Input padding.

4. **Radius**: sm(4px), DEFAULT(6px), md(8px), lg(12px), xl(16px), full. Conservative — professional tool, not consumer app.

5. **Shadows**: Light mode (low opacity, 5-8%) and dark mode (higher opacity, 22-35%). Scale: sm through xl.

6. **Motion**: fast(150ms, hover), normal(250ms, transitions), slow(400ms, page entrances). Easing: standard, emphasized, decelerate, accelerate. No bounces, no springs.

7. **Components** (use `{path.to.token}` references): button (primary/secondary/ghost/destructive + hover states), card, input (+ focus), sidebar (container, menu-item default/hover/active), badge (default/success/warning/error), table (header, cell, row-hover), progress (track, fill), dialog (overlay, content), tooltip, skeleton.

8. **Description**: Free-form narrative — how colors feel, typography reads, layout breathes, elevation and motion create place. The emotional "why" behind every token.
