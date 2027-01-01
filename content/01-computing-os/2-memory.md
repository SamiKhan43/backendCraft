=== Memory/stack and heap
## Module overview

Every running backend service needs memory for code, objects, request data, caches, connection state and runtime bookkeeping. Understanding memory means understanding more than “how much RAM is free.” The operating system and language runtime manage memory at several different layers.

## Foundation

Some values are needed only while a function runs; others must remain available after that function returns. That difference in lifetime is a useful way to think about the stack and heap: each thread has a stack tied to its function calls, while the heap holds objects with more independent lifetimes.

## Engineering detail

### The stack

Each thread has its own stack. A function call pushes a **frame** holding the return address, saved registers and local data; returning pops it. Allocation is just moving the stack pointer, so it is very cheap, and lifetime follows call nesting exactly. Nothing that must outlive the function can live there.

The stack is finite. On Linux the main thread's limit is commonly 8 MiB (`ulimit -s`), and new pthreads typically take their default size from the same limit. That is reserved address space; physical pages are only used as the stack grows. A guard region below it turns overflow into a segmentation fault.

### The heap

The heap holds objects whose lifetime does not follow the call structure. Code asks an allocator for a block and releases it later, explicitly (C, Rust's ownership) or through a garbage collector or reference counting (Java, Go, Python). The allocator must track free blocks and coordinate between threads, so it costs more than the stack and can fragment. See [[Memory/allocation]].

### In Python

Python objects live on the heap, including small integers and everything you would call a "local variable". The local name is a reference held in the frame; the object is elsewhere.

```python
def add_item(items):
    items.append(1)    # mutates the shared object
    items = []         # rebinds the local name only

data = []
add_item(data)
print(data)            # [1]
```

Python also limits recursion depth (1000 by default) and raises `RecursionError` before the native stack usually overflows. Raising the limit a lot can turn that exception into a crash.

Go and Java compilers decide placement through **escape analysis**: a value that does not escape a function may stay on the stack. "Objects go on the heap" is a rule about particular languages, not about computers.

### Backend relevance

- A thousand threads do not cost 8 GiB of RAM, but each has real touched stack pages plus kernel memory, and reserved address space matters under strict limits.
- Recursive processing of client-supplied nested data (deep JSON, comment trees) lets a client choose your recursion depth. Bound the depth or use an explicit stack.
- A suspended coroutine's frame is kept on the heap. Thousands of pending requests retain every object their locals reference, so a large response body held across a slow `await` stays alive.

## Advanced practice

### Trade-offs

Explicit stacks or queues replace recursion when depth is unbounded, at some cost in readability. Keeping large buffers short-lived matters more for memory use than where they are technically placed.

### Experiment

Recurse until `RecursionError` and read the traceback. Then start 500 idle threads (each `threading.Event().wait()`), and compare `VmSize` and `VmRSS` in `/proc/<pid>/status` before and after. The two grow very differently.

## Module review prompts

1. What is the difference between stack and heap lifetime?
?? Why can't a function return a pointer to one of its C local variables?
>> The frame is released on return. The address will be reused by later calls, so the pointer dangles.
?? 1,000 threads have 8 MiB stacks. Is 8 GiB of RAM used?
>> No. The space is reserved virtually; only touched pages get physical memory. Each thread still has a non-zero cost.
@@ pthread_create(3), default stack size | https://man7.org/linux/man-pages/man3/pthread_create.3.html
@@ Python sys.setrecursionlimit | https://docs.python.org/3/library/sys.html#sys.setrecursionlimit

=== Memory/virtual memory
## Foundation

Two processes can use the same numeric address without referring to the same place in RAM. Each process sees its own **virtual address space**, and the CPU translates those addresses to physical memory using tables maintained by the kernel.

This gives isolation (a process cannot name another's memory unless the kernel maps it), lets programs see contiguous space built from scattered physical pages, and lets the kernel promise more memory than it has handed out.

## Engineering detail

### Pages and translation

Memory is managed in **pages**, 4 KiB on x86-64 (some ARM systems use 16 or 64 KiB). A multi-level **page table** maps virtual pages to physical frames, with permission bits: readable, writable, executable. Walking it takes several memory reads, so the CPU caches translations in the **TLB**. Programs with scattered access over large memory miss the TLB often; huge pages (2 MiB) make each entry cover more, at the price of coarser allocation.

### The address space

The kernel records which ranges are valid as **mappings**, each backed by a file or by nothing ("anonymous").

```
high   stack (grows down)
       shared libraries, mmap'd files
       anonymous mappings (large allocations, thread stacks)
       heap (brk)
       data and bss
low    program code
```
Layout is randomised on each run (ASLR). Read a real one with `cat /proc/self/maps`.

### Mapping is not using

`mmap` creates a promise, not memory. Physical frames are assigned on first touch, via a page fault (see [[Memory/paging and page cache]]). Copy-on-write after `fork` works the same way: pages are shared until written.

```python
import mmap

def show(label):
    with open("/proc/self/status") as f:
        print(label, " ".join(l.strip() for l in f if l.startswith(("VmSize", "VmRSS"))))

show("start ")
m = mmap.mmap(-1, 512 * 1024 * 1024, flags=mmap.MAP_PRIVATE | mmap.MAP_ANONYMOUS)
show("mapped")
for off in range(0, len(m), mmap.PAGESIZE):
    m[off] = 1
show("touched")
```
`VmSize` jumps at the second line; `VmRSS` only after the loop.

### Reading the numbers

| Metric | Counts | Trap |
|---|---|---|
| VSZ / VmSize | All mapped address space | Often huge and harmless |
| RSS | Resident pages | Shared pages counted in every process |
| PSS | Resident, shared pages divided among users | Slower to read (`smaps_rollup`) |

Summing RSS across pre-forked workers overstates real use. Use PSS.

### Backend relevance

Memory limits and dashboards are about resident and charged pages, not address space. Pre-forking an application shares pages until they are written. In CPython, reference counts live inside objects, so merely *using* an inherited object writes to its page and copies it; sharing decays over time. `gc.freeze()` before forking can reduce the damage caused by the cycle collector, but not by reference counting.

Linux **overcommits** by default: allocation can succeed although memory is not there, and the failure comes later as an OOM kill rather than a null pointer or `MemoryError`. The policy is set by `vm.overcommit_memory`.

## Advanced practice

### Mistakes and trade-offs

Alerting on VSZ produces noise. Assuming `del` on a huge object immediately shrinks RSS ignores the allocator. `mmap` of a file avoids copying and loads lazily, but turns I/O errors and latency into faults in the middle of ordinary memory access, which in an event loop blocks everything.

### Investigate

For a running server with several workers, compare the sum of `Rss` with the sum of `Pss` from `/proc/<pid>/smaps_rollup`. Send load and compare again.

## Module review prompts

1. Why can two processes use the same virtual address without sharing the same data?
?? A process shows 20 GB virtual and 200 MB resident on an 8 GB host. Is that a problem?
>> Not by itself. Virtual size counts reservations and mappings; resident pages are what occupy RAM.
?? Why do forked Python workers gradually stop sharing memory?
>> Writes trigger copy-on-write, and reference count updates are writes, even when your code only reads the object.
@@ Linux kernel: memory management concepts | https://docs.kernel.org/admin-guide/mm/concepts.html
@@ mmap(2) | https://man7.org/linux/man-pages/man2/mmap.2.html
@@ Linux kernel: overcommit accounting | https://docs.kernel.org/mm/overcommit-accounting.html

=== Memory/paging and page cache
## Foundation

Memory is mapped and loaded a page at a time as a program needs it; this is **paging**. Read a file once and the next read is often much faster, while Linux may report that very little memory is free. The **page cache** explains why: the kernel uses otherwise idle RAM to keep file contents nearby. It shares physical memory with the pages used by running programs, so the two compete when memory is tight.

## Engineering detail

### Page faults

When the CPU touches a virtual address with no usable translation, it traps into the kernel.

- **Minor fault:** no disk read is needed. A fresh zeroed page, a copy-on-write copy, or a file page already cached.
- **Major fault:** the data must be read from storage, whether a file page or a swapped-out page. The thread sleeps for the duration.
- **Invalid access:** no mapping permits it, and the process receives `SIGSEGV`.

A major fault is invisible blocking I/O. No `read` appears in your code, but the thread stops.

### The page cache

A `read` copies from the cache into your buffer, loading from disk first on a miss. The kernel reads ahead on sequential access. A `write` usually copies into the cache, marks the page **dirty** and returns; writeback happens later (see [[I/O/fsync and durability]]). So a second read of a file is typically far faster than the first, and "free" memory on a healthy server is low because idle RAM holds cache.

Use the `available` column of `free -h`, not `free`: it estimates what can be reclaimed for new work.

### Reclaim and swap

Under pressure the kernel reclaims pages. Clean file pages can simply be dropped. Dirty ones must be written first. **Anonymous** pages (heap, stacks) have no file behind them and can only go to swap, if there is any.

When the **working set**, the pages actively in use, no longer fits, the system repeatedly evicts pages it needs again at once. That is **thrashing**: CPU looks idle, I/O is busy, latency explodes. It can happen with no swap too, because program code is file-backed and can be evicted and re-read.

### Backend relevance

Databases, search engines and static file servers depend heavily on caching. PostgreSQL has its own buffer cache and also benefits from the page cache. A nightly job that reads a huge file can push hot pages out and make the next requests slow. In containers, page cache created by a cgroup is charged to it, so memory usage near the limit is not automatically a leak; check `anon` against `file` in `memory.stat`.

### Observe

```
dd if=/dev/urandom of=/tmp/big bs=1M count=1024
# as root, on a test machine only:
sync; echo 1 > /proc/sys/vm/drop_caches
time cat /tmp/big > /dev/null     # cold
time cat /tmp/big > /dev/null     # cached
```
Then watch `vmstat 1` (`si`/`so` are swap in and out), `ps -o min_flt,maj_flt,cmd -p <pid>`, and pressure stall information:

```
cat /proc/pressure/memory
```
`some` is the share of time at least one task stalled for memory; `full` is when all non-idle tasks did. It is a better alarm than percentage used.

## Advanced practice

### Trade-offs and mistakes

Swap lets cold anonymous pages leave RAM but makes latency unpredictable once active pages follow. Neither "always disable swap" nor "swap solves OOM" is right. `O_DIRECT` bypasses the cache and suits software that manages its own; for ordinary applications it usually hurts. Benchmarking file reads without knowing whether the cache was cold gives meaningless numbers.

## Module review prompts

1. What is the difference between a minor and major page fault?
2. Why is MemAvailable usually more useful than the raw free figure?
?? Free memory is 2% but available is 60%. Should you add RAM?
>> Not for that reason. Most of the memory is reclaimable cache.
?? Latency rises, CPU is idle, and major faults and disk reads are high. What is happening?
>> The working set does not fit: pages are being evicted and read back. Reduce memory use or add memory.
@@ Linux kernel: memory concepts (page cache, reclaim) | https://docs.kernel.org/admin-guide/mm/concepts.html
@@ Linux kernel: pressure stall information | https://docs.kernel.org/accounting/psi.html
@@ free(1) | https://man7.org/linux/man-pages/man1/free.1.html

=== Memory/allocation
## Foundation

You delete a large Python object, but the process's RSS barely moves. That does not necessarily mean the object is still alive: memory passes through several allocator layers, and a layer may keep freed space ready for reuse.

```
your objects
  runtime allocator (CPython pymalloc, JVM heap, Go runtime)
    C library allocator (glibc malloc, jemalloc, ...)
      kernel: brk() and mmap(), pages
```

## Engineering detail

### The C allocator

The kernel deals in pages; programs want 40 bytes. `malloc` obtains larger regions and carves them up, keeping free lists to reuse released blocks without a system call. glibc serves large requests (by default from about 128 KiB, a threshold that adapts upward) with separate `mmap` regions that return to the kernel on `free`. Smaller ones come from **arenas**. Multiple arenas reduce lock contention between threads and increase memory held.

`free` returns memory to the allocator, not necessarily to the kernel. One live block near the top of a region can keep a lot of free space below it resident.

### Fragmentation

Free space split into pieces that are too small or the wrong size is **external fragmentation**. Rounding a request up to a size class wastes space inside blocks, **internal fragmentation**. Long-running services with mixed sizes and lifetimes see RSS settle above what live objects need. A plateau is normal; unbounded growth is something else.

### CPython

Objects up to 512 bytes come from **pymalloc**, which manages arenas divided into pools of one size class each. An arena is returned only when it is entirely empty. Larger objects go to the C allocator. Free-threaded builds use mimalloc instead. Memory is reclaimed mainly by **reference counting** (immediately when the count reaches zero), with a cyclic collector for reference cycles.

```python
import gc, sys

class Node: pass
a, b = Node(), Node()
a.other, b.other = b, a        # cycle
del a, b                       # counts never reach zero
print(gc.collect() > 0)        # True: the collector frees them

print(sys.getsizeof([]), sys.getsizeof([0] * 1000))
```
`getsizeof` is **shallow**: a list's size excludes the objects it refers to.

### Backend relevance

Allocation rate costs CPU. Parsing a large JSON body creates a great many objects, often using several times the payload size. Ten concurrent 50 MB uploads read fully into memory can be fatal where streaming them would use a few megabytes.

```python
# Buffers the whole body:   data = await request.body()
# Bounded memory:
async def save(request, out):
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > 100_000_000:
            raise ValueError("too large")
        out.write(chunk)
```
The file write here is still synchronous; move it to a thread if the storage can be slow.

Peak memory is roughly a baseline plus **per-request peak × concurrency**. Bounding concurrency and body size is memory management.

## Advanced practice

### Trade-offs

Object pools and preallocated buffers reduce churn but add lifetime bugs and hold memory permanently. `__slots__` cuts per-instance overhead for millions of small objects and gives up dynamic attributes. Switching to jemalloc or lowering `MALLOC_ARENA_MAX` can help a measured fragmentation problem; applying either as ritual does not.

### Investigate

Build a list of a million small dicts, record RSS, delete every other one, then all. Explain why RSS does not fall in proportion.

## Module review prompts

1. Why might deleting a large Python object not immediately reduce RSS?
?? You delete 900 MB of objects and RSS stays high. Is it a leak?
>> Not necessarily. Allocators keep free memory for reuse. Repeat the workload: a leak keeps growing, reuse plateaus.
?? Why can reference counting alone not free two objects that point to each other?
>> Each keeps the other's count above zero. A cycle detector is needed.
@@ malloc(3) | https://man7.org/linux/man-pages/man3/malloc.3.html
@@ mallopt(3) | https://man7.org/linux/man-pages/man3/mallopt.3.html
@@ Python memory management | https://docs.python.org/3/c-api/memory.html

=== Memory/leaks and OOM behavior
## Foundation

When a service's memory keeps climbing, it is tempting to call it a leak. First check whether the memory is still reachable, a cache is warming up, or the process has hit a hard limit; those situations can look alike but need different fixes.

## Engineering detail

### Usual sources

- A module-level dict or list used as a cache with no bound or expiry.
- Per-request data appended to a long-lived registry: listeners, metrics labels containing user IDs, connection maps not cleaned on disconnect.
- Queues whose producers outpace consumers.
- Tasks that never finish, holding their locals.
- `functools.lru_cache(maxsize=None)`, or caching a method so that `self` is retained.
- Native extensions that lose allocations outright.

### Finding one

First separate three things: a leak grows with the number of operations and never levels off; a cache warms up and plateaus; allocator retention follows the peak. Plot memory against requests served, not against time.

Then compare snapshots:

```python
import tracemalloc

cache = []
def handle(i):
    cache.append("x" * 1000 + str(i))   # the bug

tracemalloc.start()
before = tracemalloc.take_snapshot()
for i in range(10_000):
    handle(i)
after = tracemalloc.take_snapshot()
for stat in after.compare_to(before, "lineno")[:3]:
    print(stat)
```
The top line points at the allocation site. `tracemalloc` sees Python allocations (and extensions that report to it), so growth in RSS that it cannot explain points to native memory. It adds overhead; enable it deliberately. To learn *why* an object is retained, follow `gc.get_referrers`.

### Running out

Linux usually overcommits, so the typical end is not an exception but the **OOM killer** sending `SIGKILL` to a process chosen by a badness score, adjustable with `oom_score_adj`. A cgroup that hits `memory.max` and cannot reclaim enough triggers an OOM kill within that group, even if the host has plenty free.

`SIGKILL` runs no handlers, so there is no traceback and buffered logs are lost. Evidence:

```
dmesg -T | grep -i "killed process"           # may need root
cat /sys/fs/cgroup/memory.events              # oom_kill counter
```
In Kubernetes look for `OOMKilled` and exit code 137. Exit 137 alone only says `SIGKILL`; confirm the cause.

The killed process is the one selected, not necessarily the one that leaked.

### Designing for it

Bound everything that grows with input: cache entries, queue length, concurrent requests, body size, rows fetched.

```python
from functools import lru_cache

@lru_cache(maxsize=10_000)
def permissions_for(role_id: int):
    ...
```
A count limit bounds memory only if entry size is bounded. A per-process cache also has no invalidation across workers.

Recycling workers after N requests (Gunicorn `--max-requests` with jitter) is a reasonable containment for a leak you cannot yet fix, provided you keep looking. Raising the limit only changes how long it takes.

## Advanced practice

### Mistakes

Calling `gc.collect()` to fix reachable objects does nothing. Setting limits from idle usage ignores peak concurrency. Catching `MemoryError` and continuing is unreliable, since it may never be raised and state may be partial.

### Investigate

Run the leaking example inside `systemd-run --user --scope -p MemoryMax=100M -p MemorySwapMax=0` (or `docker run --memory=100m --memory-swap=100m`) with a much larger loop. Find the evidence of the kill afterwards.

## Module review prompts

1. A container is OOM-killed while the host has spare RAM. Explain how that can happen.
?? A pod restarts with exit 137 and no error in its log. Why no log?
>> SIGKILL cannot be handled, so the process had no chance to write one. Check cgroup and kernel events.
?? Memory rises after deploy and levels off after an hour. Leak?
>> Probably warm-up or a bounded cache. A leak keeps rising with traffic.
@@ Python tracemalloc | https://docs.python.org/3/library/tracemalloc.html
@@ Linux kernel: cgroup v2, memory controller | https://docs.kernel.org/admin-guide/cgroup-v2.html
@@ proc_pid_oom_score_adj(5) | https://man7.org/linux/man-pages/man5/proc_pid_oom_score_adj.5.html
@@ Linux PSI | https://docs.kernel.org/accounting/psi.html
