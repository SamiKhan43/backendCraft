full('REST/resource modeling',[
`You will design URLs and representations around resources and their relationships.`,
`HTTP methods, status codes and headers.`,
`A clear API names the things clients work with, then uses HTTP methods to act on them.`,
`A resource is anything worth addressing: an order, a user, a report. Use plural nouns for collections: /orders and /orders/42. Nest only to show ownership: /orders/42/items. An action with its own life can be a resource: a refund or a cancellation.`,
`The representation need not match your tables.
\`\`\`
tables: orders, order_lines, prices
   |  mapped by the API
resource: order { id, status, items, total }
\`\`\`
This boundary lets the database change without breaking clients.`,
`A shop offers POST /orders/42/refunds. Each refund has an ID, status and amount, which a verb such as /doRefund would hide.`,
`\`\`\`python
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
app = FastAPI()
refunds: dict[int, list[int]] = {42: []}

class RefundIn(BaseModel):
    amount: int = Field(gt=0)          # money in minor units

@app.post("/orders/{order_id}/refunds", status_code=201)
def create_refund(order_id: int, data: RefundIn):
    if order_id not in refunds:
        raise HTTPException(404, "No such order")
    refunds[order_id].append(data.amount)
    return {"order_id": order_id, "amount": data.amount}
\`\`\`
The model rejects invalid input before your code runs. A real service also checks ownership and the refundable total inside a transaction.`,
`Resources map to service boundaries, but a resource is not necessarily one table or one microservice.`,
`Verbs in every URL. Deep nesting. Exposing internal columns. Forgetting authorization on nested IDs.`,
`Fine-grained resources are reusable but cost more requests. Larger ones save trips but couple data together.`,
`Use stable IDs, check access for each object, and plan pagination before collections grow.`,
`Model a library: books, copies, members and loans. Decide how returning a book is expressed.`,
`Answer before opening.`,
`Name nouns, keep nesting shallow, model significant actions as resources, and hide storage details.`],
[['Why not return database rows directly?','It exposes internals and ties clients to the schema.'],['When is an action a resource?','When it has identity, state or history.']]);

full('REST/status and error contracts',[
`You will return errors that clients can handle reliably.`,
`Status codes and resource modeling.`,
`Clients need to know what failed and what to do next, without parsing English sentences.`,
`Use the HTTP status for the broad class and a stable field for the exact problem. RFC 9457 defines problem details with type, title, status, detail and instance, sent as application/problem+json. You may add fields such as a request ID.`,
`\`\`\`
domain error (out of stock)
  -> error handler maps it
  -> 409 + type ".../out-of-stock"
\`\`\`
Mapping in one place keeps business code free of HTTP details and responses consistent.`,
`Checkout returns a distinct type for out of stock and for price changed, both 409, so the UI can react differently.`,
`\`\`\`python
from fastapi import FastAPI
from fastapi.responses import JSONResponse
app = FastAPI()

class OutOfStock(Exception): pass

@app.exception_handler(OutOfStock)
async def out_of_stock(request, exc):
    return JSONResponse(status_code=409,
        media_type="application/problem+json",
        content={"type": "https://api.example.com/errors/out-of-stock",
                 "title": "Out of stock", "status": 409})

@app.post("/checkout")
def checkout():
    raise OutOfStock()
\`\`\``,
`Gateways and services should use the same error shape and pass along a request ID.`,
`Different shapes per endpoint. Leaking SQL or stack traces. Changing type values that clients depend on.`,
`A standard format helps tooling; a custom one can be smaller but must be documented and maintained.`,
`Document error types, log internal causes, and handle validation and unexpected errors in the same format.`,
`Add handlers for validation errors and a generic 500 that reveals nothing internal.`,
`Answer before opening.`,
`Status gives the class, type identifies the problem, and one mapping layer keeps it consistent.`],
[['Should clients branch on title text?','No. Branch on the stable type.'],['Where do internal details go?','Server logs, linked by a request ID.']]);

