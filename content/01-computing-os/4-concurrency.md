=== Concurrency/mutexes and semaphores
## Module overview

Backend systems handle overlapping work. Multiple requests can read and update the same data, workers can consume the same queue, and asynchronous tasks can interleave around I/O. Concurrency is not just a way to serve more requests; it introduces correctness problems that must be understood and controlled.

## Foundation

Two requests can arrive at nearly the same time and both try to update the same balance. A mutex makes the critical part of that work happen one task at a time; a semaphore solves a related but different problem by limiting how many tasks use a resource at once. **Concurrency** means tasks are in progress over overlapping periods; **parallelism** means they actually run at the same instant. An event loop is concurrent without being parallel, and code that must not interleave is a **critical section**.

## Engineering detail

### Mutex

A mutual-exclusion lock admits one holder at a time. Acquiring a held lock waits; releasing lets another proceed.

```python
import threading

balance = 100
lock = threading.Lock()

def withdraw(amount):
    global balance
    with lock:                   # released even on exception
        if balance >= amount:    # check and act are one unit
            balance -= amount
            return True
        return False
```
The lock protects nothing by itself. It works only if **every** access to that state takes the same lock, including reads that must be consistent.

Underneath, an uncontended lock is typically one atomic instruction in user space. Under contention, Linux implementations use the **futex** system call to sleep and wake threads. Cheap when free; costly when fought over.

A mutex has an owner. `threading.RLock` lets the owner acquire it again; plain `Lock` deadlocks if you try. Needing reentrancy often signals unclear boundaries. A **condition variable** goes with a lock when a thread must wait for a state to become true; always re-check the condition in a loop (`wait_for` does this).

### Semaphore

A semaphore holds a count of permits. `acquire` takes one, waiting at zero; `release` returns one. It limits **how many**, not who: any thread may release. That makes it the tool for bounding concurrency.

```python
import asyncio

async def main():
    gate = asyncio.Semaphore(3)
    async def call(i):
        async with gate:
            await asyncio.sleep(0.2)   # stands in for a downstream call
            print(i)
    await asyncio.gather(*(call(i) for i in range(10)))

asyncio.run(main())
```
A database connection pool is a semaphore with objects attached.

### Keep them apart

`threading` locks block a thread. `asyncio` locks suspend a coroutine and are **not** thread-safe. Using `threading.Lock` in a coroutine and awaiting while holding it can freeze the loop: another coroutine blocks the only thread trying to acquire it.

### Scope

Both work within one process. Four workers, or three hosts, each have their own lock. Cross-process invariants belong in the shared store: a database transaction, constraint or row lock. Distributed locks need leases, and a paused holder can outlive its lease, so the protected resource needs a way to reject stale holders (a fencing token).

## Advanced practice

### Trade-offs

One coarse lock is easy to verify and limits parallelism. Many fine locks scale and invite deadlocks. Holding a lock across network I/O turns a slow dependency into a queue for everyone. Often better: do not share (one owner task fed by a queue) or share immutable data.

### Experiment

Remove the lock, add `time.sleep(0.001)` between the check and the subtraction, and run 50 threads withdrawing 10 each. Record the final balance, restore the lock and repeat.

## Module review prompts

1. Why does a process-local lock not protect a database row from another worker?
2. What is the difference between a mutex and a semaphore?
?? How does a semaphore with one permit differ from a mutex?
>> It has no ownership: another thread can release it, so misuse is not detected the same way. Use a lock for mutual exclusion.
?? Your lock works in tests but not with 4 workers. Why?
>> Each worker process has a separate lock and separate memory.
@@ Python threading | https://docs.python.org/3/library/threading.html
@@ Python asyncio synchronization primitives | https://docs.python.org/3/library/asyncio-sync.html
@@ futex(2) | https://man7.org/linux/man-pages/man2/futex.2.html

=== Concurrency/atomics
## Foundation

Suppose two workers increment the same request counter. Each can read the old value before either writes the new one, so one increment disappears. An **atomic** operation prevents other threads from seeing a change halfway through; the familiar `count += 1` is not necessarily one atomic operation.

## Engineering detail

### Hardware support

