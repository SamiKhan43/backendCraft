=== Processes and threads/process lifecycle
## Module overview

A backend service is not simply Python code sitting on a server. It is a program loaded into memory, executed by CPU cores, scheduled by the operating system, and given controlled access to resources such as memory, files and network sockets. This module explains the units of execution and how the operating system manages them.

## Foundation

An executable file is a **program**; when the operating system starts it, that running instance is a **process**. The kernel keeps track of its memory, open file descriptors, credentials, working directory, signal settings and resource use.

A process contains at least one **thread**, a flow of execution with its own registers and stack. Threads in the same process share memory and open descriptors. That makes it easy for one thread to see another's changes, but also means a bug in one thread can affect them all.

## Engineering detail

### Creation: fork, then exec

Unix splits "make a new process" from "run a different program".

- `fork()` creates a child that is a near copy of the caller. It returns twice: the child's PID in the parent, 0 in the child.
- `execve()` replaces the current process's program and address space. The PID stays the same, and open descriptors stay open unless marked close-on-exec.
- `wait()` lets the parent collect the child's exit status.

The gap between fork and exec is where a shell sets up redirections and pipes.

`fork` does not copy all memory up front. Parent and child map the same physical pages read-only, and a page is copied only when one of them writes to it (**copy-on-write**, see [[Memory/virtual memory]]). Linux implements both processes and threads with `clone()`, whose flags say what is shared. A thread is a task that shares memory, descriptors and signal handlers with its siblings.

### States and exit

| State in `ps` | Meaning |
|---|---|
| R | Running, or ready and waiting for a CPU |
| S | Interruptible sleep: waiting for I/O, a timer or a lock |
| D | Uninterruptible sleep, usually inside a storage or network filesystem operation |
| T | Stopped by a signal or debugger |
| Z | Zombie: exited, status not yet collected |

A zombie uses no CPU and has released its memory. It keeps a process table entry so the parent can learn how it died. Killing a zombie does nothing; the parent has to call `wait()`, or exit so that the child is adopted by PID 1 (or a designated "subreaper"), which reaps it.

Exit status is a small integer, 0 for success. Shells report death by signal N as 128+N, so 137 means `SIGKILL` and 143 means `SIGTERM`.

### Why backend engineers care

Application servers scale on one machine by running several worker processes. Gunicorn and `uvicorn --workers 4` run a supervisor that starts workers and replaces ones that die. Each worker has its own heap, so:

- an in-memory cache, counter or rate limiter exists four times, with four different values;
- each worker opens its own database pool, so 4 workers × pool size 20 is 80 connections;
- one worker crashing does not take the others down.

Gunicorn's `--preload` imports the application before forking so workers can share pages. The catch: anything opened at import time, such as a database connection, is now shared by several processes writing to one socket, which corrupts the protocol stream. Create connections after the fork.

Forking a process that already has threads is dangerous. The child gets only the calling thread, but copies of every lock, including ones held by threads that no longer exist. CPython 3.12+ warns about this. Since Python 3.14, `multiprocessing` defaults to `forkserver` on Linux rather than `fork` (macOS and Windows use `spawn`). Code that relied on children inheriting globals breaks under the new default, and arguments must be picklable.

### Watch it happen

```python
import os, time

pid = os.fork()                 # Unix only
if pid == 0:
    os._exit(7)                 # child exits at once
time.sleep(30)                  # parent has not waited: child is a zombie
_, status = os.waitpid(pid, 0)
print(os.waitstatus_to_exitcode(status))   # 7
```
While it sleeps, run `ps -o pid,ppid,stat,cmd --ppid <parent-pid>` in another terminal. You will see state `Z`. Then change the child to `time.sleep(60)`, kill the parent, and check the child's new PPID.

### Choosing processes or threads

Processes give fault isolation and CPU parallelism at the cost of memory and explicit communication. Threads share data cheaply, which is also their hazard. In the standard CPython build the GIL lets one thread execute Python bytecode at a time, so threads help with I/O waits and with native code that releases the GIL. The free-threaded build (officially supported from 3.14) removes that limit, but not the need for synchronization.