full('REST/pagination',[
`You will return large collections in stable pages.`,
`REST resource modeling and basic SQL.`,
`Returning every row wastes memory and time. Pagination returns a bounded part.`,
`Offset pagination skips N rows: simple and allows jumping to a page. Cursor (keyset) pagination asks for rows after the last one seen: efficient for deep pages but has no page numbers. Order by a unique key or add a tie-breaker.`,
`With OFFSET the database still walks past skipped rows. A new row inserted at the front shifts later pages, causing repeats. With a suitable index, WHERE id > cursor seeks straight to the next row.`,
`An order history or activity feed uses a cursor. A small admin table can use offsets.`,
`\`\`\`python
import sqlite3
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE orders(id INTEGER PRIMARY KEY)")
db.executemany("INSERT INTO orders VALUES (?)", [(i,) for i in range(1, 6)])

def page(after=0, limit=2):
    limit = max(1, min(limit, 100))
    rows = db.execute("SELECT id FROM orders WHERE id > ? ORDER BY id LIMIT ?",
                      (after, limit + 1)).fetchall()
    items = [r[0] for r in rows[:limit]]
    return items, items[-1] if len(rows) > limit else None
\`\`\`
Fetching one extra row shows whether another page exists.`,
`The API returns items and next_cursor. The index must match both the filter and the order.`,
`No maximum limit. Ordering by a non-unique timestamp alone. Trusting a cursor instead of checking access again.`,
`Offsets are flexible; cursors are stable and fast but tie clients to one order.`,
`Treat cursors as opaque strings so you can change their contents. Total counts can be expensive.`,
`Extend the example to newest first using created_at and id.`,
`Answer before opening.`,
`Always bound page size, order deterministically, and prefer cursors for large changing data.`],
[['Why can offset pages repeat items?','Inserts shift row positions between requests.'],['Why add id to a timestamp order?','To break ties so no row is skipped.']]);

full('REST/filtering and sorting',[
`You will accept filters and sort options safely.`,
`Pagination and SQL WHERE and ORDER BY.`,
`Clients need subsets in a chosen order, such as open orders by newest.`,
`Use query parameters: /orders?status=open&sort=-total. Publish which fields are allowed. SQL placeholders protect values, but cannot stand for column names, so map sort names through an allow list.`,
`The API validates input, maps public names to columns, builds the query, then paginates the filtered result. Indexes should follow common filter and sort combinations.`,
`A support screen filters by status and date; a catalogue sorts by price.`,
`\`\`\`python
import sqlite3
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE orders(id INT, status TEXT, total INT)")
db.executemany("INSERT INTO orders VALUES (?,?,?)",
               [(1, "open", 5), (2, "paid", 9), (3, "open", 7)])
SORTS = {"total": "total ASC, id", "-total": "total DESC, id"}

def search(status, sort="total"):
    if sort not in SORTS:
        raise ValueError("unknown sort")
    sql = "SELECT id FROM orders WHERE status = ? ORDER BY " + SORTS[sort]
    return [r[0] for r in db.execute(sql, (status,))]
\`\`\``,
`Simple filters fit the database. Complex text search may need a search index kept in sync.`,
`Concatenating user text into SQL. Allowing every column. Filtering after pagination.`,
`Flexible query languages help clients but make cost and indexing harder to control.`,
`Limit combinations, set query timeouts, and always apply the caller's access filter on the server.`,
`Add a minimum total filter and tests for an injection attempt.`,
`Answer before opening.`,
`Parameterize values, allow-list names, filter before paging.`],
[['Can ? replace a column name?','No. Choose it from an allow list.'],['Why filter before paging?','Otherwise pages are short or miss matches.']]);

full('REST/content negotiation',[
`You will serve the format a client asks for and reject unsupported ones.`,
`HTTP headers and status codes.`,
`One resource can have several representations, such as JSON and CSV.`,
`Accept lists wanted response types, with q values for preference. Content-Type states the type sent. Unsupported request body: 415. No acceptable response type: a server may return 406 or send a default.`,
`The server compares Accept with what it can produce, picks one, sets Content-Type, and adds Vary: Accept so caches keep versions apart.`,
`A report API returns JSON to the app and CSV to an export tool.`,
`\`\`\`python
from fastapi import FastAPI, Header, Response
app = FastAPI()

@app.get("/report")
def report(accept: str = Header("application/json")):
    headers = {"Vary": "Accept"}
    if accept == "text/csv":
        return Response("id,total\\n1,5\\n", media_type="text/csv", headers=headers)
    if accept in ("application/json", "*/*"):
        return Response('[{"id":1,"total":5}]', media_type="application/json", headers=headers)
    return Response(status_code=406, headers=headers)
\`\`\`
This teaching version matches one exact value. Real negotiation must parse lists, wildcards and q values.`,
`Keep one data query and separate serializers for each format.`,
`Confusing Accept with Content-Type. Forgetting Vary.`,
`More formats serve more clients but add testing. A separate export URL can be simpler.`,
`Stream large exports and guard CSV opened in spreadsheets against formula injection.`,
`Support a list of types with q values and test the choice.`,
`Answer before opening.`,
`Accept is the wish, Content-Type the fact, Vary protects caches.`],
[['Which header describes a request body?','Content-Type.'],['What does 415 mean?','The server does not support the body’s media type.']]);

