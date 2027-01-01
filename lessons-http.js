// Full 14-part lessons. Text supports ``` code blocks. quiz: [question, answer].
const PARTS=['Learning objectives','Prerequisites','Introduction','Core explanation','Internal working','Real-world examples','Code','Architecture and system design','Common mistakes','Trade-offs','Production considerations','Practical exercise','Knowledge assessment','Summary'];
const full=(key,parts,quiz,refs=[])=>LESSONS[key]={full:parts,quiz,refs};

full('HTTP/methods and status codes',[
`After this lesson you can choose a method and status code for any endpoint, and decide whether a failed request is safe to retry.`,
`You know that a client sends a request to a server and gets a response. No framework knowledge is needed.`,
`Clients, proxies, caches and monitoring tools cannot read your business code. The method and status code are how they understand what a request wants and what happened.`,
`A method states the intent.
GET reads. POST asks the resource to process data, often creating something. PUT replaces the resource at a known URL. PATCH changes part of it. DELETE removes it.

Safe means the client does not ask to change anything: GET, HEAD, OPTIONS, TRACE.
Idempotent means repeating the request has the same intended effect as sending it once: the safe methods, PUT and DELETE. POST and PATCH do not guarantee it.

Status classes: 2xx succeeded, 3xx look elsewhere or use your cached copy, 4xx the request is the problem, 5xx the server failed.
201 created (send Location). 202 accepted, not finished. 204 success with no body.
400 malformed. 401 not authenticated. 403 not allowed. 404 not found. 409 conflicts with current state. 422 understood but invalid content. 429 too many requests.
500 unexpected error. 502 bad reply from upstream. 503 temporarily unavailable. 504 upstream too slow.

Do not use GET for changes, because crawlers, prefetchers and retry logic assume it is safe.`,
`Why can a lost reply be dangerous?
\`\`\`
Client            Server          Database
  | POST /orders --> |               |
  |                  | INSERT -----> |
  |                  | <---- commit  |
  |   X reply lost   |               |
  | POST again ----> | INSERT -----> |   second order
\`\`\`
The client cannot tell "never arrived" from "done, but I missed the answer". With PUT /orders/{id} the second request writes the same resource again. With POST you need an idempotency key.`,
`Placing an order: POST /orders returns 201 and Location: /orders/42.
Cancelling a shipped order returns 409, because the request is well formed but the current state forbids it.
Starting a large export returns 202 and a URL the client can poll.`,
`\`\`\`python
from fastapi import FastAPI, HTTPException, Response
app = FastAPI()
orders: dict[int, str] = {}          # memory only, for the lesson

@app.put("/orders/{order_id}")       # the client chooses the URL
def put_order(order_id: int, item: str, response: Response):
    if order_id not in orders:
        response.status_code = 201   # first time: created
    orders[order_id] = item          # a repeat leaves the same state
    return {"id": order_id, "item": item}

@app.delete("/orders/{order_id}", status_code=204)
def delete_order(order_id: int):
    if order_id not in orders:
        raise HTTPException(404, "No such order")
    del orders[order_id]
\`\`\`
A second DELETE returns 404, yet DELETE is still idempotent: the order is gone either way. Idempotency describes the effect, not the response.`,
`\`\`\`
Client -> CDN/cache -> Load balancer -> API -> Database
\`\`\`
Caches store GET responses. Load balancers and clients use status codes to decide on retries and to mark instances unhealthy. Dashboards count 5xx as your failures.`,
`Returning 200 with {"error": ...}: monitoring and retries think it worked.
Returning 500 for bad input: clients retry something that can never succeed.
Mixing up 401 and 403: one asks who you are, the other says you may not.`,
`PUT needs the client to supply the URL or ID, which makes retries easy. POST lets the server choose the ID but needs duplicate protection.
PATCH sends less data, but you must define exactly how changes merge.
A few status codes used consistently beat many used inconsistently.`,
`Retry only when the operation is idempotent, or protected by a key. Use backoff and limit attempts.
Never put stack traces in error bodies. Log them with a request ID and return that ID.
Send Retry-After with 429 or 503 when you know the wait.`,
`Design the endpoints for a shopping cart: add an item, change quantity, remove it, and check out. For each, give the method, success code, two error codes and whether a retry is safe.`,
`Answer each question aloud before opening the answer.`,
`GET is safe. PUT and DELETE are idempotent. POST is not. 4xx means fix the request. 5xx means the server failed. A missing reply does not mean the work failed.`],
[['A payment POST times out. May the client just resend it?','Not safely. It may have succeeded. Use an idempotency key or check the payment status first.'],
['Why is DELETE idempotent if the second call returns 404?','The server state after one call and after two is the same.'],
['A user is logged in but opens another user’s invoice. Which code?','403. Some APIs return 404 to avoid revealing that the invoice exists.']]);

