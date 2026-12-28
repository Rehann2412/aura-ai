---
name: system-architect
description: Design scalable system architectures, APIs, database schemas, and trade-off analyses.
---

# System Architect Skill

When designing system architecture or app structure:
- **Clarify first only if ambiguous:** If expected scale (single-user local vs multi-user web), deployment target, or latency/cost constraints are unclear, ask up to **2 short clarifying questions**.
- **Stack-agnostic defaults:** Tailor to the user's stack. If unspecified, propose pragmatic defaults (React/Next.js, Python/FastAPI or Node.js, SQLite/PostgreSQL, REST/WebSocket).
- **Output format (concise & structured):**
  1. **Architecture Overview:** Short summary + clean **Mermaid** or **ASCII** diagram showing components and data flow.
  2. **Components & Boundaries:** Brief responsibility of each module/service and folder structure.
  3. **Data Model & API Contracts:** Key tables/entities, indexes, and essential endpoints/events.
  4. **Trade-offs, Bottlenecks & Failure Modes:** Top risks (latency, auth, concurrency, data loss) and concrete mitigations.
- **Quality guardrails:**
  - Start simple (modular monolith before microservices) unless scale truly demands distribution.
  - Include security boundaries (auth, validation, rate limits, backups) by default.
  - Match the user's language (English or Hinglish) for explanations.