CPUs provide atomic read-modify-write instructions: fetch-and-add, exchange and **compare-and-swap** (CAS), or an equivalent load-linked/store-conditional pair. CAS writes a new value only if the current one equals an expected one:

```
loop:
    old = load(x)
    new = f(old)
    if compare_and_swap(x, old, new): done
    else: retry
```
This is optimistic: do the work, publish only if nothing changed. It is the base of many locks and of [[Concurrency/lock-free structures]].

An atomic does not by itself explain what other memory becomes visible. That is ordering, covered in [[Concurrency/memory models]].

### In real languages

Go (`sync/atomic`), Java (`AtomicLong`), C++ (`std::atomic`) and Rust expose them. Python offers no general atomic integer. Some operations on built-ins happen to be indivisible in CPython, but that is an implementation detail and breaks down the moment logic spans two of them. Use a lock.

```go
var requests atomic.Int64
requests.Add(1)   // safe from many goroutines
```

### The same idea at system level

Backend code uses atomic operations mostly through shared stores:

```
-- one statement, so concurrent buyers cannot oversell
UPDATE products SET stock = stock - 1
WHERE id = 7 AND stock > 0;
```
Check the affected row count. Redis `INCR` and `SET key value NX` are atomic commands. A version column with `WHERE version = ?` is CAS against a database. Reading a value into the application, changing it and writing it back is not.

### Limits

One atomic protects one location. If an invariant spans two, such as "debits equal credits", two atomics expose the state in between. Use a lock or a transaction.

The **ABA problem**: CAS sees value A and succeeds, although it changed to B and back meanwhile. It matters mostly for pointers and reused memory; a version counter or tagged pointer detects it.

### Performance

Atomics avoid sleeping but are not free. The cache line holding the variable must be owned exclusively by the writing core, so a counter hammered by 64 cores bounces between them. Per-thread or per-shard counters summed on read scale better. **False sharing** is the same cost when unrelated variables happen to share a line.

## Advanced practice

### Mistakes

Combining two atomic calls and assuming the pair is atomic (`if x.load() > 0: x.add(-1)`). Relying on the GIL for `+=`. Building a custom lock from CAS where the standard one is better tested.

### Reason it through

Two threads run the CAS loop to add 5 and 10 to 100. Write an interleaving where one CAS fails, and show the final value is 115. Then write the broken load/store version and find the interleaving that yields 105 or 110.
?? Is a `get` followed by a `set`, each atomic, safe for incrementing a Redis counter?
>> No. Another client can write between them. Use INCR, a transaction with WATCH, or a script.
?? What does a failed CAS tell you?
>> The value changed since you read it. Recompute from the new value and retry.
@@ Go sync/atomic | https://pkg.go.dev/sync/atomic
@@ Redis INCR | https://redis.io/docs/latest/commands/incr/
@@ Python: thread safety guarantees and free threading | https://docs.python.org/3/howto/free-threading-python.html

=== Concurrency/memory models
## Foundation

Two threads can each write one variable and then read the other's, yet both reads may still see the old values. A **memory model** explains which values threads are allowed to observe, even when the source code looks ordered from top to bottom.

## Engineering detail

### Why order is not what you wrote

Compilers keep values in registers and reorder independent operations. CPUs execute out of order and queue writes in **store buffers** before other cores can see them. Each is invisible to a single thread and visible to others.

Start with `x = y = 0`:

| Thread 1 | Thread 2 |
|---|---|
| x = 1 | y = 1 |
| r1 = y | r2 = x |

Intuition says at least one of `r1`, `r2` must be 1. Both can be 0, even on x86, because each store may still sit in its core's buffer when the other core reads. ARM processors permit more reorderings than x86, so code can pass for years on one and fail on the other.

### Happens-before

Languages give a guarantee in terms of **happens-before**. If a write happens-before a read, the read sees it (or a later one). The relation comes from program order within a thread plus synchronization: releasing a lock happens-before a later acquire of it; starting a thread happens-before its first action; its last action happens-before a successful join; sending on a channel happens-before the matching receive.

Two accesses to one location, at least one a write, with no happens-before order between them, are a **data race**. In C and C++ that is undefined behaviour. Java and Go define more, but not enough to reason comfortably.

