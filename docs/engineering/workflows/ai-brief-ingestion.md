# AI-Assisted Brief Ingestion

## Business Problem

Planners start with an unstructured brief (an email, a doc, a paragraph of notes) that needs to become a structured, actionable event plan. Manually transcribing that into forms is slow and error-prone; but blindly trusting an LLM's output to mutate the database is dangerous.

## Technical Complexity: High

A single port (`CorporateEventAIPort`) with four swappable adapters (Anthropic, OpenAI, DeepSeek, a Noop fallback), selected at runtime via Spring configuration, composing an `extract → classify → normalize` pipeline behind `BriefAnalysisPipeline`. Per [ADR-006](../decisions/ADR-006-ai-as-interpreter-not-authority.md), AI is deliberately scoped as a "structured interpreter, not an execution authority" — it never mutates the database directly or sits in a critical write path unsupervised. See [`../architecture/backend-architecture.md`](../architecture/backend-architecture.md#ports--adapters-the-ai-gateway-pattern) for the code.

## Engineering Concepts Demonstrated

- Ports & adapters architecture
- Provider-agnostic API design
- Prompt/response contracts modeled as typed records
- Graceful degradation (`available()` + `NoopCorporateEventGateway`)
- AI-integration safety boundaries

## Portfolio Value

**High.** Directly demonstrates "AI-era engineering capability" as an architectural discipline rather than an API call sprinkled into a controller. Strong interview topic: "how do you integrate an LLM into a product without letting it become a single point of failure or a security boundary." See [`../engineering-stories.md`](../engineering-stories.md) for the narrative version.
