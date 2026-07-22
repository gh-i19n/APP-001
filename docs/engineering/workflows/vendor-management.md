# Vendor RFP & Proposal Workflow

## Business Problem

Planners need to solicit and compare vendor quotes for a service without ever creating a proposal "on the vendor's behalf" — a rule the product strategy states explicitly ([ADR-014](../decisions/ADR-014-5c-lifecycle-application-model.md)): the planner requests, the vendor responds, and the system must not blur that boundary.

## Technical Complexity: Medium

Implemented as a self-contained frontend module (`coordination/rfp-builder/`: `create-proposal-dialog`, `proposal-card`, `service-picker`, `vendors-view`) backed by the `invitation` and `providermgmt` bounded contexts, with a `VendorPortalController` giving vendors their own scoped, token-based access surface distinct from the planner's authenticated session.

## Engineering Concepts Demonstrated

- Multi-actor workflow design
- External-party access without full account provisioning (portal/invitation pattern)
- Clean separation between "planner-visible" and "vendor-visible" surfaces over the same underlying data

## Portfolio Value

**Medium.** Good example of designing for an external, semi-trusted actor (the vendor) as a first-class but constrained participant, distinct from internal RBAC.