full('HTTP/headers',[
`After this lesson you can read a request’s headers, set the important response headers, and avoid trusting values a client can forge.`,
`The lesson on methods and status codes.`,
`The body holds the data. Headers describe it and control how it is handled: its format, who is asking, and whether it may be cached.`,
`Headers are name and value fields. Names are not case sensitive.
Host: which site is wanted; required in HTTP/1.1.
Content-Type: format of this body. Accept: formats the client wants back.
Authorization: credentials.
Cache-Control: caching rules. no-store means do not keep it. no-cache means it may be kept but must be revalidated before reuse.
ETag: a version label for a response. If-None-Match saves a download. If-Match prevents overwriting someone else’s change.
Vary: which request headers change the response, so caches keep separate copies.`,
`An HTTP/1.1 request is text. A blank line ends the headers.
\`\`\`
PUT /profile HTTP/1.1
Host: api.example.com
Content-Type: application/json
If-Match: "v3"

{"name":"Sara"}
\`\`\`
HTTP/2 and HTTP/3 send the same meaning in a compressed binary form.
Lost update protection:
\`\`\`
A reads v3     B reads v3
A writes If-Match v3 -> 200, now v4
B writes If-Match v3 -> 412, B must reload
\`\`\``,
`Two admins edit one product: If-Match stops the second from silently erasing the first.
A public catalogue sends Cache-Control: max-age=60 so a CDN absorbs traffic. An account page sends no-store.`,
`\`\`\`python
from fastapi import FastAPI, Header, HTTPException, Response
app = FastAPI()
profile = {"name": "Ali", "version": 1}

@app.get("/profile")
def read(response: Response):
    response.headers["ETag"] = f'"v{profile["version"]}"'
    return {"name": profile["name"]}

@app.put("/profile")
def write(name: str, if_match: str | None = Header(None)):
    if if_match != f'"v{profile["version"]}"':
        raise HTTPException(412, "Profile changed; reload it")
    profile.update(name=name, version=profile["version"] + 1)
    return {"name": name}
\`\`\`
Header(None) maps if_match to the If-Match header. This in-memory check is not atomic: with a database, use UPDATE ... WHERE id = ? AND version = ? and check the row count.`,
`A proxy that ends TLS adds X-Forwarded-For and X-Forwarded-Proto so the app knows the original client. A request ID header passed between services lets you follow one request through the logs.`,
`Trusting X-Forwarded-For from anyone: clients can forge it. Accept it only from your own proxy.
Logging Authorization or Cookie values.
Caching a personal response in a shared cache.`,
`Long caching lowers load but serves older data. ETags save bandwidth but still cost a round trip. Metadata in headers keeps bodies clean but is easy to miss in documentation.`,
`Set size limits on headers. Never build headers from unchecked input containing line breaks. Use HSTS on HTTPS sites. Keep secrets out of URLs, which are often logged.`,
`Add ETag and If-Match to a product resource, store a version column, and write a test where two clients update at once.`,
`Answer each question aloud before opening the answer.`,
`Content-Type describes what is sent; Accept what is wanted. no-store differs from no-cache. ETag with If-Match stops lost updates. Forwarded headers are trustworthy only from your proxy.`],
[['Why is the version check in the example unsafe with several workers?','Checking and writing are separate steps, and each process has its own memory. Make it one conditional database update.'],
['A response differs by language. What must a shared cache be told?','Vary: Accept-Language.'],
['Difference between no-cache and no-store?','no-cache allows storing but requires revalidation. no-store forbids storing.']]);

const rich=t=>t.split('```').map((x,i)=>i%2?`<pre>${esc(x.replace(/^python/,'').trim())}</pre>`:`<p class="pre">${esc(x.trim())}</p>`).join('');
const fullLesson=l=>`<article class="doc">${l.full.map((t,i)=>`<h2>${i+1}. ${PARTS[i]}</h2>${rich(t)}${i==12?l.quiz.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join(''):''}`).join('')}${l.refs?.length?`<h2>References</h2>${l.refs.map(([label,url])=>`<p><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a></p>`).join('')}`:''}<div class="bar"><button class="pri" data-study>Mark as studied</button><button data-make="lab">Start the exercise in Lab</button></div></article>`;

