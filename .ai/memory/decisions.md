# Architectural Decision Records (ADRs)

Format:
- **Title**: [ADR-XXX] Short descriptive title
- **Date**: YYYY-MM-DD
- **Status**: Proposed | Accepted | Deprecated | Superseded
- **Context**: Problem statement
- **Options Considered**:
- **Decision**: Chosen solution + justification
- **Consequences**: Pros, cons, risks

---

- **Title**: [ADR-001] Lock fullstack persona to Java Spring Boot and React/Next.js
- **Date**: 2026-05-09
- **Status**: Accepted
- **Context**: Shared blackbox context still referenced Node/Nest backend and Vue alternatives, which conflicted with this project's actual stack.
- **Options Considered**: Keep generic fullstack baseline; update project-specific blackbox context.
- **Decision**: Fullstack work for this project is Java 21+ Spring Boot on the backend and React/TypeScript Next.js App Router on the frontend.
- **Consequences**: Future agents must not apply Node backend or Vue frontend defaults; blackbox context files now encode the project-specific stack.
