# Curriculum content status

This document reports the content present in the repository at the time of the current implementation pass. A topic in the curriculum map is not counted as a written lesson.

## Measured baseline

- Curriculum domains: **22**
- Concept entries: **554**
- Topic groups: **129**
- Authored lesson entries: **64**
- Authored lesson coverage: **Transactions**, **HTTP**, **REST**, **RPC**, **GraphQL** and selected request-safety/indexing topics

The 64 entries comprise 31 long-form Markdown lessons, 23 full 14-part lessons and 10 older short lessons. The library includes the transaction set, HTTP/REST/RPC/GraphQL lessons, short request-safety/indexing lessons and all 31 Computing and OS foundation concepts. The three GraphQL/contract lessons have passed independent review. The domain 01 Markdown batch is author-checked but not independently reviewed. This is still not complete for the 554-concept curriculum.

The application now exposes these counts in its **Content coverage** navigation page, generated from the actual lesson registry rather than a manually maintained progress percentage.

Domain 01 (Computing and OS foundations) has a lesson for all 31 concepts. Sources are in `content/01-computing-os/`; run `npm run build:lessons` after editing. These lessons have not been independently reviewed.

## Content gaps

The following curriculum areas currently have topic titles but no comparable authored lesson coverage in this repository:

- Programming language and runtime engineering
- Networking beyond the authored HTTP lessons
- Application architecture
- Relational data modelling and query performance
- Redis and caching
- Authentication and application security
- Async processing and message brokers
- Distributed systems and system design
- Testing and performance engineering
- Infrastructure, delivery and cloud operations
- Observability and reliability
- Data engineering and AI/LLM integration

## Completion standard

A lesson should only be marked complete after it contains the defined educational sections, a verified practical example, failure modes and trade-offs, an exercise, assessment material, and references checked against authoritative documentation. A concept title or a short note is not a completed lesson.

## Next content batch

The next recommended batch is Python async execution and ASGI request lifecycle, because it connects directly to the learner's current FastAPI, event-loop, blocking-I/O and backend engineering study path. It should cover coroutine scheduling, event-loop ownership, await points, blocking calls, thread-pool offloading, cancellation, backpressure, and tests that demonstrate concurrency behavior.