full('RPC/gRPC',[
`You will define and call a unary gRPC method with a deadline.`,
`HTTP/2 and the idea of an API contract.`,
`gRPC lets services call typed methods defined in a shared contract.`,
`A .proto file defines services and messages, and tools generate client and server code. It usually uses Protocol Buffers over HTTP/2. It suits internal service calls; browsers need gRPC-Web or a gateway.
\`\`\`
syntax = "proto3";
message Ask { string name = 1; }
message Reply { string text = 1; }
service Greeter { rpc Hello(Ask) returns (Reply); }
\`\`\``,
`The stub serializes the request, sends it on an HTTP/2 stream, and the server runs the method. A status code is returned in trailers. A network call can still fail or time out even though it looks like a function.`,
`An order service calls an inventory service with a short deadline.`,
`Save the contract as hello.proto, then pip install grpcio grpcio-tools.
\`\`\`python
import grpc
from concurrent import futures
pb, rpc = grpc.protos_and_services("hello.proto")

class Greeter(rpc.GreeterServicer):
    def Hello(self, request, context):
        return pb.Reply(text="Hi " + request.name)

server = grpc.server(futures.ThreadPoolExecutor(max_workers=2))
rpc.add_GreeterServicer_to_server(Greeter(), server)
port = server.add_insecure_port("127.0.0.1:0")   # local lesson only
server.start()
with grpc.insecure_channel(f"127.0.0.1:{port}") as channel:
    answer = rpc.GreeterStub(channel).Hello(pb.Ask(name="Sara"), timeout=2).text
server.stop(None)
\`\`\``,
`Long-lived channels are reused. Load balancing must work per call, not only per connection.`,
`No deadline. Retrying non-idempotent calls. A new channel per request.`,
`Strong contracts and compact messages, but harder to inspect than JSON over REST.`,
`Use TLS, propagate deadlines, limit message size and map errors to proper status codes.`,
`Return NOT_FOUND for an unknown name and handle it in the client.`,
`Answer before opening.`,
`Contract first, generated code, HTTP/2 transport, always a deadline.`],
[['After a deadline error, did the server do nothing?','Not necessarily; it may have completed the work.'],['Why reuse channels?','It avoids repeated connection setup.']]);

full('RPC/Protocol Buffers',[
`You will explain field numbers and change a message without breaking readers.`,
`The gRPC lesson and basic binary numbers.`,
`Protocol Buffers is a compact, schema-based way to serialize messages.`,
`The wire carries field numbers and types, not field names. Never change or reuse a released number. Mark removed numbers reserved. Old readers skip new fields.`,
`Each field starts with a tag: (field_number << 3) | wire_type. Integers such as int32 use varints: 7 data bits per byte, with the high bit meaning more follows.`,
`Services deployed at different times exchange messages while the schema evolves.`,
`This encodes a non-negative integer by hand, to show what generated code does.
\`\`\`python
def varint(n):
    out = bytearray()
    while n > 127:
        out.append((n & 127) | 128)
        n >>= 7
    out.append(n)
    return bytes(out)

encoded = bytes([(1 << 3) | 0]) + varint(150)   # field 1 = 150
\`\`\`
The result is the three bytes 08 96 01.`,
`Keep .proto files in version control and check compatibility in CI.`,
`Reusing a deleted number. Assuming a missing scalar differs from zero without optional.`,
`Smaller and typed, but not human readable and needs the schema.`,
`Validate business rules after decoding, and roll out schema changes so old and new services can coexist.`,
`Add a field, then decode new data with the old definition.`,
`Answer before opening.`,
`Numbers are the contract. Add safely; never reuse.`],
[['Does renaming a field change the binary form?','No, though generated code and JSON names change.'],['What does reserved prevent?','Accidental reuse of old numbers or names.']]);

