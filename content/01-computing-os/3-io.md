=== I/O/blocking and non-blocking
## Module overview

Backend services spend much of their time moving data: reading requests, querying databases, writing responses, reading files and communicating with other services. Understanding I/O explains why a server can be slow while its CPU is mostly idle, why one blocking call can stall an event loop, and why a successful write does not always mean data is durable.

## Foundation

When a program asks the kernel for input, it usually makes a **system call**. Imagine that request waiting for a client that has not sent the next byte yet: a **blocking** call puts its thread to sleep until the data is ready, while a **non-blocking** call returns so the program can do something else. The difference is what happens to the caller while it waits.

- **Blocking:** the kernel puts the thread to sleep until the call can make progress.
- **Non-blocking:** with `O_NONBLOCK` set, the call returns at once with `EAGAIN` if it would have to wait. The program decides when to try again.

```python
import socket
a, b = socket.socketpair()
b.setblocking(False)
try:
    b.recv(100)
except BlockingIOError:
    print("nothing yet")
a.send(b"hi")
print(b.recv(100))
```

## Engineering detail

### Blocking/non-blocking is not sync/async

Non-blocking describes **one call**: it will not sleep waiting. Synchronous versus asynchronous describes **who completes the operation**. With a non-blocking `recv` your code still performs the transfer once data is ready. In a completion-based asynchronous model you hand over the request and a buffer, and are told when it is done (see [[I/O/epoll, kqueue, io_uring]]). "Async" in `async def` is a language feature for suspending and resuming functions, built here on non-blocking sockets.

A non-blocking call that you retry in a tight loop burns a CPU. It is useful only with a way to be notified of readiness.

### Regular files are different

`O_NONBLOCK` has no useful effect on ordinary disk files. A `read` that misses the page cache sleeps, and readiness APIs treat files as always ready. This is why `asyncio` has no native file I/O and runtimes send file work to threads.

### What it does to a server

With one thread per request, a blocking call delays that request and occupies that thread. Throughput is capped by the pool: 40 threads with calls taking 200 ms can complete at most 200 requests per second, however idle the CPU.

In an event loop, one blocking call delays **every** request on that loop.

```python
import asyncio, time
from fastapi import FastAPI
app = FastAPI()

@app.get("/bad")
async def bad():
    time.sleep(1)              # blocks the event loop

@app.get("/ok-async")
async def ok_async():
    await asyncio.sleep(1)     # suspends only this coroutine

@app.get("/ok-sync")
def ok_sync():
    time.sleep(1)              # FastAPI runs plain def in a thread pool
```
Send 20 concurrent requests to each. `/bad` takes about 20 s per worker; `/ok-async` about 1 s; `/ok-sync` about 1 s until you exceed the thread pool (40 threads by default, through AnyIO).

For a blocking library inside a coroutine, use `await asyncio.to_thread(fn, ...)`. It moves the wait to another thread; it does not remove it, and the pool is finite. Cancelling the await does not stop the thread.

### Choosing

Blocking code with threads is straightforward and debuggable, and adequate for moderate concurrency. Non-blocking I/O pays off with many connections that are mostly idle. It requires the whole call chain to cooperate: one synchronous database driver undoes it. CPU-heavy work belongs in neither; use processes.

### Find the blocker

Run with `PYTHONASYNCIODEBUG=1`, which logs callbacks slower than 100 ms, or take a `py-spy dump` of a stalled server and look at what the loop's thread is doing.

## Module review prompts

1. What is the difference between blocking and non-blocking I/O?
2. Why does async def not make time.sleep() safe for an event loop?
?? Does `async def` make a blocking database call non-blocking?
>> No. The call still blocks the thread running the event loop. The driver must be async, or the call must run in another thread.
?? Is a non-blocking socket read asynchronous I/O?
>> Not in the completion sense. It returns immediately, but your code still performs the read when data is ready.
@@ fcntl(2), O_NONBLOCK | https://man7.org/linux/man-pages/man2/fcntl.2.html
@@ FastAPI: concurrency and async/await | https://fastapi.tiangolo.com/async/
@@ Python: developing with asyncio | https://docs.python.org/3/library/asyncio-dev.html

=== I/O/epoll, kqueue, io_uring
## Foundation

With a few connections, a thread can wait on each socket. With thousands of mostly idle connections, that leaves a lot of threads doing nothing. **I/O multiplexing** lets one thread ask the kernel which sockets are ready, then work on just those.

## Engineering detail

### From select to epoll

`select` and `poll` take the whole list of descriptors on every call, and the kernel scans it: cost grows with the number watched, even if one is active. `select` also has a hard descriptor limit (`FD_SETSIZE`, typically 1024).

