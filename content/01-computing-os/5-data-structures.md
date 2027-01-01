=== Data structures in practice/hash tables
## Module overview

A data structure is a way to organize information so particular operations can be performed efficiently. Backend code constantly chooses data structures: dictionaries for lookup, queues for work, trees for ordered access, heaps for priorities and database indexes for finding rows. The best choice depends on the operations the system needs, the size of the data and the cost of maintaining the structure.

## Foundation

An endpoint needs to check whether each requested ID already exists. Scanning a list for every ID gets slower as the list grows; a **hash table** uses a hash to choose a slot and finds a key in O(1) time on average. That makes it a natural fit for exact lookups and membership checks.

## Engineering detail

### Collisions and growth

Different keys can land on one slot. **Chaining** keeps a small list per slot. **Open addressing** probes other slots in the same array, which is cache-friendly but degrades sharply as it fills. The **load factor** (entries over slots) is kept bounded by resizing: allocate a bigger table and re-place entries. One insert occasionally costs O(n); averaged over many it stays O(1).

CPython's `dict` uses open addressing with a compact layout: a sparse index array pointing into a dense entry array. That is why iteration follows insertion order, which the language guarantees since Python 3.7. A `set` is a hash table of keys without values and with no ordering guarantee.

### Keys

Equal keys must have equal hashes, and a key's hash must not change while stored. Python refuses lists as keys for this reason. A custom class that defines `__eq__` must define a consistent `__hash__`.

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class CacheKey:
    tenant: int
    resource: str

cache = {CacheKey(1, "users"): ["ann"]}
print(CacheKey(1, "users") in cache)   # True
```
Putting the tenant in the key is also a security decision: leave it out and one customer can be served another's data.

### Worst case

If many keys collide, operations become O(n). An attacker who can predict the hash can send such keys in a JSON body or query string. Python randomises string and bytes hashing per process for this reason, so never store `hash()` values or use them to shard across processes. Use a defined hash such as SHA-256 for that. Integer hashes are not randomised.

### Sets in backends

Membership and set algebra replace nested loops:

```python
wanted = [1, 2, 3, 4]
existing = {2, 4}                      # ids returned by one query
missing = [i for i in wanted if i not in existing]
```
With a list as `existing`, each test scans it, and the whole operation becomes quadratic.

## Advanced practice

### Trade-offs

Hash tables cost memory for empty slots and per-entry overhead. They offer no range query or sorted traversal; use a tree or sorted structure (see [[Data structures in practice/trees and tries]]). For a handful of elements a list scan can be as fast. Distributing keys across servers with `hash % n` moves most keys when `n` changes; consistent or rendezvous hashing limits that movement.

### Mistakes

Using an unbounded dict as a cache. Modifying a dict while iterating it. Assuming O(1) is free: hashing a 1 MB string reads all of it, and a large resize can cause a latency blip.

### Experiment

Time `x in data` for a list and a set at 1,000, 100,000 and 1,000,000 elements with `timeit`. Then define a class whose `__hash__` returns 1, insert 5,000 instances into a set, and time it again.

## Module review prompts

1. Why is dictionary lookup described as average O(1), not guaranteed O(1) in every case?
?? Why is `hash(key) % workers` a poor way to route users across Python processes?
>> String hashes differ between processes, and changing the worker count remaps most keys.
?? Hash lookup is O(1). When is it not?
>> Under heavy collisions, and an individual insert may pay for a resize. Hashing and comparing the key also costs in proportion to its size.
@@ Python dict and set types | https://docs.python.org/3/library/stdtypes.html#mapping-types-dict
@@ Python __hash__ and randomisation | https://docs.python.org/3/reference/datamodel.html#object.__hash__

=== Data structures in practice/trees and tries
## Foundation

Sometimes a lookup needs more than an exact match: the next key, the newest rows for one user, or everything within a range. A **tree** organizes data hierarchically and keeps it in order, which makes those queries practical in a way that a hash table cannot.

## Engineering detail

### Search trees

In a binary search tree, smaller keys go left and larger right. Cost is proportional to height. Insert sorted data into a plain one and it degenerates into a linked list, O(n). **Balanced** trees (red-black, AVL) rearrange on updates to keep height O(log n). They support what hash tables cannot: minimum, maximum, next key, range scan.

### B-trees

Disk and memory are read in blocks, so a **B-tree** node holds many keys, often hundreds. Height stays very small: a few levels can index millions of rows. Database indexes are mostly B+tree variants with linked leaves, which makes ranges cheap. Composite indexes sort by the first column, then the next, so an index on `(user_id, created_at)` serves a user's recent rows but not a search by time alone as efficiently.

### Ordered data in Python

Python has no built-in balanced tree. `bisect` on a sorted list gives O(log n) search, but insertion shifts elements, O(n), though fast in practice for modest sizes.

```python
import bisect