full('RPC/streaming modes',[
`You will choose between the four gRPC call shapes and write a server stream.`,
`The unary gRPC and Protocol Buffers lessons.`,
`Some results are too large or too continuous for one request and one reply.`,
`Unary: one request, one response. Server streaming: one request, many responses. Client streaming: many requests, one response. Bidirectional: both send independently. Use streams for long or incremental data, not for every call.
\`\`\`
syntax = "proto3";
message Limit { int32 to = 1; }
message Number { int32 value = 1; }
service Counter { rpc Count(Limit) returns (stream Number); }
\`\`\``,
`Each call is one HTTP/2 stream carrying a sequence of messages. Order is kept within it. Flow control makes a fast sender wait when the receiver is slow.`,
`Exporting records, uploading chunks, or live two-way updates between services.`,
`Save the contract as count.proto.
\`\`\`python
import grpc
from concurrent import futures
pb, rpc = grpc.protos_and_services("count.proto")

class Counter(rpc.CounterServicer):
    def Count(self, request, context):
        for i in range(1, request.to + 1):
            yield pb.Number(value=i)

server = grpc.server(futures.ThreadPoolExecutor(max_workers=2))
rpc.add_CounterServicer_to_server(Counter(), server)
port = server.add_insecure_port("127.0.0.1:0")   # local lesson only
server.start()
with grpc.insecure_channel(f"127.0.0.1:{port}") as ch:
    values = [n.value for n in rpc.CounterStub(ch).Count(pb.Limit(to=3), timeout=2)]
server.stop(None)
\`\`\``,
`Long streams stay attached to one instance, which affects load balancing and deployments.`,
`Assuming a stream resumes after disconnect. Loading all results into memory first. Ignoring cancellation.`,
`Streaming gives early results and bounded memory but harder retries than separate pages.`,
`Add resume tokens, limits on stream length, and graceful shutdown.`,
`Let the client resume counting after the last number received.`,
`Answer before opening.`,
`Four shapes, ordered per stream; plan for interruption.`],
[['Is a broken stream safe to restart blindly?','No. Some messages may already have been processed.'],['Which mode suits a chunked upload?','Client streaming.']]);

full('RPC/deadlines',[
`You will pass one time budget through a chain of calls.`,
`The timeouts and unary gRPC lessons.`,
`A deadline is the latest moment the caller still cares about the answer.`,
`A timeout is a duration; a deadline is a point in time. Each downstream call should get only the time remaining. Set one on every call, because a call may otherwise wait indefinitely.`,
`\`\`\`
budget 800 ms
A works 200 ms -> calls B with 600 ms
B works 400 ms -> calls C with 200 ms
\`\`\`
Cancellation asks work to stop. It does not undo committed changes, and server code must cooperate.`,
`Checkout gives inventory and pricing calls part of its remaining budget.`,
`\`\`\`python
import time

def remaining(deadline, now=None):
    left = deadline - (time.monotonic() if now is None else now)
    if left <= 0:
        raise TimeoutError("deadline exceeded")
    return left

start = 100.0
deadline = start + 0.8
budget = remaining(deadline, now=100.2)   # about 0.6 s for the next call
\`\`\`
A monotonic clock does not jump when the wall clock is changed. Pass the result as the call's timeout.`,
`The entry point sets the budget; every layer subtracts time already used.`,
`Giving each hop a fresh full timeout. Retrying after the budget is gone.`,
`Tight deadlines free resources sooner but fail more slow requests.`,
`Measure latency per hop and count DEADLINE_EXCEEDED errors.`,
`Add a second hop and make it skip the call when under 50 ms remains.`,
`Answer before opening.`,
`One budget, passed down, checked before work.`],
[['Does cancellation roll back a database commit?','No.'],['Why use a monotonic clock?','Elapsed time is unaffected by clock changes.']]);

full('GraphQL/schema design',[
`You will define types, queries and nullability.`,
`REST resource modeling.`,
`GraphQL lets a client ask for exactly the fields it needs from a typed schema.`,
`The schema lists types and fields. Query reads; Mutation changes. ! means non-null. Model what clients need, not tables. Use it when varied clients need different shapes; simple APIs may not need it.`,
`The server parses the query, validates it against the schema, then executes each selected field. If a non-null field fails, the null moves up to the nearest nullable parent.`,
`A mobile app asks for product names while a web page also asks for reviews.`,
`pip install graphql-core
\`\`\`python
from graphql import build_schema, graphql_sync
schema = build_schema("""
type Product { id: ID!, name: String! }
type Query { product(id: ID!): Product }
""")
root = {"product": lambda info, id: {"id": id, "name": "Pen"} if id == "1" else None}
result = graphql_sync(schema, '{ product(id: "1") { name } }', root)
\`\`\`
Only name is returned. An unknown ID gives null because Product is nullable here.`,
`GraphQL often sits in front of several services as one typed API.`,
`Copying database tables. Marking unreliable fields non-null. No pagination on lists.`,
`Flexible reads, but HTTP caching and cost control take more work.`,
`Add fields instead of changing them, deprecate before removal, and authorize access to data, not just the endpoint.`,
`Add paginated reviews to Product.`,
`Answer before opening.`,
`Typed schema, client-selected fields, deliberate nullability.`],
[['What does ! mean?','The field must not resolve to null.'],['Does GraphQL remove the need for authorization?','No.']]);