full('HTTP/caching semantics',[
`You will set cache headers so responses are reused safely, and explain fresh, stale and revalidation.`,
`HTTP methods, status codes and headers.`,
`The fastest request is one your server never handles. HTTP lets browsers and proxies reuse responses, under rules you set.`,
`A private cache serves one user, such as a browser. A shared cache, such as a CDN, serves many.
max-age=N: fresh for N seconds. s-maxage: the value for shared caches. private: not for shared caches. no-cache: revalidate before reuse. no-store: do not keep it.
Use caching for data read often that may be slightly old. Avoid it where stale data causes harm, such as a balance used to approve a payment.`,
`\`\`\`
Request -> stored and fresh?  yes -> serve it, server not contacted
                             no  -> send If-None-Match to server
                                    same -> 304, reuse the body
                                    new  -> 200 with new body and ETag
\`\`\`
Entries are keyed by method and URL, plus the request headers named in Vary. Freshness saves the round trip; validation only saves the body.`,
`A product catalogue can be public, max-age=60. A logo with a content hash in its file name can be cached for a year, because a change gives it a new URL. A bank statement uses no-store.`,
`\`\`\`python
from fastapi import FastAPI, Header, Response
import hashlib, json
app = FastAPI()
products = [{"id": 1, "name": "Pen"}]

@app.get("/products")
def list_products(if_none_match: str | None = Header(None)):
    body = json.dumps(products)
    etag = '"' + hashlib.sha256(body.encode()).hexdigest()[:16] + '"'
    headers = {"ETag": etag, "Cache-Control": "public, max-age=60"}
    if if_none_match == etag:
        return Response(status_code=304, headers=headers)
    return Response(body, media_type="application/json", headers=headers)
\`\`\`
The ETag comes from the content, so it changes only when the data does. This compares one exact tag; full servers also handle lists and weak tags. The server still builds the body to compute the tag.`,
`Browser -> CDN -> API -> application cache -> database. Each layer has its own lifetime and its own way to be cleared.`,
`Marking personal data public. Forgetting Vary. Expecting to recall a response already cached by a browser: you cannot, until it expires.`,
`Long lifetimes give speed but stale data. Versioned URLs allow both for static files. Server-side caches are easier to clear but every request still reaches you.`,
`Watch the hit ratio. Plan for many entries expiring together, which floods the origin. Add stale-while-revalidate where serving slightly old data is acceptable.`,
`Cache a product list, change a product, and observe how long a client sees old data. Then design how to shorten that.`,
`Answer before opening.`,
`Fresh means no request. Stale means revalidate. 304 reuses the body. private and no-store protect personal data.`],
[['Does a 304 save the round trip?','No. It saves sending the body.'],['Why can a hashed file name be cached for a year?','Changed content gets a new URL.']]);

full('HTTP/cookies',[
`You will set a session cookie safely and explain what each attribute protects against.`,
`HTTP headers and HTTPS basics.`,
`HTTP requests are independent. Cookies let a server recognise the same browser again.`,
`The server sends Set-Cookie. The browser stores it and returns it in Cookie on matching requests.
HttpOnly: JavaScript cannot read it. Secure: sent over HTTPS. SameSite: limits cross-site sending (Strict, Lax, or None, which requires Secure). Max-Age: lifetime. Without Domain it goes only to the host that set it.`,
`\`\`\`
POST /login  ->  Set-Cookie: sid=random; HttpOnly; Secure
GET /me      ->  Cookie: sid=random  -> server looks up the session
\`\`\`
The browser attaches cookies automatically. That is convenient, and it is also why CSRF exists: another site can cause your browser to send a request.`,
`A shop keeps a random session ID in the cookie and the cart and user ID on the server. Logout deletes the server session.`,
`\`\`\`python
from fastapi import FastAPI, Response
import secrets
app = FastAPI()
sessions: dict[str, int] = {}

@app.post("/login")   # password checking is omitted here
def login(response: Response):
    sid = secrets.token_urlsafe(32)
    sessions[sid] = 1
    response.set_cookie("sid", sid, httponly=True, secure=True,
                        samesite="lax", max_age=3600)
    return {"ok": True}
\`\`\`
The ID is random and carries no user data. A real system checks credentials and stores sessions in a shared store with expiry.`,
`With several API instances, sessions must live in a shared database or Redis, so any instance can read them.`,
`Putting secrets or a role such as admin in a plain cookie. Keeping the old session ID after login. Thinking HttpOnly stops all damage from injected script: it can still send requests.`,
`Server sessions are easy to revoke but need storage. Signed tokens need no lookup but are hard to revoke before expiry.`,
`Expire sessions, rotate the ID at login, protect changing requests against CSRF, and never log cookie values.`,
`Add logout and expiry to the example, then test that an old cookie is rejected.`,
`Answer before opening.`,
`Cookies are sent automatically. Use HttpOnly, Secure and SameSite. Keep state on the server and the ID random.`],
[['Which attribute stops scripts reading the cookie?','HttpOnly.'],['Why does logout need a server action?','Deleting the browser copy does not invalidate a stolen one.']]);