### How servers combine them

| Model | Concurrency comes from | One blocking call stalls | Fits |
|---|---|---|---|
| Sync workers | One process per request in flight | That worker | Short CPU-bound requests behind a buffering proxy |
| Threaded workers | A thread per request | That thread | Blocking libraries, moderate concurrency |
| Async workers | Coroutines on one event loop | Everything on that loop | Many I/O-bound connections, async drivers throughout |

Real deployments stack them: several processes, each with an event loop and a thread pool for blocking calls.

Measure what threads and processes buy you:

```python
import time
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor

def burn(n):
    while n:
        n -= 1

if __name__ == "__main__":
    for pool in (ThreadPoolExecutor, ProcessPoolExecutor):
        start = time.perf_counter()
        with pool(4) as p:
            list(p.map(burn, [10_000_000] * 4))
        print(pool.__name__, f"{time.perf_counter() - start:.2f}s")
```
On a multi-core machine with a standard CPython build, the process pool should finish several times sooner. Replace `burn` with `time.sleep(1)` and both take about a second, because sleeping releases the GIL.

## Advanced practice

### Mistakes to recognize

- Treating module-level state as shared across workers. The symptom is behaviour that depends on which worker served the request.
- Launching subprocesses and never waiting, which accumulates zombies until process creation fails.
- Running a shell script as a container's PID 1 without `exec`, so the application is a child that never receives the stop signal. See [[Processes and threads/signals]].

## Module review prompts

1. Explain the difference between a program, process and thread.
2. Why can two threads in one process see the same mutable object?
3. Why does four worker processes not share one module-level dictionary?
4. Why can forking a multithreaded process create problems with locks?
?? A service runs 4 workers and keeps sessions in a dict. Users are randomly logged out. Why?
>> Each worker has its own dict. A request routed to a different worker does not find the session. Move the state to a shared store.
?? Why can a forked child deadlock on a lock nobody appears to hold?
>> The lock's memory was copied in the held state, but the thread that held it does not exist in the child, so it is never released.
@@ fork(2) | https://man7.org/linux/man-pages/man2/fork.2.html
@@ clone(2) | https://man7.org/linux/man-pages/man2/clone.2.html
@@ Python multiprocessing: contexts and start methods | https://docs.python.org/3/library/multiprocessing.html#contexts-and-start-methods
@@ Linux execve(2) | https://man7.org/linux/man-pages/man2/execve.2.html
@@ Python multiprocessing | https://docs.python.org/3/library/multiprocessing.html
@@ Python asyncio development | https://docs.python.org/3/library/asyncio-dev.html

=== Processes and threads/scheduling
## Foundation

When requests slow down even though the CPUs are not fully busy, some of them may simply be waiting for a turn to run. The **scheduler** chooses which runnable thread gets each CPU and for how long. A server with 500 threads and 8 CPUs makes that choice constantly; on Linux, the scheduled unit is the thread (which the kernel calls a task), not the process.

## Engineering detail

### How Linux decides

Each CPU has a run queue of runnable threads. A thread that is sleeping on a socket or a lock is not on it and costs no CPU time. When the socket receives data, the thread is woken, placed on a run queue, and waits its turn. That wait between **runnable** and **running** is latency your application code cannot see.

Ordinary threads use the fair scheduling class. It was implemented by CFS for many years; since kernel 6.6 the selection algorithm is EEVDF, which tracks how much service each task is owed and picks, among eligible ones, the earliest virtual deadline. In both, runnable tasks of equal weight get roughly equal CPU time. The **nice** value (-20 to 19) changes the weight: it shifts the share under contention and does nothing on an idle CPU.

Scheduling is **preemptive**. The kernel can interrupt a thread at almost any instruction and run another, which is why shared data needs protection even on one CPU. Load balancing moves threads between CPUs, trading idle time against losing warm caches.