full('GraphQL/resolvers',[
`You will write resolvers and pass request data through context.`,
`GraphQL schema design and Python functions.`,
`A resolver is the function that produces a field's value.`,
`It receives the parent value, execution information and arguments. A default resolver reads a matching key or attribute. Keep resolvers thin and put business rules in services.`,
`\`\`\`
Query.order -> returns order
  Order.total -> runs with that order as parent
\`\`\`
Children run after their parent is known. Context carries per-request data such as the current user.`,
`An order query checks that the signed-in user owns the order.`,
`\`\`\`python
from graphql import build_schema, graphql_sync
schema = build_schema("type Query { myOrders: [Int!]! }")
ORDERS = {"sara": [1, 2], "ali": [3]}

def my_orders(info):
    user = info.context.get("user")
    if not user:
        raise PermissionError("sign in first")
    return ORDERS.get(user, [])

result = graphql_sync(schema, "{ myOrders }", {"myOrders": my_orders},
                      context_value={"user": "sara"})
\`\`\`
The user comes from trusted request context, not a client argument.`,
`Resolver -> service -> repository keeps the same rules usable by REST and jobs.`,
`Global user state. Business logic in every resolver. Returning internal error details.`,
`Fine resolvers compose well but can cause many data calls.`,
`Create context per request, mask unexpected errors and trace slow resolvers.`,
`Add a test where no user is supplied.`,
`Answer before opening.`,
`Parent, info and arguments; thin resolvers; request-scoped context.`],
[['Where should the current user come from?','Authenticated server context.'],['When can Order.total run?','After its parent order is resolved.']]);

full('GraphQL/N+1 and batching',[
`You will spot N+1 queries and remove them by batching.`,
`GraphQL resolvers and SQL basics.`,
`One query for a list followed by one query per item grows badly.`,
`For 100 posts, loading each author separately can make 101 queries. Collect the IDs, load them once, then match results back. A DataLoader does this within a request and caches by key.`,
`\`\`\`
without: posts, author 1, author 2, author 1 ...
with:    posts, authors WHERE id IN (1, 2)
\`\`\``,
`Product lists with sellers, or comments with authors.`,
`\`\`\`python
import sqlite3
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE authors(id INTEGER PRIMARY KEY, name TEXT)")
db.executemany("INSERT INTO authors VALUES (?,?)", [(1, "Sara"), (2, "Ali")])

def load_authors(ids):
    unique = list(set(ids))
    if not unique:
        return []
    marks = ",".join("?" * len(unique))
    found = dict(db.execute(f"SELECT id, name FROM authors WHERE id IN ({marks})", unique))
    return [found.get(i) for i in ids]     # keep input order

names = load_authors([1, 2, 1])
\`\`\`
Only placeholder marks are formatted into SQL; values remain parameters. This is the batch function a loader would call.`,
`Create loaders per request so one user's cached data never serves another.`,
`Returning results in database order. A global loader cache. Forgetting access checks in the batch.`,
`Joins are good for known shapes; batching suits flexible nested queries.`,
`Limit batch size and monitor query count per operation.`,
`Count SQL statements before and after batching.`,
`Answer before opening.`,
`Collect, load once, return in key order, scope per request.`],
[['Why preserve input order?','Each result must match the key that requested it.'],['Why is a global cache risky?','It can leak or serve stale data across requests.']]);