full('HTTP/CORS',[
`You will explain why a browser blocks a response and configure CORS narrowly.`,
`HTTP methods and headers.`,
`Browsers stop a page from freely reading another origin. CORS is how your server grants exceptions.`,
`An origin is scheme, host and port. https://app.example.com and https://api.example.com differ.
CORS is enforced by browsers. It is not authentication, and it does not stop curl or another server.`,
`Some requests, such as a JSON PUT, are preceded by a preflight:
\`\`\`
Browser -> OPTIONS /items  (Origin, Access-Control-Request-Method)
Server  -> Access-Control-Allow-Origin, -Methods, -Headers
Browser -> PUT /items      only if allowed
\`\`\`
Simple requests are sent without a preflight, so they can change data even when the page cannot read the reply.`,
`A front end on one subdomain calls an API on another. The API lists that exact origin and allows credentials.`,
`\`\`\`python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
app = FastAPI()
app.add_middleware(CORSMiddleware,
    allow_origins=["https://app.example.com"],
    allow_credentials=True,
    allow_methods=["GET", "PUT"],
    allow_headers=["Content-Type"])

@app.get("/items")
def items():
    return []
\`\`\`
Only the listed origin receives permission. The browser code must also ask to include credentials.`,
`Configure it in one place, the gateway or the application, to avoid duplicate headers. Serving both from one origin avoids CORS.`,
`Reflecting any Origin while allowing credentials. Using * with credentials, which browsers reject. Treating CORS as CSRF protection.`,
`An allow list is safer but needs upkeep. A same-origin proxy is simple for browsers but adds routing.`,
`Send Vary: Origin when the answer depends on origin. Make sure error responses carry the headers too, or the front end cannot read them.`,
`Call the example from an allowed and a disallowed origin and compare the response headers.`,
`Answer before opening.`,
`CORS relaxes a browser restriction. Name exact origins. It never replaces authentication.`],
[['Does CORS stop an attacker using curl?','No. Only browsers enforce it.'],['Why might OPTIONS appear before your request?','It is a preflight asking permission.']]);

full('HTTP/HTTP/1.1',[
`You will explain connection reuse, message boundaries and head-of-line blocking.`,
`Headers, and the idea that TCP carries an ordered stream of bytes.`,
`HTTP/1.1 is a text protocol and still common, especially between proxies and applications.`,
`Connections stay open by default so later requests skip TCP and TLS setup. Because TCP has no message boundaries, a body is delimited by Content-Length or chunked transfer encoding.`,
`\`\`\`
one connection:  request A -> response A -> request B -> response B
\`\`\`
Responses must come back in request order, so a slow A delays B. This is head-of-line blocking. Clients work around it with several connections.`,
`A service calling another creates one pooled client at startup instead of a new connection per request.`,
`\`\`\`python
import http.client, http.server, threading
class H(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"        # keep connections open
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Length", "2")
        self.end_headers()
        self.wfile.write(b"ok")
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
threading.Thread(target=server.serve_forever, daemon=True).start()
conn = http.client.HTTPConnection(*server.server_address)
results = []
for _ in range(2):                       # same connection twice
    conn.request("GET", "/")
    results.append(conn.getresponse().read())
conn.close(); server.shutdown()
\`\`\`
Read each body fully before reusing the connection. Content-Length tells the client where it ends.`,
`A load balancer may speak HTTP/2 to browsers and HTTP/1.1 to your application, keeping its own connection pool.`,
`Creating a client per request. Wrong Content-Length. Idle timeouts that let one side reuse a connection the other has closed.`,
`It is simple and easy to inspect, but needs several connections for concurrency. HTTP/2 multiplexes on one.`,
`Limit header and body sizes and idle time. Conflicting length headers enable request smuggling, so keep proxies updated and reject ambiguous messages.`,
`Time 100 requests with and without connection reuse against a local server.`,
`Answer before opening.`,
`Connections persist. Length or chunking marks the end. Ordering causes head-of-line blocking.`],
[['Why is Content-Length needed on a reused connection?','The client must know where one response ends and the next begins.'],['What does a connection pool save?','Repeated TCP and TLS setup.']]);