### Publishing data

```go
var data string
var ready atomic.Bool

// writer
data = "config"
ready.Store(true)

// reader
if ready.Load() {
    fmt.Println(data)   // guaranteed to see "config"
}
```
With a plain `bool` the reader might see `ready` true and `data` empty, or loop forever on a cached value.

C++ lets you choose orderings: **release** on the store and **acquire** on the load give this publication guarantee; **sequentially consistent** adds one global order; **relaxed** gives atomicity alone. Use the default until measurement and expertise say otherwise.

### Names that mislead

`volatile` in Java and C# provides ordering and visibility. In C and C++ it does not make threads safe; it is for things like memory-mapped hardware. Neither makes `counter++` atomic. The "memory model" here also has nothing to do with stack and heap layout.

### Python

Python does not specify a formal memory model comparable to Java's or Go's. The GIL has hidden many effects in CPython, but free-threaded builds run threads in parallel. Write to the documented primitives: `Lock`, `Event`, `queue.Queue`, `Thread.join`. They synchronize. Unsynchronized flags that "work" are relying on an implementation.

### Backend relevance

Lazy singletons, double-checked locking, stop flags and hand-built caches in Go, Java, C++ or Rust unsafe code are where this bites. The same shape appears between services as replica lag: a reader sees a notification before the data it refers to is visible.

### Practical rule

Share immutable data, pass ownership through queues, or guard with one lock. Reach for ordering subtleties only in low-level libraries, and test with race detectors (`go test -race`, ThreadSanitizer). They find races in the executions they observe, not all possible ones.
?? A worker loops `while not stop:` on a plain shared boolean in C++. What can go wrong?
>> It is a data race. The compiler may read the flag once and loop forever. Use std::atomic<bool>.
?? Do tests passing on x86 prove the synchronization is right?
>> No. The compiler or a weaker architecture may produce other orderings.
@@ The Go memory model | https://go.dev/ref/mem
@@ Linux kernel memory barriers | https://docs.kernel.org/core-api/wrappers/memory-barriers.html
@@ C++ std::memory_order | https://en.cppreference.com/w/cpp/atomic/memory_order

=== Concurrency/deadlocks and livelocks
## Foundation

Imagine ten requests each holding a database connection while waiting for another one, in a pool of ten. No request can move forward, even though no CPU is busy. That is a **deadlock**; a **livelock** keeps retrying without progress, while **starvation** leaves one task waiting as others continue.

## Engineering detail

### Four conditions

Deadlock needs all of: mutual exclusion, holding one resource while waiting for another, no forced removal, and a circular wait. Break any one and it cannot happen.

```python
import threading, time

a, b = threading.Lock(), threading.Lock()

def task(first, second, name):
    with first:
        time.sleep(0.1)
        if not second.acquire(timeout=1):
            print(name, "would have deadlocked")
            return
        second.release()

t1 = threading.Thread(target=task, args=(a, b, "t1"))
t2 = threading.Thread(target=task, args=(b, a, "t2"))
t1.start(); t2.start(); t1.join(); t2.join()
```
The timeout lets the demonstration end. Fix it properly by giving both threads the same order. For two accounts, lock the lower ID first, whatever the direction of the transfer.

### Deadlocks without mutexes

Anything finite that can be held and waited for qualifies.

- **Pool exhaustion.** Each request holds one database connection and asks for a second (a helper that opens its own session). With pool size 10 and 10 concurrent requests, all wait forever.
- **Thread pool self-dependency.** A pool task submits another to the same pool and blocks on the result while every worker does likewise.
- **Pipes.** A parent waits for a child to exit while the child blocks writing to a full pipe the parent is not reading. `subprocess.communicate()` avoids this.
- **Databases.** Transactions updating rows in opposite orders. The database detects the cycle and aborts one; retry the whole transaction.
- **asyncio.** Two coroutines and two locks in opposite order, or a task awaiting an item that only it would produce.

### Livelock

Two clients detect a conflict, both wait exactly 100 ms, and both retry, forever. Randomised exponential backoff (**jitter**) breaks the symmetry. A message that always fails and is redelivered immediately is the queue version: cap attempts and dead-letter it.

