# Architecture decision records

An architecture decision record (ADR) captures one significant decision: the
problem, the options considered, what was chosen and what follows from it.
Write one when a decision is hard to reverse, affects more than one module,
adds a dependency or vendor, or touches personal data.

- File names are `NNN-short-title.md`, numbered in order.
- New records use the [MADR 4.0](https://adr.github.io/madr/) sections in
  [`template.md`](template.md). Write them with `/healthalyst-sdlc:write-adr`.
- A record is accepted when its pull request merges. Never rewrite an
  accepted record; supersede it with a new one and link both ways.

| Record                                                                                              | Status   |
| --------------------------------------------------------------------------------------------------- | -------- |
| [001 Flat, token-owned shadcn design system](001-flat-shadcn-design-system.md)                      | Accepted |
| [002 Adopt the HealthAlyst delivery lifecycle](002-adopt-healthalyst-delivery-lifecycle.md)         | Proposed |