full('GraphQL/query cost limits',[
`You will estimate GraphQL operation cost before execution and reject operations that could overload resolvers or data stores.`,
`GraphQL schema design, resolvers, N+1 and batching, plus pagination and basic database planning.`,
`GraphQL is flexible: one operation may select one scalar or traverse many nested lists. Depth, width and multiplier-based cost prevent expensive unbounded queries; it does not replace monitoring or batch loading.`,
`A cost model assigns a cost to response fields and multiplies nested list fields by an estimated list size. GraphQL validation checks validity against the schema; a server can add a separate complexity policy before resolver execution. Runtime guards enforce actual limits for variables and pagination.`,
`A schema-independent approximation might use:
\`\`\`
posts(first: 10) -> 10 * (1 + author cost)
\`\`\`
In practice:
\`\`\`
Post author: 1
Query posts(first: n): n * (1 + author cost)
\`\`\`
GraphQL field arguments can be literals or variables. Variables get values from the operation's coerced variable map, including variable defaults; omitted field arguments may use schema argument defaults. A cost calculator should consume validated, coerced argument values rather than guess from source text. Per-field costs can also account for expensive search or joins.`,
`A public catalogue allows a post list with 20 items and its author. A developer dashboard uses a higher tenant-specific limit for paginated reports.`,
`Aliases create distinct response keys: first and second below are two resolver branches and must both count, even though they call the same schema field. Duplicate selections with different aliases count separately and fan out; repeated selections with the same response key are collected and merged by GraphQL, so an estimator must use GraphQL field collection rather than collapse everything by schema field name. Expand fragments and honor @include / @skip directives using coerced variables before estimating.
\`\`\`graphql
query People($n: Int = 10) {
  first: users(first: $n) { posts(first: 5) { id } }
  second: users(first: 2) { id }
}
\`\`\`
With variables {"n": 3}, the first users field receives 3, its nested posts field receives the literal 5, and second receives the literal 2. Without n, the operation default supplies 10.

This pseudocode is explicitly non-production and incomplete. It shows required inputs to a cost walk but delegates parsing, validation, coercion, field collection, fragment expansion and directive handling to GraphQL-aware helpers.
\`\`\`python
def estimate(field, variables, schema):
    # GraphQL-aware helpers resolve literals, variables and defaults,
    # expand fragments, apply directives, and collect response keys.
    args = coerce_arguments(field, variables, schema)
    children = collect_response_fields(field, variables, schema)
    own = field_cost(field.name)
    child_cost = sum(estimate(child, variables, schema) for child in children)
    multiplier = min(max(args.get("first", 1), 1), 100)
    return own + (multiplier * child_cost if field_returns_list(field, schema) else child_cost)
\`\`\`
For example, coerce_arguments returns first=3 for first: $n with variables {"n": 3}, first=5 for the literal first: 5, and the schema argument default when omitted. It must not treat the string "n" as a variable reference. This illustrative pseudocode still omits production concerns; use a maintained GraphQL-aware implementation and test its operation-cost policy.`,
`Put cost checks at the GraphQL HTTP boundary: validate syntax and schema, coerce variables, estimate cost, enforce timeout and execute. Gateways can share a tenant budget while the GraphQL service owns field semantics.`,
`Counting each schema field name only once can undercount aliases. Ignoring duplicate response-field merging, expanded fragments, directives or nested-list limits can miscount work. Trusting a client-provided variable without GraphQL coercion is also unsafe.`,
`Static cost gives predictable rejection and needs no database. Dynamic cost reflects actual data but is more complex and may be too late to prevent work.`,
`Expose a clear "operation too complex" error, set per-tenant limits, measure estimated and actual cost, and keep a depth limit as a separate guard for accidental recursion.`,
`Compare a scalar operation, a bounded list, and the aliased People operation above. Calculate cost with n=3 and with the operation default. Add a fragment and an @include(if: $showPosts) directive; verify fragment expansion and directive coercion change the response-field set before costing.`,
`Answer before opening.`,
`Cost is an admission estimate, not a stopwatch. Bound lists, cap depth and width, count response-key branches after GraphQL field collection, account for aliases, expanded fragments and directives, enforce limits before resolvers, and measure actual usage.`],
[['Why does depth alone not guarantee a safe operation?','A shallow query can return a very wide list or fan out aliases.'],['How are literal and variable pagination arguments resolved?','Use GraphQL-coerced arguments: literals are parsed, variables come from coerced values (including operation defaults), and omitted arguments may use schema defaults.'],['What should an estimator do with aliases and fragments?','Count response-key branches including aliases, expand fragments, apply directives after coercion, and merge duplicate selections according to GraphQL field collection.']],
[['GraphQL specification: validation','https://spec.graphql.org/draft/#sec-Validation'],['GraphQL specification: coercing variables','https://spec.graphql.org/draft/#sec-Coercing-Variables']]);