times = [10, 20, 30, 40]
lo = bisect.bisect_left(times, 20)
hi = bisect.bisect_right(times, 35)
print(times[lo:hi])        # [20, 30]
```
For larger ordered, changing data, use a database, a Redis sorted set (built on a skip list and a hash table) or a maintained library.

### Tries

A **trie** stores strings by shared prefixes: each edge is a character or segment, and a path from the root spells a key. Lookup cost depends on key length, not the number of keys. A **radix tree** merges single-child chains to save space.

```python
END = object()

def add(trie, path, handler):
    node = trie
    for part in path.strip("/").split("/"):
        node = node.setdefault(part, {})
    node[END] = handler

def longest_prefix(trie, path):
    node, best = trie, None
    for part in path.strip("/").split("/"):
        if part not in node:
            break
        node = node[part]
        best = node.get(END, best)
    return best

routes = {}
add(routes, "/api", "gateway")
add(routes, "/api/users", "users")
print(longest_prefix(routes, "/api/users/42"))   # users
```
Longest-prefix matching is how IP routing chooses a route, and several HTTP routers use radix trees. Not all: Starlette, under FastAPI, checks routes in order, so declare `/users/me` before `/users/{id}`.

## Advanced practice

### Trade-offs

Trees keep order and give predictable logarithmic cost, but chase pointers, which caches dislike. Tries suit prefix queries and can use much memory with large alphabets. If you only need exact lookup, a hash table is simpler.

### Mistakes

Expecting `LIKE '%term%'` to use a B-tree. Recursing over user-supplied hierarchies without a depth limit or cycle check. Loading a category tree with one query per node; fetch it in one recursive query.

## Module review prompts

1. When would a tree be more appropriate than a hash table?
?? Why do database indexes prefer B-trees to binary trees?
>> High fan-out means few levels, and so few page reads, and matches block-sized I/O.
?? When is a trie better than a hash map?
>> When you need prefix or longest-prefix queries. A hash map finds only exact keys.
@@ PostgreSQL: B-tree indexes | https://www.postgresql.org/docs/18/btree.html
@@ Python bisect | https://docs.python.org/3/library/bisect.html
@@ Redis sorted sets | https://redis.io/docs/latest/develop/data-types/sorted-sets/
@@ PostgreSQL B-tree indexes | https://www.postgresql.org/docs/current/btree.html

=== Data structures in practice/heaps and queues
## Foundation

An incoming burst can arrive faster than workers can process it. A **queue** gives that work somewhere to wait, but its policy also shapes fairness, latency and what happens when the queue fills.

## Engineering detail

### FIFO queues

`collections.deque` adds and removes at both ends in O(1). A list's `pop(0)` shifts every element, O(n). Indexing the middle of a deque is slow, so it is not a general list.

A deque is not a complete work queue. Between threads use `queue.Queue` (blocking `get`, optional bound); between coroutines use `asyncio.Queue`, which is not thread-safe.

### Heaps

A **binary heap** is a tree stored in an array where each parent is no greater than its children. The minimum is at index 0; push and pop are O(log n); building one from n items is O(n). It is not sorted, only partially ordered.

```python
import heapq, itertools

counter = itertools.count()
jobs = []

def submit(priority, name):
    heapq.heappush(jobs, (priority, next(counter), name))

submit(5, "report"); submit(1, "password reset"); submit(5, "export")
while jobs:
    print(heapq.heappop(jobs)[2])   # password reset, report, export
```
The counter keeps equal priorities in arrival order and stops Python comparing payloads.

Heaps serve priority scheduling, "earliest timer next" (asyncio keeps its timers in one) and top-k: `heapq.nlargest(10, stream)` avoids sorting everything. Removing an arbitrary item is awkward; the usual approach marks it cancelled and skips it when popped.

### Bounded queues and backpressure

A queue absorbs bursts. It cannot fix a producer that is faster than its consumer on average: it grows until memory runs out, and every item waits longer.

```python
import asyncio