Linux **epoll** keeps the interest set inside the kernel. You register each descriptor once with `epoll_ctl`; `epoll_wait` returns only those that are ready. BSD and macOS offer **kqueue**, a similar design covering more event types. Windows uses I/O completion ports, which report completions.

```
register sockets -> wait -> [fd 7 readable, fd 12 writable]
                      ^          handle without blocking
                      |___________________|
```
This loop is the core of nginx, Redis, Node.js and asyncio.

```python
import selectors, socket

sel = selectors.DefaultSelector()          # epoll on Linux, kqueue on BSD
server = socket.create_server(("127.0.0.1", 9000))
server.setblocking(False)
sel.register(server, selectors.EVENT_READ)

while True:
    for key, _ in sel.select():
        if key.fileobj is server:
            conn, _ = server.accept()
            conn.setblocking(False)
            sel.register(conn, selectors.EVENT_READ)
        else:
            data = key.fileobj.recv(4096)
            if data:
                key.fileobj.send(data)     # may send only part
            else:
                sel.unregister(key.fileobj); key.fileobj.close()
```
Test it with `nc 127.0.0.1 9000`. The flaw is in the comment: a correct server keeps unsent bytes, watches for writability, and stops reading from a client that will not drain.

### Level and edge triggering

**Level-triggered** (the default) reports a descriptor as long as it is ready. **Edge-triggered** reports only changes, so you must read until `EAGAIN` or the remaining data sits there unnoticed. Edge triggering can mean fewer wake-ups and is easier to get wrong.

### io_uring

epoll says "you may now try". **io_uring** is completion-based: the program writes requests into a submission ring shared with the kernel and collects results from a completion ring. Many operations can be submitted with one system call, or none with kernel-side polling, and it handles file I/O as well as sockets.