### CPU quotas in containers

A container CPU limit is usually not "you own 2 CPUs". With cgroup v2, `cpu.max` containing `200000 100000` means the group may use 200 ms of CPU time in every 100 ms period, across all of its threads. If 16 threads run at once, they spend the budget in 12.5 ms and the whole group is **throttled** for the remaining 87.5 ms.

The symptom is high p99 latency while average CPU usage looks moderate. Check:

```
cat /sys/fs/cgroup/cpu.stat     # look at nr_throttled and throttled_usec
```

Many runtimes size thread or worker pools from the host's CPU count, not the quota. Python's `os.process_cpu_count()` respects CPU affinity but not `cpu.max`. Set worker counts explicitly.

### Load is not utilisation

Linux load average counts tasks that are runnable **or** in uninterruptible sleep. A load of 20 on 8 CPUs can mean CPU saturation, or 20 threads stuck on a slow disk with the CPUs idle. Distinguish them with `vmstat 1`: column `r` is runnable, `b` is blocked, `us`/`sy`/`wa`/`id` show where CPU time went.

### In application code

There are layers of scheduling. The kernel schedules threads. An `asyncio` event loop schedules coroutines **cooperatively** within one thread: a coroutine keeps the loop until it awaits something that suspends. Standard CPython also has the GIL, which a running thread is asked to release after a switch interval (5 ms by default).

```python
import asyncio, time

async def heartbeat():
    while True:
        start = time.perf_counter()
        await asyncio.sleep(0.1)
        print(f"lag {1000 * (time.perf_counter() - start - 0.1):.1f} ms")

async def main():
    task = asyncio.create_task(heartbeat())
    await asyncio.sleep(0.35)
    time.sleep(1)               # never yields: every coroutine waits
    await asyncio.sleep(0.35)
    task.cancel()

asyncio.run(main())
```
The kernel can preempt this thread as often as it likes; the heartbeat still stalls, because it needs the same thread and the event loop cannot preempt.

## Advanced practice

### Trade-offs

More workers than CPUs is reasonable when they mostly wait. For CPU-bound work, extra runnable threads add queueing and cache disruption without adding throughput. Raising priority or pinning threads to CPUs can help specialised latency-sensitive systems, but usually hides a sizing problem in a web service.

### Experiment

Run one busy loop per CPU plus two extra (`python3 -c "while True: pass" &`), and watch `vmstat 1` and `pidstat -w 1`. Then `renice 19` one of them and compare CPU shares in `top`. Kill them afterwards.

## Module review prompts

1. A service has low average CPU usage but periodic latency spikes inside a container. Which CPU-quota evidence would you inspect?
?? CPU usage averages 40% but p99 latency spikes every few requests in a container. What do you check?
>> Throttling counters in cpu.stat. Bursts across many threads can exhaust the quota early in each period even when the average is low.
?? Does a sleeping thread waiting on a socket consume CPU time?
>> No. It is off the run queue until an event wakes it. It still costs memory and some kernel bookkeeping.
@@ sched(7) | https://man7.org/linux/man-pages/man7/sched.7.html
@@ Linux kernel: EEVDF scheduler | https://docs.kernel.org/scheduler/sched-eevdf.html
@@ Linux kernel: cgroup v2, CPU controller | https://docs.kernel.org/admin-guide/cgroup-v2.html

=== Processes and threads/context switching
## Foundation

When one thread pauses for a socket or lock, the CPU can do useful work on another. To make that possible, the kernel saves the first thread's state and restores the next one's; that handoff is a **context switch**.

## Engineering detail

### Mode switch and context switch are different

A CPU runs application code in **user mode**, which cannot touch devices or page tables, and kernel code in **kernel mode**. A system call or interrupt moves from user to kernel mode and back. That is a mode switch: the same thread continues.

A context switch happens only when the kernel chooses a different thread to run. Many system calls return without one.

### What actually happens