async def main():
    q = asyncio.Queue(maxsize=100)
    async def consume():
        while True:
            await q.get()
            await asyncio.sleep(0.01)
            q.task_done()
    worker = asyncio.create_task(consume())
    for i in range(300):
        await q.put(i)        # waits when full
    await q.join()
    worker.cancel()

asyncio.run(main())
```
When full, choose deliberately: block the producer, reject (HTTP 429 or 503), or drop. **Little's law**, items in system = arrival rate × time in system, gives a quick check: at 200 jobs/s, a backlog of 12,000 means about a minute of delay.

### In-process or external

An in-memory queue disappears on restart or deploy, and is per worker. Work that must happen belongs in a durable broker or database table, with acknowledgements and idempotent consumers, since delivery is usually at least once. FastAPI `BackgroundTasks` runs in the same process and gives no durability.

## Advanced practice

### Trade-offs and mistakes

Strict priority can starve low-priority work; age it or reserve capacity. FIFO is fair but serves requests whose clients have already given up, so attach deadlines and discard expired work. Monitor the **age** of the oldest item, not only depth.

## Module review prompts

1. Why is an in-memory queue not a durable job system?
?? Why is an unbounded queue in front of workers dangerous?
>> It hides overload while latency and memory grow, and loses everything when the process dies.
?? Why push a sequence number into a priority heap?
>> To break ties in arrival order and avoid comparing the job objects.
@@ Python heapq | https://docs.python.org/3/library/heapq.html
@@ Python collections.deque | https://docs.python.org/3/library/collections.html#collections.deque
@@ Python asyncio queues | https://docs.python.org/3/library/asyncio-queue.html
@@ Python collections | https://docs.python.org/3/library/collections.html
@@ Redis sorted sets | https://redis.io/docs/latest/develop/data-types/sorted-sets/

=== Data structures in practice/probabilistic structures
## Foundation

At a billion records, asking "have we seen this?" or counting unique visitors exactly can take more memory than the answer is worth. **Probabilistic structures** trade a controlled kind of uncertainty for a much smaller footprint.

## Engineering detail

### Bloom filter

A bit array and `k` hash functions. To add, set `k` bits. To query, check them: any zero means **definitely absent**; all ones means **probably present**. There are no false negatives for added items, and the plain form cannot delete.

For n items and false-positive rate p, you need about `-n·ln p / (ln 2)²` bits and `(m/n)·ln 2` hashes. Ten million items at 1% is about 96 million bits, near 12 MB, with 7 hashes, whatever the item length.

```python
import hashlib