The costs are complexity, buffers that must stay valid until completion, and a large kernel attack surface. Several container and hardened environments disable it (Docker's default seccomp profile blocks it; Linux also has `kernel.io_uring_disabled`). Support varies with kernel version, so software needs a fallback. Standard asyncio does not use it.

### Where your code sits

```
FastAPI handler -> asyncio (or uvloop) event loop -> epoll -> kernel TCP stack
```
You rarely call these directly. Knowing them explains why idle connections are cheap, why a long computation stalls all of them, and what `strace` shows on a healthy idle server: a thread parked in `epoll_wait`.

## Advanced practice

### Mistakes

Expecting epoll to speed up CPU-bound work or a few busy connections. Registering regular files (epoll refuses them with `EPERM`). Forgetting partial writes. Assuming io_uring is automatically faster for a workload dominated by application logic.

### Investigate

Run `strace -f -e trace=network,epoll_wait,epoll_ctl -p <pid>` against the server above and connect twice. Follow each descriptor from `accept` to `close`.
?? Why does epoll scale better than poll with many idle connections?
>> Interest is registered once and only ready descriptors are returned, instead of passing and scanning the entire set each call.
?? With edge triggering you read 4 KB of an 8 KB arrival and wait again. What happens?
>> No new edge occurs, so you may not be notified about the remaining 4 KB until more data arrives.
@@ epoll(7) | https://man7.org/linux/man-pages/man7/epoll.7.html
@@ io_uring(7) | https://man7.org/linux/man-pages/man7/io_uring.7.html
@@ Python selectors | https://docs.python.org/3/library/selectors.html

=== I/O/buffering
## Foundation

Ever watched a log line appear right away on your laptop but arrive late in a container? Buffering is often part of the story. Data passes through several buffers between your code and its destination, and each layer gives a different meaning to "written."

```
your object
 -> language buffer (Python file object)      flush()
 -> kernel buffer (page cache or socket)      write()/send()
 -> device or network                         fsync() / peer acknowledgement
```

## Engineering detail

### Why buffer

A system call has fixed overhead. Ten thousand 10-byte writes cost far more than a few large ones. Buffering batches them.

```python
import time
for mode in (0, -1):                      # unbuffered, default buffered
    with open("/tmp/b.bin", "wb", buffering=mode) as f:
        start = time.perf_counter()
        for _ in range(200_000):
            f.write(b"0123456789")
    print(mode, f"{time.perf_counter() - start:.3f}s")
```
Run each under `strace -c` to see the difference in `write` calls.

### Surprises

Python's standard output is line-buffered on a terminal and block-buffered when piped. Logs that appear instantly in development show up late, or vanish on a kill, in a container. Set `PYTHONUNBUFFERED=1` or flush, and prefer `logging` to stderr.

`flush()` moves data to the kernel. It survives a crash of your process, not necessarily of the machine (see [[I/O/fsync and durability]]).

### Sockets

Each TCP socket has kernel send and receive buffers. A successful `send` means the bytes were **accepted into the local buffer**, not received by the peer. It may accept only some of them; `sendall` loops. When the receiver is slow its buffer fills, TCP's window closes, the sender's buffer fills, and a blocking send waits. That is backpressure working.

asyncio's `writer.write()` never blocks: it queues in user space. Without `await writer.drain()`, a slow client makes your process accumulate memory.

```python
async def send_rows(writer, rows):
    for row in rows:
        writer.write(row)
        await writer.drain()    # pauses when the buffer is above its limit
```

### Latency

TCP's Nagle algorithm delays small segments while earlier data is unacknowledged, and combined with delayed acknowledgements can add noticeable delay to write-write-read protocols. Building one message and sending it once is the first fix; `TCP_NODELAY` the second. Many libraries already set it.

Proxies buffer too. A reverse proxy that buffers responses protects application workers from slow clients, but breaks server-sent events and streaming unless disabled for those routes.

## Advanced practice

### Trade-offs

Larger buffers raise throughput and use more memory per connection, and can hide overload by queueing it. 64 KB across 10,000 connections is 640 MB. Every buffer needs a limit and a policy for when it is full.

### Investigate

`python3 -c "import time; print('a'); time.sleep(5)" | cat` shows nothing for five seconds. Repeat with `python3 -u`. Then use `ss -tn` to watch `Send-Q` grow when a client stops reading.

## Module review prompts

1. Why should a streaming producer use backpressure?
?? `send` returned successfully. Did the server receive the request?
>> Unknown. The bytes reached the local kernel buffer. Only an application-level reply confirms processing.
?? Why does memory grow when streaming to a slow client without drain()?
>> Writes queue in user space faster than the socket empties, and nothing makes the producer wait.
@@ Python io module | https://docs.python.org/3/library/io.html
@@ Python asyncio streams, drain() | https://docs.python.org/3/library/asyncio-stream.html
@@ tcp(7) | https://man7.org/linux/man-pages/man7/tcp.7.html

=== I/O/fsync and durability
## Foundation

A successful `write` can make an application feel finished before the data has reached durable storage. If the process dies, the kernel will usually keep writing it; if the machine loses power first, it may be lost. `fsync` is the request that asks the kernel to push file data toward the device.

`fsync(fd)` asks the kernel to write the file's dirty data and metadata to the device and to flush the device's volatile cache, returning when that is done. `fdatasync` skips metadata that is not needed to read the data back. Durability then depends on the storage honouring flushes.

## Engineering detail

### Replacing a file safely

Overwriting in place can leave a half-written file. Write a new one and rename over the old: on a POSIX filesystem, `rename` within a filesystem is atomic.

```python
import os, tempfile

def atomic_write(path, data: bytes):
    directory = os.path.dirname(os.path.abspath(path))
    fd, tmp = tempfile.mkstemp(dir=directory)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
            f.flush()                  # Python buffer -> kernel
            os.fsync(f.fileno())       # kernel -> device
        os.replace(tmp, path)          # atomic swap
        dfd = os.open(directory, os.O_RDONLY)
        try:
            os.fsync(dfd)              # make the rename durable
        finally:
            os.close(dfd)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)

atomic_write("/tmp/config.json", b'{"ok": true}')
```
Atomic means readers see the old or new content, never a mix. Durable means it survives power loss. You need both steps for both. Note that `mkstemp` creates the file with mode 0600.

### When fsync fails

Treat an `fsync` error as "data may be lost". On Linux, pages that failed to write may be marked clean, so calling `fsync` again can succeed without the data ever reaching disk. This led PostgreSQL to stop and recover from its write-ahead log instead of retrying.

### Databases

A database appends changes to a **write-ahead log** and flushes it at commit; data files can be written later because the log can replay them. Flushes take milliseconds on some storage, so concurrent commits are grouped. PostgreSQL's `synchronous_commit = off` returns before the flush: you can lose recently acknowledged transactions in a crash, without corrupting the database. Redis offers a similar choice through `appendfsync always | everysec | no`.

### Backend decisions

Ask what an acknowledgement promises. If the API says an order is accepted, it should be in durable storage, not a process queue or an unflushed file. A single disk flush does not protect against losing the disk; that takes replication, and replication has its own "acknowledged after what?" question. Container filesystems and ephemeral volumes may disappear with the instance regardless of `fsync`.

## Advanced practice

### Mistakes and trade-offs

Calling `flush()` and believing it is on disk. Forgetting the directory. Running `fsync` on the event loop thread. Flushing every log line, which ties throughput to device latency. Disabling database `fsync` for speed in production risks corruption, unlike relaxing `synchronous_commit`.

### Measure

Time 500 small writes with and without `os.fsync` on your machine. Also try `/dev/shm` (a RAM filesystem) and explain why its numbers say nothing about durability.

## Module review prompts

1. What is the difference between flushing a language buffer and calling fsync()?
?? The process is killed right after write() returned. Is the data lost?
>> Normally not: it is in the kernel's page cache. The risk is a kernel crash or power loss before writeback. Data still in a language buffer would be lost.
?? Why fsync the directory after a rename?
>> The new name is a change to the directory, which has its own data to persist.
@@ fsync(2) | https://man7.org/linux/man-pages/man2/fsync.2.html
@@ rename(2) | https://man7.org/linux/man-pages/man2/rename.2.html
@@ PostgreSQL: write-ahead log reliability | https://www.postgresql.org/docs/18/wal-reliability.html
@@ PostgreSQL WAL reliability | https://www.postgresql.org/docs/current/wal-reliability.html

=== I/O/file descriptors
## Foundation

When a server accepts a connection, the operating system gives it a small integer to refer to that socket. This **file descriptor** is a process-local handle for an open resource—a file, socket, pipe or terminal. By convention, descriptors 0, 1 and 2 are standard input, output and error. Knowing how these handles work makes connection leaks and "too many open files" errors easier to understand.

## Engineering detail

### Three levels

```
process fd table        open file descriptions          files / sockets
  3 ───────────────────> offset, status flags ────────> inode
  4 ──┘ (after dup)
```
The descriptor is an index into a per-process table. It points to an **open file description**, which holds the offset and flags. `dup` and `fork` make two descriptors share one description, so they share the offset. Two separate `open` calls on a file get independent offsets.

The kernel hands out the lowest free number. A closed and reused number can make buggy code write to the wrong connection.

### A network connection, as descriptors

```
server: socket() -> bind() -> listen()          one listening descriptor
client: socket() -> connect()  ==== TCP handshake ====
        kernel places the completed connection in the accept queue
server: accept()                                a NEW descriptor per client
        recv() / send() ... close()
```
The kernel completes the handshake without your application. A client can therefore be "connected" while your code has not yet seen it, waiting in the accept queue (its size is the backlog). The listening descriptor only produces connections; data moves on the accepted ones. Event loops watch both kinds (see [[I/O/epoll, kqueue, io_uring]]), and [[Linux tooling/network inspection]] shows how to read the queue.

### Inheritance

Descriptors survive `exec` unless flagged close-on-exec. Python creates them non-inheritable by default, but `fork` still duplicates them all. A child holding a listening socket keeps the port busy after the parent exits.

### Lifetime

A resource is released when the last descriptor referring to it closes. So a deleted log file that a process still holds open keeps its disk space: `df` says full, `du` cannot find it. `lsof +L1` can.

### In servers

Every client connection, database connection, upstream HTTP call and open file costs one. The per-process limit (`RLIMIT_NOFILE`, soft limit often 1024) is a real capacity limit. Exceeding it produces `Too many open files` (`EMFILE`), typically as failing `accept` calls and outbound connections.

```
ls /proc/<pid>/fd | wc -l
ls -l /proc/<pid>/fd
grep "open files" /proc/<pid>/limits
```

### Leaks

```python
def leaky(path):
    f = open(path)
    return f.readline()      # closing is left to the garbage collector

def correct(path):
    with open(path) as f:    # closed on return or exception
        return f.readline()
```
CPython usually closes the first promptly through reference counting and emits `ResourceWarning`, but a reference held by a traceback or a cycle delays it. HTTP clients created per request without closing are a common socket leak: create one client per application and reuse it.

Many sockets in **CLOSE-WAIT** mean the peer closed and your code never did. That is an application bug; no kernel setting fixes it.

## Advanced practice

### Trade-offs

Raising the limit is right when concurrency legitimately needs it. Against a leak it only postpones the failure. Connection pools bound usage and reuse connections, at the cost of waiting when exhausted and handling stale entries.

### Investigate

In a shell run `exec 3>/tmp/x; ls -l /proc/$$/fd; exec 3>&-`. Then write a loop that opens files without closing under `ulimit -n 50` (keep them in a list), read the error, and find the count in `/proc`.

## Module review prompts

1. Why can one TCP recv() return only part of an application message?
2. What does a successful socket send() actually guarantee?
?? Disk is full but no large files are visible. One explanation?
>> A process holds a deleted file open. The blocks are freed only when the descriptor closes.
?? Number of CLOSE-WAIT sockets grows all day. Where is the fault?
>> In the local application: it is not closing connections after the peer has.
@@ open(2), open file descriptions | https://man7.org/linux/man-pages/man2/open.2.html
@@ Python: inheritance of file descriptors | https://docs.python.org/3/library/os.html#inheritance-of-file-descriptors
@@ getrlimit(2) | https://man7.org/linux/man-pages/man2/getrlimit.2.html
