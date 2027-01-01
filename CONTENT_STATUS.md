# Curriculum content status

This document reports the content present in the repository at the time of the current implementation pass. A topic in the curriculum map is not counted as a written lesson.

## Measured baseline

- Curriculum domains: **22**
- Concept entries: **554**
- Topic groups: **129**
- Authored lesson entries: **33**
- Authored lesson coverage: **Transactions**, **HTTP**, **REST**, **RPC**, **GraphQL** and selected request-safety/indexing topics

The authored library now includes the transaction set, HTTP/REST/RPC/GraphQL lessons and short request-safety/indexing lessons. The three newest GraphQL and contract lessons are full 14-part entries with authoritative references. GraphQL query cost limits, Contracts/OpenAPI and Contracts/schema validation have passed independent review and are approved. This is still not complete for the 554-concept curriculum.

The application now exposes these counts in its **Content coverage** navigation page, generated from the actual lesson registry rather than a manually maintained progress percentage.

## Content gaps

The following curriculum areas currently have topic titles but no comparable authored lesson coverage in this repository:

- Programming language and runtime engineering
- Operating systems and computer science fundamentals
- Networking and HTTP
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