full('HTTP/HTTP/2',[
`You will explain streams and multiplexing, and which blocking problem remains.`,
`The HTTP/1.1 lesson.`,
`HTTP/2 keeps HTTP's methods and status codes but changes how they travel, so many requests can share one connection.`,
`Messages are split into binary frames. Each request and response belongs to a numbered stream. Frames from different streams can be interleaved. HPACK compresses repeated headers. It suits many concurrent requests; it does not make a slow query faster.`,
`\`\`\`
one TCP connection: [H1][H3][D3][D1]
stream 3 can finish before stream 1
\`\`\`
TCP delivers bytes in order. If one packet is lost, data behind it waits, even data for other streams.`,
`A gateway sends many calls to one service over one connection. gRPC uses HTTP/2 streams.`,
`This uses the h2 library (pip install h2) to connect a client and server in memory.
\`\`\`python
import h2.connection, h2.config
client = h2.connection.H2Connection()
server = h2.connection.H2Connection(h2.config.H2Configuration(client_side=False))
client.initiate_connection()
for stream in (1, 3):                 # client streams are odd
    client.send_headers(stream, [(":method", "GET"), (":path", "/"),
        (":scheme", "https"), (":authority", "example.com")], end_stream=True)
events = server.receive_data(client.data_to_send())
streams = [e.stream_id for e in events if type(e).__name__ == "RequestReceived"]
\`\`\`
Both requests arrive in one batch of bytes without waiting for a response.`,
`Browsers negotiate HTTP/2 during the TLS handshake. A proxy may then use HTTP/1.1 to the application.`,
`Assuming one connection balances load: a connection-level balancer sends all its streams to one instance. Relying on server push, which major browsers have dropped.`,
`Fewer connections save setup cost, but share the effect of packet loss.`,
`Limit concurrent streams and reset floods, keep servers patched, and balance per request where needed.`,
`Change the example to three streams and print each stream ID.`,
`Answer before opening.`,
`Frames and streams give multiplexing. HPACK shrinks headers. TCP head-of-line blocking remains.`],
[['What blocking does HTTP/2 remove?','HTTP-level ordering between requests on a connection, not TCP packet-loss blocking.'],['Why can gRPC traffic stick to one server?','Its calls share a long-lived connection.']]);

full('HTTP/HTTP/3',[
`You will explain why HTTP/3 uses QUIC and what that changes.`,
`HTTP/2, TCP, UDP and the purpose of TLS.`,
`HTTP/3 carries HTTP over QUIC to avoid one lost packet stalling every stream.`,
`QUIC runs over UDP and provides reliability, congestion control and independent streams itself. TLS 1.3 is built in. QPACK compresses headers. Connection IDs let a connection survive a network change.`,
`\`\`\`
loss on stream A -> A waits for retransmission
                    B keeps delivering
\`\`\`
Setup combines transport and encryption handshakes. Resumption can send 0-RTT data, which an attacker may replay.`,
`A phone moving from Wi-Fi to mobile data can keep a connection when both ends support migration.`,
`A server announces HTTP/3 with Alt-Svc. The header only advertises it: a proxy or server must really serve QUIC on that port.
\`\`\`python
from fastapi import FastAPI
app = FastAPI()

@app.middleware("http")
async def advertise_h3(request, call_next):
    response = await call_next(request)
    response.headers["Alt-Svc"] = 'h3=":443"; ma=3600'
    return response
\`\`\``,
`Usually a CDN or edge proxy speaks HTTP/3 to users while internal traffic stays on HTTP/1.1 or HTTP/2.`,
`Forgetting to open UDP 443. Removing the TCP fallback. Accepting unsafe requests in 0-RTT.`,
`Better behaviour on lossy or changing networks, but more CPU use in some setups and less familiar tooling.`,
`Monitor protocol use and fallback rates. Allow only replay-safe requests in early data.`,
`Inspect a site in browser developer tools and find the protocol and Alt-Svc header.`,
`Answer before opening.`,
`HTTP/3 is HTTP over QUIC over UDP, with independent streams and built-in TLS.`],
[['UDP is unreliable. How is HTTP/3 reliable?','QUIC retransmits and orders data within each stream.'],['Why is 0-RTT risky for payments?','It can be replayed.']]);