full('Contracts/OpenAPI',[
`You will describe an HTTP API in OpenAPI and keep the contract useful for clients, validation and change control.`,
`HTTP methods, status and error contracts, JSON, REST resource modeling and schema validation.`,
`OpenAPI is a machine-readable description of paths, operations, parameters, request bodies and responses. It is documentation and a source for tooling, not a runtime server by itself.`,
`A contract should define operation IDs, tags, authentication, stable parameter names, media types and response schemas. An operationId is unique within the API description and helps tooling and code generators assign a stable operation name; it is not an HTTP protocol requirement. Components reduce duplication and make shared types reviewable.`,
`A minimal contract can describe a resource:
\`\`\`yaml
openapi: 3.1.0
info:
  title: Order API
  version: 1.0.0
paths:
  /orders:
    post:
      operationId: createOrder
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [customer_id, quantity]
              properties:
                customer_id: { type: integer, minimum: 1 }
                quantity: { type: integer, minimum: 1, maximum: 100 }
              additionalProperties: false
      responses:
        '201':
          description: Order created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Order'
        '400':
          description: Invalid request
          content:
            application/problem+json:
              schema:
                $ref: '#/components/schemas/Problem'
        '409':
          description: Requested quantity conflicts with available stock
          content:
            application/problem+json:
              schema:
                $ref: '#/components/schemas/Problem'
components:
  schemas:
    Order:
      type: object
      required: [id, status]
      properties:
        id: { type: integer }
        status: { enum: [pending, paid, cancelled] }
    Problem:
      type: object
      required: [title, status]
      properties:
        title: { type: string }
        status: { type: integer }
\`\`\``,
`Every OpenAPI 3.1 Response Object requires a description. Here operationId is a unique identifier within this API description that tools can use for operation naming or generation; HTTP itself does not require it.`,
`A team publishes this document for SDK generation, mock servers and contract tests. The gateway and application both use the same approved version.`,
`Keep one source of truth, generate server or client types where practical, and run an OpenAPI linter in CI. Contract tests send documented requests and verify documented responses.`,
`Writing examples and an implementation, but allowing the implementation to drift. Marking everything as a string or optional. Forgetting headers and problem response formats.`,
`More generated tooling reduces hand mapping but couples builds to the contract. Handwritten docs are flexible but drift unless validated.`,
`Version the document with the API, add security schemes and error responses, and reject breaking schema changes in CI. Generate redacted examples, never credentials.`,
`Define an endpoint for creating an order, including headers, validation constraints, 201 success, 400 problem details and 409 conflict. Parse and lint the OpenAPI document, then compare the implementation route's path and method, media types and status codes with the contract.`,
`Answer before opening.`,
`OpenAPI defines inputs and outputs. Use it for review and tooling, but test that a real implementation follows it.`],
[['Does OpenAPI execute request validation?','Not by itself; a framework or middleware must enforce or test the contract.'],['Why use operationId?','It is a unique, tooling-friendly operation identifier, not a wire-protocol requirement.'],['Where should shared schemas live?','In components, with a stable public name and documented meaning.']],
[['OpenAPI 3.1.0 specification','https://spec.openapis.org/oas/v3.1.0.html'],['OpenAPI 3.1.0 Schema Object','https://spec.openapis.org/oas/v3.1.0.html#schema-object']]);