1. The kernel is entered, through a system call that will block, or a timer or device interrupt.
2. The scheduler picks the next thread.
3. The current thread's registers, instruction pointer and stack pointer are saved. Floating-point and vector state is saved too.
4. If the next thread belongs to another process, the CPU switches page tables.
5. The next thread's state is restored and it returns to user mode.

The direct cost is on the order of microseconds. The indirect cost is often larger: the new thread finds the CPU caches and TLB filled with someone else's data and runs slowly until they warm up. Switching between threads of one process keeps the address space; switching processes does not, although CPUs with address-space identifiers (PCID on x86, ASID on ARM) avoid flushing the whole TLB.

Treat any single figure for "the cost of a context switch" with suspicion. It depends on hardware, security mitigations and how much cache the working set needs.

### Voluntary and involuntary

A **voluntary** switch happens when a thread blocks: it read from an empty socket or waited for a lock. An **involuntary** switch happens when the scheduler preempts a thread that still had work.

```
grep ctxt /proc/<pid>/status          # totals for one thread
pidstat -w -t -p <pid> 1              # cswch/s and nvcswch/s per thread
```
High voluntary rates are normal for I/O-heavy services. A sharp rise can point to lock contention, many tiny reads and writes, or threads passing work back and forth. High involuntary rates mean more runnable threads than CPU time, or a quota.

### Coroutines switch without the kernel

When an `asyncio` coroutine suspends at `await`, Python keeps its frame and the event loop calls into another one. No kernel involvement, no separate thread stack. That makes tens of thousands of mostly idle connections cheap. It does not make CPU work cheaper, and the switch points are only where code suspends.

| Switch | Who decides | When | Relative cost |
|---|---|---|---|
| Coroutine | Event loop | At suspending `await` | Lowest |
| Thread, same process | Kernel | Block or preemption | Higher |
| Thread, other process | Kernel | Block or preemption | Higher still, mostly cache and TLB effects |

## Advanced practice

### Measure it

```python
import os, threading, time

def pingpong(n=20000):
    r1, w1 = os.pipe(); r2, w2 = os.pipe()
    def echo():
        for _ in range(n):
            os.read(r1, 1); os.write(w2, b"x")
    t = threading.Thread(target=echo); t.start()
    start = time.perf_counter()
    for _ in range(n):
        os.write(w1, b"x"); os.read(r2, 1)
    t.join()
    print(f"{(time.perf_counter() - start) / n * 1e6:.1f} µs per round trip")

pingpong()
```
Each round trip forces at least two thread wake-ups. The number also includes system calls and GIL handoff, so it is an upper bound on the switch cost, not a measurement of it. Compare with `taskset -c 0 python3 pingpong.py` and explain the difference.

### Design consequences

A thread per connection is simple and fine for hundreds of connections. At very large counts, stack memory and scheduling overhead favour an event loop. Conversely, handing every tiny operation to a thread pool can cost more in switching than the operation itself. Do not redesign around switch counts until a profile shows they matter: a 30 ms database query dwarfs thousands of them.

## Module review prompts

1. How are a mode switch and a context switch different?
?? Is every system call a context switch?
>> No. It is a switch into kernel mode and usually back to the same thread. A context switch occurs only if another thread is chosen.
?? Involuntary switches rise while voluntary ones stay flat. What does that suggest?
>> Threads are being preempted: CPU contention or quota pressure, not more waiting on I/O.
@@ proc_pid_status(5) | https://man7.org/linux/man-pages/man5/proc_pid_status.5.html
@@ pidstat(1) | https://man7.org/linux/man-pages/man1/pidstat.1.html

=== Processes and threads/signals
## Foundation

A deploy usually starts with a request for a service to stop accepting work and shut down cleanly. On Unix, that request often arrives as a **signal**: a small asynchronous notification, identified by a number, from the kernel to a process or a specific thread. `Ctrl+C`, `kill`, and some faults use signals too.

## Engineering detail

### Delivery

