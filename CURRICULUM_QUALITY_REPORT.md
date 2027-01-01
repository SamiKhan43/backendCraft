# Curriculum Quality Report

## Current pass

Status: GraphQL/query cost limits, Contracts/OpenAPI and Contracts/schema validation are independently APPROVED after third-pass review. Automated checks pass.

### Revision checklist

The three new entries in `lessons-api.js` were checked for:
- Exact registry key alignment with taxonomy names
- 14-part full lesson structure
- Learning objective, prerequisites, internals, code, architecture, mistakes, trade-offs, production, exercise, assessment and summary
- Practical examples that remain dependency-light
- Explicit no-infrastructure framing
- Official GraphQL, OpenAPI 3.1 and JSON Schema reference links rendered as a references section
- Coerced GraphQL literal/variable/default handling; aliases and field collection, fragment expansion and directive accounting
- OpenAPI 201/400/409 contract aligned to the create-order exercise, response descriptions, unique/tooling-oriented operationId, and route/media/status contract check
- Explicit JSON Schema additional-property defaults and field/code error contract with unknown-field and stock-rule tests

## Concept-ID verification

The concept names in this batch correspond to existing curriculum entries:
- `04/GraphQL/query cost limits`
- `04/Contracts/OpenAPI`
- `04/Contracts/schema validation`

The existing `smoke.test.cjs` full-lesson test derives the concept ID and rejects lessons whose key does not end with a curriculum concept name.

## Automated verification passed

- `npm test`: 7 tests passed.
- `npm run check`: all JavaScript source files passed syntax checks.
- The full-lesson test confirmed all registered full lessons have 14 non-empty parts and a quiz; the targeted batch test confirms exact keys, IDs, reference URLs and rendered links.

## Quality findings

- The GraphQL estimator remains explicitly non-production/incomplete; schema-aware parsing, coercion and field collection are delegated to GraphQL-aware helpers.
- The OpenAPI example includes the validation and conflict response shapes used by the exercise, but still needs route-level implementation validation in a real service.
- The schema-validation tests are lesson examples; they do not add infrastructure to this static learning app.
- All three API/contract batch lessons are independently approved.

## Independent review record

- GraphQL/query cost limits: APPROVED
- Contracts/OpenAPI: APPROVED
- Contracts/schema validation: APPROVED
- Automated tests and syntax checks: passed under Node.js 24.18.0
- Review claim accuracy against official GraphQL, OpenAPI and JSON Schema or framework documentation.
- Maintain the independent-review record for the approved batch.

## Domain 01: Computing and OS foundations (2027-01-01)

Status: written, author-checked, **not independently reviewed**.

Checked: every concept has a lesson with self-check questions and references; all pages render at 1280px and 390px without script errors or page overflow; most Python examples were executed on Python 3.12 in a single-CPU sandbox.

Not checked: reference URLs were not individually fetched; shell, kernel, container, Redis, Go and PostgreSQL examples were not executed; FastAPI and forking examples were not run end to end; Python 3.14/3.15 behaviour was not exercised.

Scope note: arrays, dynamic arrays and linked lists are covered in "complexity analysis", sets in "hash tables", deques in "heaps and queues".

Notes adaptation: the supplied six-module notes were integrated into the existing 31-concept structure. Lesson IDs and deeper material were retained, with a progressive Foundation / Engineering detail / Advanced practice structure, module overviews, review prompts, and further-reading references.