class Bloom:
    def __init__(self, m, k):
        self.m, self.k, self.bits = m, k, bytearray((m + 7) // 8)
    def _positions(self, item):
        d = hashlib.sha256(item.encode()).digest()
        h1, h2 = int.from_bytes(d[:8], "big"), int.from_bytes(d[8:16], "big") | 1
        return ((h1 + i * h2) % self.m for i in range(self.k))
    def add(self, item):
        for p in self._positions(item):
            self.bits[p // 8] |= 1 << (p % 8)
    def __contains__(self, item):
        return all(self.bits[p // 8] >> (p % 8) & 1 for p in self._positions(item))

seen = Bloom(96_000, 7)
for i in range(10_000):
    seen.add(f"user{i}")
false_hits = sum(f"other{i}" in seen for i in range(10_000))
print("user5" in seen, false_hits / 10_000)   # True, about 0.01
```
The typical use is guarding an expensive lookup: storage engines built on log-structured merge trees check a filter before reading a file.

### HyperLogLog

Estimates the **number of distinct** elements. Intuition: among random hashes, seeing a very long run of leading zeros suggests many distinct values; it averages this over many registers. Redis implements it in at most about 12 KB per key with a standard error near 0.81%:

```
PFADD visitors:2027-01-01 alice bob alice
PFCOUNT visitors:2027-01-01
```
Sketches can be merged, so daily sets give weekly uniques without double counting. You cannot list members or ask whether one is present.

### Count-min sketch

A small grid of counters that estimates **how often** each item occurred. Collisions only add, so with non-negative updates it never underestimates. Useful for spotting heavy hitters and hot keys; poor for rare items, whose error can exceed their true count.

### When not to use them

Never let a "probably yes" make an irreversible or security decision alone. A filter saying a username "may exist" needs a confirming database query. If exact data fits comfortably, use a set. A filter filled past its design capacity becomes steadily useless, so monitor the count and plan rebuilds.

## Advanced practice

### Experiment

Insert 20,000 and 40,000 items into the filter above and record the false-positive rate. Explain the curve.
?? A Bloom filter says an email is not registered. Can you trust it?
>> Yes, provided every registered email was added and the bits are intact. "Present" answers need confirmation.
?? Which structure for unique daily visitors across billions of events?
>> HyperLogLog, if an approximate count with no membership list is acceptable.
@@ Redis: Bloom filter | https://redis.io/docs/latest/develop/data-types/probabilistic/bloom-filter/
@@ Redis: HyperLogLog | https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/
@@ Redis: count-min sketch | https://redis.io/docs/latest/develop/data-types/probabilistic/count-min-sketch/

=== Data structures in practice/complexity analysis
## Foundation

An endpoint can feel instant with 20 records and time out with 20,000. **Complexity analysis** helps explain why: it describes how the work grows with the input. Big-O notation gives us a way to talk about that growth—O(1), O(log n), O(n), O(n log n) or O(n²)—without promising an exact running time for one particular request.

Be clear about which case you mean. **Worst**, **average** and **amortized** differ: a dynamic array append is occasionally O(n) when it reallocates, yet O(1) amortized because capacity grows geometrically.

## Engineering detail

### Arrays and linked lists

| Operation | Dynamic array (Python list) | Linked list |
|---|---|---|
| Read by index | O(1) | O(n) |
| Append at end | Amortized O(1) | O(1) with a tail pointer |
| Insert at front | O(n) | O(1) |
| Insert after a known node | O(n) | O(1) |

A Python list is a contiguous array of references. Arrays usually beat linked lists even where the table looks close, because contiguous memory suits CPU caches and a linked list follows a pointer per step. Linked structures earn their place when you already hold the node: an **LRU cache** is a hash map plus a doubly linked list, giving O(1) lookup and reordering.

### Hidden loops

```python
from collections import defaultdict

user_ids = [1, 2]
orders = [{"user_id": 1}, {"user_id": 2}, {"user_id": 1}]

# O(n*m): scans all orders for every user
result = {u: [o for o in orders if o["user_id"] == u] for u in user_ids}

# O(n+m): one pass to group
by_user = defaultdict(list)
for o in orders:
    by_user[o["user_id"]].append(o)
```
`in` on a list, `list.index`, and `insert(0, x)` are all linear. Calling them inside a loop is quadratic. So is building a large string or bytes by repeated concatenation in the general case; collect parts and `join`.

### The units that matter in backends

Counting operations is not enough. A loop doing one database query per item is "O(n)" and far worse than an O(n log n) in-memory sort, because each step costs a network round trip. This is the **N+1 problem**. Count queries, round trips and bytes as well as CPU steps.

Name all the variables: work per request times request rate, users × permissions, page size × nesting.

### Limits of the analysis

Constants matter at realistic sizes. Quadratic code over 20 items is fine. The risk is that a client controls n, which makes complexity a security property: cap page sizes, payload length and nesting depth. Some regular expressions backtrack catastrophically, exponential on crafted input.

## Advanced practice

### Measure as well

```python
import timeit

for n in (1_000, 10_000, 100_000):
    data, s = list(range(n)), set(range(n))
    a = timeit.timeit(lambda: -1 in data, number=1000)
    b = timeit.timeit(lambda: -1 in s, number=1000)
    print(n, f"list {a:.4f}s  set {b:.4f}s")
```
Growth is visible in the ratio between rows. Then profile real requests before optimizing: `python -m cProfile`, or `py-spy record` on a running process.

### Trade-offs

Faster algorithms often spend memory (indexes, caches) and add maintenance: every index slows writes, every cache must be invalidated. Choose the simplest structure that stays acceptable at the largest n you intend to support, and write that number down.

## Module review prompts

1. Why is a list membership check O(n)?
2. Why can a dynamic-array append occasionally cost O(n)?
3. Why can an endpoint with O(n) application code still be slow because of N+1 queries?
?? An endpoint is fast in development and times out in production. The code has a nested loop. Why only now?
>> Quadratic growth is negligible with small data and dominates as n grows.
?? Why is append amortized O(1)?
>> Resizes are rare and grow capacity proportionally, so their total cost spread over all appends is constant per append.
@@ Python time complexity (wiki) | https://wiki.python.org/moin/TimeComplexity
@@ Introduction to Algorithms (CLRS) | https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