full('Contracts/schema validation',[
`You will validate API input at the boundary, keep validation errors stable and distinguish validation from business rules.`,
`OpenAPI, HTTP status and error contracts, and request serialization.`,
`Schema validation checks shape and primitive constraints: required fields, types, ranges, formats and allowed values. JSON Schema permits additional properties by default; rejecting undeclared fields requires additionalProperties: false or an equivalent validator policy. Schema validation is not enough for every business rule, such as "the customer may withdraw this amount".`,
`Parse JSON to a type, apply the documented unknown-property policy and constraints, then pass a validated object to application code. Validate nested objects and arrays as well as top-level fields.`,
`Validation at an ingress:
\`\`\`
JSON -> schema parse -> 400 problem details -> service
                 \\
                  -> validated domain object
\`\`\`
Put it as early as possible, before database work. Unexpected service failures are never validation failures.`,
`An order API rejects negative quantities and malformed IDs before opening a transaction.`,
`A dataclass-style boundary model separates transport from domain state; the example also makes HTTP error details explicit.
\`\`\`python
from dataclasses import dataclass

class InputError(ValueError):
    status = 400
    def __init__(self, field, code):
        self.errors = [{"field": field, "code": code}]

class DomainConflict(Exception):
    status = 409
    def __init__(self, field, code):
        self.errors = [{"field": field, "code": code}]

@dataclass(frozen=True)
class CreateOrder:
    customer_id: int
    quantity: int
    note: str | None = None

def validate(payload):
    if not isinstance(payload, dict):
        raise InputError("body", "object_required")
    customer = payload.get("customer_id")
    quantity = payload.get("quantity")
    if type(customer) is not int or customer < 1:
        raise InputError("customer_id", "positive_integer_required")
    if type(quantity) is not int or not 1 <= quantity <= 100:
        raise InputError("quantity", "out_of_range")
    unknown = set(payload) - {"customer_id", "quantity", "note"}
    if unknown:
        raise InputError(sorted(unknown)[0], "unknown_field")
    if "note" in payload and payload["note"] is not None:
        if not isinstance(payload["note"], str) or len(payload["note"]) > 500:
            raise InputError("note", "string_too_long_or_invalid")
    return CreateOrder(customer, quantity, payload.get("note"))

def create_order(payload, available_stock):
    order = validate(payload)
    if order.quantity > available_stock:
        raise DomainConflict("quantity", "insufficient_stock")
    return order

# Framework adapter maps InputError to HTTP 400:
# {"errors":[{"field":"quantity","code":"out_of_range"}]}
# DomainConflict maps to HTTP 409 with the same field/code envelope.
\`\`\`
The example's strict unknown-field behavior is a deliberate policy; a JSON Schema must say additionalProperties: false (or configure an equivalent validator) to get it. A framework adapter should serialize errors as shown rather than expose exception text.`,
`Validate in one HTTP/admission layer, then pass immutable domain types or DTOs inward. Services should also defend invariants if they can be called outside HTTP.`,
`Catching every ValueError as 400. Validating once in the wrong layer and trusting that callers preserved it. Accepting huge arrays or strings before size limits.`,
`Strict schemas catch typos and mass assignment, but can reject older clients. Lenient schemas ease rollout but hide input mistakes. JSON Schema's default is to allow extra properties, so strictness must be explicit.`,
`Set size limits, bound arrays and strings, prevent parser ambiguity, redact sensitive fields, and return field plus stable code while keeping internal details in logs.`,
`Add tests that submit an undeclared admin field and assert HTTP 400 with {"errors":[{"field":"admin","code":"unknown_field"}]}. Add a domain-rule test where quantity exceeds available stock and assert HTTP 409 with {"errors":[{"field":"quantity","code":"insufficient_stock"}]}. For example:
\`\`\`python
import unittest

class OrderValidationTests(unittest.TestCase):
    def test_unknown_field_has_stable_400_detail(self):
        with self.assertRaises(InputError) as caught:
            validate({"customer_id": 7, "quantity": 1, "admin": True})
        self.assertEqual(caught.exception.status, 400)
        self.assertEqual(caught.exception.errors,
                         [{"field": "admin", "code": "unknown_field"}])

    def test_stock_rule_is_a_conflict_not_schema_error(self):
        with self.assertRaises(DomainConflict) as caught:
            create_order({"customer_id": 7, "quantity": 5}, available_stock=2)
        self.assertEqual(caught.exception.status, 409)
        self.assertEqual(caught.exception.errors,
                         [{"field": "quantity", "code": "insufficient_stock"}])
\`\`\`
Then compare route behavior with the OpenAPI schema.`,
`Answer before opening.`,
`Validate transport shape at the boundary, but enforce domain invariants in domain code and use stable field/code errors. Schema defaults and validator policy must make unknown-property behavior explicit.`],
[['Why reject unknown fields?','It catches misspelled names and helps prevent mass assignment when strict rejection is an explicit policy.'],['Is "customer is active" schema validation?','Usually a domain rule requiring state or data, not just payload shape.'],['What response shape should a client expect for a field validation error?','HTTP 400 with a stable field and code, such as {"errors":[{"field":"quantity","code":"out_of_range"}]}.']],
[['JSON Schema 2020-12 Core','https://json-schema.org/draft/2020-12/json-schema-core.html'],['JSON Schema: Objects and additional properties','https://json-schema.org/understanding-json-schema/reference/object.html'],['OpenAPI 3.1.0 Schema Object','https://spec.openapis.org/oas/v3.1.0.html#schema-object']]);