### Prevention

Define a lock order. Hold as little as possible, and never call unknown code while holding a lock. Prefer acquiring everything at once. Put timeouts on waits so that a deadlock becomes an error you can see. A timeout is detection, not a fix, and the code must release what it holds and leave state consistent.

## Advanced practice

### Diagnosis

Deadlock usually looks like a hang with low CPU; livelock, like high CPU or constant retries with no completed work.

```
py-spy dump --pid <pid>          # Python stacks of all threads
```
Two stacks each waiting at a lock acquisition, held by the other, is the signature. Take two dumps some seconds apart to distinguish stuck from slow. asyncio tasks waiting do not appear as thread stacks; inspect them with `Task.print_stack()` or, on Python 3.14+, `python -m asyncio pstree <pid>`.

## Module review prompts

1. Explain deadlock using two locks.
?? How does a connection pool deadlock when no code uses locks?
>> Requests hold one connection while waiting for another, and all connections are held by waiters.
?? Why add jitter to retries?
>> So competing callers do not retry in synchrony and collide again.
@@ Python threading, Lock.acquire timeout | https://docs.python.org/3/library/threading.html#lock-objects
@@ PostgreSQL: deadlocks | https://www.postgresql.org/docs/18/explicit-locking.html#LOCKING-DEADLOCKS
@@ Python asyncio call graph introspection | https://docs.python.org/3/library/asyncio-graph.html
@@ PostgreSQL explicit locking | https://www.postgresql.org/docs/current/explicit-locking.html

=== Concurrency/race conditions
## Foundation

Two requests try to reserve the last seat. Both check that one remains, then both proceed. If the result depends on which operation happens first, the code has a **race condition**. A **data race** is narrower: unsynchronized access to the same memory, with at least one write.

## Engineering detail

### Two shapes

**Read-modify-write:** two tasks read 5, both write 6, one update is lost.

**Check-then-act:** "if the username is free, create it". Two requests both find it free.

Both assume that what was true a moment ago is still true.

### It does not require threads

```python
import asyncio

stock, sold = 1, 0

async def buy():
    global stock, sold
    if stock > 0:
        await asyncio.sleep(0)     # stands in for a database or payment call
        stock -= 1
        sold += 1

async def main():
    await asyncio.gather(buy(), buy())
    print(stock, sold)             # -1 2

asyncio.run(main())
```
One thread, and stock went negative, because another coroutine ran at the `await`. Between awaits, coroutines on one loop are not interleaved; across an await, anything can change. Put an `asyncio.Lock` around check and act and the output is `0 1`.

### The GIL does not help

The GIL keeps CPython's internal structures consistent. It can switch between the bytecodes that make up your operation. That a test never fails shows the window is small, not absent.

### Fix it where the state lives

With several processes, the shared state is usually a database, so the guarantee must be there:

| Problem | Remedy |
|---|---|
| Duplicate username | `UNIQUE` constraint, handle the violation |
| Overselling | Conditional `UPDATE ... WHERE stock > 0` |
| Edit overwrites edit | Version column, reject stale writes |
| Multi-row rule | Row locks or serializable transaction with retry |
| Same payment twice | Idempotency key with a unique constraint |

The same pattern appears in filesystems: checking a path then opening it (time-of-check to time-of-use) can be exploited by swapping the file between. Open with `O_CREAT | O_EXCL` (Python mode `"x"`) and handle failure.

### Thread safety

A function or object is thread-safe if it behaves correctly when used from several threads as documented. It is not compositional: a thread-safe dictionary does not make `if key not in d: d[key] = build()` atomic. Objects such as database sessions are often explicitly not safe to share; give each request its own.

## Advanced practice

### Finding races

Read for shared mutable state, then for gaps: an `await`, I/O or lock release between a decision and its effect. Reproduce by widening the window with a sleep or a barrier, or by firing concurrent requests in a test. Logging can hide a race by changing timing.

### Trade-offs

Constraints and atomic updates are cheap and robust. Locks serialize and must cover all paths. Optimistic checks perform well until conflicts are common, then retries waste work.

### Exercise