Each signal has a **disposition**: the default action (often terminate), ignore, or run a handler. A thread can also **block** a signal, which leaves it pending until unblocked. Several instances of the same standard signal that arrive while one is pending are merged into one, so you cannot count events with them.

| Signal | Usual cause | Catchable |
|---|---|---|
| SIGTERM | Polite request to stop | Yes |
| SIGINT | Ctrl+C | Yes |
| SIGKILL | Forced kill, including by the OOM killer | No |
| SIGHUP | Terminal closed; many daemons reload config | Yes |
| SIGPIPE | Write to a pipe or socket with no reader | Yes |
| SIGCHLD | A child exited or stopped | Yes |
| SIGSEGV | Invalid memory access | Yes, rarely useful |

A handler can interrupt the program between any two instructions, including in the middle of `malloc` with its lock held. In C, a handler may call only **async-signal-safe** functions. The standard pattern is to set a flag or write a byte to a pipe and return.

### What Python changes

CPython's low-level handler records that a signal arrived. Your Python handler runs later, in the **main thread** of the main interpreter, between bytecodes. A long call inside a C extension can therefore delay it. Python also ignores `SIGPIPE`, so a dead peer shows up as `BrokenPipeError`, and it retries most system calls interrupted by a signal (PEP 475). In asyncio use `loop.add_signal_handler` (Unix only), which runs the callback safely inside the loop.

### Graceful shutdown

A deploy or scale-down typically sends `SIGTERM`, waits a grace period, then sends `SIGKILL`. Kubernetes waits 30 seconds by default. A well-behaved service:

1. stops accepting new work (and reports not ready);
2. finishes or abandons in-flight requests within a deadline;
3. stops consumers, returning unacknowledged messages to the queue;
4. closes pools and flushes logs, then exits.

```python
import asyncio, signal

async def worker(stop):
    while not stop.is_set():
        await asyncio.sleep(0.5)      # one unit of work
        print("job done")

async def main():
    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for s in (signal.SIGTERM, signal.SIGINT):
        loop.add_signal_handler(s, stop.set)
    await worker(stop)
    print("drained, exiting")

asyncio.run(main())
```
Send it `kill -TERM <pid>` and it finishes the current unit first. Under Uvicorn, put startup and cleanup in FastAPI's `lifespan` and let the server own the signal handlers; replacing them can break its shutdown.

### Containers

The first process in a container is PID 1. The kernel does not apply default terminating actions to PID 1 for signals it has no handler for. And `CMD python app.py` in Dockerfile **shell form** makes `/bin/sh` PID 1, which may not forward `SIGTERM`. Either way the app runs until `SIGKILL`. Use exec form, `CMD ["uvicorn", "app:app"]`, or `exec` at the end of an entrypoint script, and add a minimal init if you spawn children.

## Advanced practice

### Mistakes and limits

Graceful shutdown cannot be your only protection. `SIGKILL`, power loss and kernel crashes run no cleanup, so data integrity must come from transactions and idempotent retries. Avoid doing real work in handlers, and do not catch `SIGSEGV` to "keep going": the process state is no longer trustworthy.

### Investigate

Run your service in a container and time `docker stop`. If it takes the full grace period and exits 137, the signal never reached the application or was ignored. Check PID 1 with `cat /proc/1/cmdline` inside the container, and `grep Sig /proc/1/status` for the caught and ignored masks.
?? Why should a signal handler only set a flag?
>> It can interrupt code that holds internal locks or has half-updated data; calling back into that code can deadlock or corrupt it.
?? A container always takes 30 s to stop and exits with 137. Likely causes?
>> SIGTERM is not reaching the app (shell as PID 1), the app has no handler while running as PID 1, or shutdown exceeds the grace period.
@@ signal(7) | https://man7.org/linux/man-pages/man7/signal.7.html
@@ signal-safety(7) | https://man7.org/linux/man-pages/man7/signal-safety.7.html
@@ Python signal module | https://docs.python.org/3/library/signal.html

=== Processes and threads/inter-process communication
## Foundation

