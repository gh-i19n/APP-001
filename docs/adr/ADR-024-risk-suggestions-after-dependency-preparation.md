# ADR-024: Risk suggestions after dependency preparation

Status: Accepted

## Context

The Timeline & Dependencies workflow prepares an AI dependency draft after
package plans are ready, either automatically in the timeline or when a planner
requests a draft in the dependency setup flow. Risk suggestions were a separate
action on the Risks page, so planners could finish the dependency preparation
journey without seeing related risk candidates.

## Decision

- After the planner applies one or more links from an AI dependency draft,
  start the existing AI risk suggestion workflow for the event when the current
  user has `MANAGE_RISKS` access. Run it after saving so the risk review can
  consider the links that were actually approved. Do not run it when a saved
  dependency draft is merely reopened, when links are entered manually, when no
  suggested links are selected, or when applying the links fails.
- Keep the permission boundary unchanged. `MANAGE_DEPENDENCIES` alone does not
  grant permission to create risk suggestions. The existing risk endpoint
  remains the authorization boundary.
- Keep AI risk output provisional. Suggestions are candidates for planner
  review and do not add dependency links, change approved plans, or record risk
  decisions. Failure of the risk suggestion step does not discard the prepared
  dependency draft; show a recovery message directing the planner to retry from
  Risks.
- Show a compact count on the Risks navigation item for candidates and risks
  still being managed. Exclude closed and dismissed history. Refresh the count
  from the event risk list after the suggestion action completes.

## Consequences

- Applying AI-suggested links also starts a risk AI pass for authorized
  planners, reducing the chance that related delivery risks are missed and
  ensuring the risk review sees the saved links.
- Dependency setup can finish even if risk suggestions are unavailable; the
  planner can retry from Risks without losing dependency suggestions.
- The additional AI pass uses the existing risk suggestion endpoint and its
  current service limits. It does not add permissions or bypass risk review.