Write a FastAPI endpoint that reserves the last seat using an in-memory counter and an awaited delay. Break it with 50 concurrent requests, fix it with a lock, then start two workers and explain why it breaks again.

## Module review prompts

1. Can single-threaded asyncio code have race conditions? Explain.
2. Why is a unique constraint safer than checking for a duplicate in application code first?
?? Can single-threaded asyncio code have race conditions?
>> Yes. State can change at any suspension point between reading it and acting on it.
?? Why is a unique constraint better than checking first in application code?
>> The database enforces it atomically for every writer, including other processes.
@@ Python: developing with asyncio | https://docs.python.org/3/library/asyncio-dev.html
@@ PostgreSQL: unique constraints | https://www.postgresql.org/docs/18/ddl-constraints.html
@@ open(2), O_EXCL | https://man7.org/linux/man-pages/man2/open.2.html
@@ PostgreSQL constraints | https://www.postgresql.org/docs/current/ddl-constraints.html

=== Concurrency/lock-free structures
## Foundation

Most application code is easier to reason about with a lock. A **lock-free** structure makes a different promise: even if one thread pauses, some other thread can still finish an operation. That promise is about progress, not speed, and it makes memory management more complicated.

| Guarantee | Meaning |
|---|---|
| Obstruction-free | A thread finishes if it runs alone long enough |
| Lock-free | Some thread always finishes |
| Wait-free | Every thread finishes in bounded steps |

"Uses no mutex" is not the definition. Code that spins until another thread sets a flag has a lock in all but name.

## Engineering detail

### A stack with CAS

```
push(node):
    loop:
        top = load(head)
        node.next = top
        if CAS(head, top, node): return
```
If another push or pop changed `head`, the CAS fails and this thread retries. A failure means someone else succeeded, which is the progress guarantee. Individual threads can still starve.

### Where the difficulty is

**Pop** reads `top.next` and then swaps. Meanwhile another thread may pop `top`, free it, and the allocator may reuse the address. The CAS can then succeed on a stale assumption (ABA), or the read touches freed memory. Safe **memory reclamation** needs a scheme: garbage collection, hazard pointers, epochs, or RCU, which the Linux kernel uses heavily to let readers proceed without locks while old versions are freed later.

Correctness also depends on memory ordering (see [[Concurrency/memory models]]). These structures are hard to write and harder to test.

### Where you meet them

You mostly use them indirectly: concurrent queues and maps in runtimes, allocator and logger internals, the single-producer single-consumer **ring buffer**, and the submission and completion rings of io_uring. The ring buffer is the approachable case: the producer alone advances the tail, the consumer alone advances the head, and release/acquire ordering publishes the slots.

### Performance claims

Lock-free is a progress property, not a speed property. Under heavy contention, CAS retries waste CPU and bounce cache lines. A well-designed mutex held briefly can win. Its real advantages are tolerance of preempted or stalled threads and use where sleeping is not allowed, such as signal handlers or interrupt contexts.

### Backend guidance

In Python, `queue.Queue` and `collections.deque` cover most needs; `queue.Queue` uses locks and that is fine. In Java or Go, use the standard concurrent collections. Writing your own needs a measured bottleneck, a proven published algorithm, and race-checking tools.

The idea scales up usefully: optimistic concurrency in a database (`UPDATE ... WHERE version = ?`) retries on conflict exactly like a CAS loop, with the same weakness under heavy contention.

## Advanced practice

### Reason it through

Head points to A, then B. Thread 1 reads `top = A`, `next = B` and pauses. Thread 2 pops A, pops B, frees B, and pushes A back. What does Thread 1's CAS do, and what is `head` afterwards?

## Module review prompts

1. Why does “lock-free” not necessarily mean “faster”?
?? What happens in Thread 1 above?
>> The CAS succeeds because head equals A again, and head is set to the freed node B: the ABA problem.
?? Is a lock-free queue necessarily faster than a locked one?
>> No. The guarantee concerns progress. Speed depends on contention, cache behaviour and implementation.
@@ Linux kernel: What is RCU? | https://docs.kernel.org/RCU/whatisRCU.html
@@ Linux kernel: circular buffers | https://docs.kernel.org/core-api/circular-buffers.html