Two processes cannot normally read each other's memory, so they need a deliberate way to exchange data. Pipes, sockets, shared memory and message queues each make different trade-offs around message boundaries, slow peers and what happens when one side exits.

## Engineering detail

### The main mechanisms

| Mechanism | Shape | Boundaries kept | Across machines |
|---|---|---|---|
| Pipe / FIFO | One-way byte stream | No | No |
| Unix domain socket | Two-way stream or datagram | Datagram/seqpacket only | No |
| TCP socket | Two-way byte stream | No | Yes |
| Shared memory | Same physical pages in both | Yours to define | No |
| Message queue / broker | Discrete messages | Yes | With a broker |

### Pipes

A pipe is a kernel buffer, 64 KiB by default on Linux. A writer blocks when it is full, which is automatic **backpressure**. A reader gets end-of-file only when every write descriptor is closed, so a forgotten inherited copy makes a program hang. Writing with no readers raises `SIGPIPE`/`EPIPE`. Writes of at most `PIPE_BUF` bytes (4096 on Linux) are not interleaved with other writers' data; larger ones may be.

### Sockets

A Unix domain socket uses the socket API with a filesystem path as address. It skips the TCP/IP stack, can be protected with file permissions, and can even pass open file descriptors to another process. Nginx commonly talks to an application server on the same host this way. Loopback TCP costs somewhat more but keeps working when the two move to different hosts.

Streams do not preserve messages. One `send` may arrive as three `recv`s, or three as one. Every protocol on a stream needs **framing**: a length prefix or a delimiter.

```python
import socket, struct

def read_exact(sock, n):
    data = bytearray()
    while len(data) < n:
        chunk = sock.recv(n - len(data))
        if not chunk:
            raise ConnectionError("peer closed mid-message")
        data += chunk
    return bytes(data)

def send_msg(sock, body):
    sock.sendall(struct.pack("!I", len(body)) + body)

def recv_msg(sock, limit=1_000_000):
    (n,) = struct.unpack("!I", read_exact(sock, 4))
    if n > limit:
        raise ValueError("message too large")
    return read_exact(sock, n)

a, b = socket.socketpair()
send_msg(a, b"one"); send_msg(a, b"two")
print(recv_msg(b), recv_msg(b))
```
The size limit matters: without it a peer can make you allocate gigabytes by sending four bytes.

### Shared memory

Both processes map the same pages, so there is no copy through the kernel. It is the fastest route for large data, and provides nothing else: you define the layout, synchronize access, and handle a peer that dies while holding a lock. Use it when profiling shows copying or serialization dominates, as with large arrays in data processing.

### What Python hides

`multiprocessing.Queue` and process pools **pickle** objects, send bytes through a pipe, and rebuild them. Passing a 500 MB structure to a worker copies it and can cost more than the computation. Never unpickle data from an untrusted source: it can execute arbitrary code.

### Choosing

For web application processes that need shared state or work queues, use a database, Redis or a broker: state survives restarts and works across hosts. Local IPC fits a sidecar, a supervisor and its workers, or a pipeline on one machine. Whatever you pick, decide what happens when the other side is slow (block, drop or fail) and when it disappears (timeouts, reconnection, duplicate delivery).

## Advanced practice

### Investigate

`ss -xp` lists Unix sockets with owning processes, `ls -l /proc/<pid>/fd` shows `pipe:[…]` and `socket:[…]` entries. Break the example above by using a single `recv(1024)` and explain what you receive.
?? Your receiver sometimes gets half a JSON document over TCP. What is wrong?
>> It assumes one recv equals one send. TCP is a byte stream, so the protocol needs framing and a read loop.
?? Why can a pipeline hang even though the writer finished?
>> Some process still holds a write descriptor, so the reader never sees end-of-file.
@@ pipe(7) | https://man7.org/linux/man-pages/man7/pipe.7.html
@@ unix(7) | https://man7.org/linux/man-pages/man7/unix.7.html
@@ Python multiprocessing | https://docs.python.org/3/library/multiprocessing.html
