# Curriculum Progress

## 2026-12-31 implementation pass

### Completed
- Inspected the complete repository and preserved the 22-domain taxonomy and lesson registry architecture.
- Verified 554 concept IDs build into the existing curriculum model.
- Added a coherent API-contract batch: GraphQL query cost limits, OpenAPI contracts and schema validation.
- Added 14-part structure, code examples, exercises, knowledge questions, trade-offs and production considerations to all three lessons.
- Updated content counts and lesson trackers.
- Ran the full smoke suite and all JavaScript syntax checks successfully after the authoring pass.

### Reviewer revision pass
- Received independent first/second-pass revision verdicts, then completed a third pass approving all three batch lessons.
- Added GraphQL and OpenAPI/JSON Schema references, corrected variable/default and alias handling, aligned OpenAPI errors with create-order behavior, and made validation error/test cases explicit.
- Added exact registry-key, unique concept-ID, part-count, quiz and rendered-reference smoke assertions.
- Revised content quality/progress records; all three API/contract batch lessons are approved.

### Authoring status
- Before pass: 30 registered lessons and 20 full 14-part lessons.
- After pass: 33 registered lessons and 23 full 14-part lessons.
- Remaining mapped concepts: 521.
- Independently approved lessons: 3 (GraphQL query cost limits, Contracts/OpenAPI and Contracts/schema validation).

## Verification

- The existing smoke suite checks stable IDs, registry registration and 14-part lesson shape.
- JavaScript syntax checks are configured by `npm run check`.
- Node.js 24 was available via the user's nvm installation. `npm test` passes all 7 tests; `npm run check` passes all configured syntax checks.
- Independent technical review has completed for this three-lesson batch.

## Continuation point

Next coherent batch: Contracts versioning and backward compatibility, then request-safety and asynchronous API topics. Start with `Contracts/versioning`, preserve the same registry key and full-lesson format.

## 2027-01-01: domain 01

Added 31 lessons, a Markdown lesson format and its build script. Registry: 64 lessons. Unwritten concepts: 490. Next: independent technical review of domain 01.
