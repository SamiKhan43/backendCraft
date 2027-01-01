=== Linux tooling/shell
## Module overview

Knowing operating-system concepts is useful, but backend engineers also need to inspect real systems. Linux exposes process, memory, socket and resource information through command-line tools and virtual filesystems such as /proc and /sys. These lessons focus on practical investigation; run commands only with suitable permissions and against systems you are authorized to inspect.

## Foundation

This command looks like one operation: `grep ERROR app.log | head > out.txt`. In fact, the shell starts two programs, connects them with a pipe and redirects output to a file. Knowing which work the shell does—and which work belongs to those programs—makes command-line behaviour much less mysterious.

## Engineering detail

### What happens

For `grep ERROR app.log | head > out.txt` the shell creates a pipe, forks twice, connects descriptors, opens `out.txt`, then each child execs its program. Variable expansion and globbing happen **before** the program starts, done by the shell.

Each process has standard input (0), output (1) and error (2).

```
cmd > out.log 2>&1     # both streams to the file
cmd 2>&1 > out.log     # stderr still goes to the terminal
cmd 2>/dev/null        # discard errors (rarely wise while debugging)
```
Redirections apply left to right, which explains the difference.

### Exit status

0 means success. `$?` holds the last status; `&&` and `||` branch on it. A pipeline returns the status of its **last** command unless `set -o pipefail`, so a failed `pg_dump` piped into `gzip` looks successful and leaves a useless backup.

```bash
#!/usr/bin/env bash
set -euo pipefail
dir=${1:?usage: $0 DIR}
pg_dump mydb | gzip > "$dir/db.sql.gz.tmp"
mv "$dir/db.sql.gz.tmp" "$dir/db.sql.gz"
```
`-e` has exceptions (commands in conditions, for instance), so it is a safety net, not error handling. Quote expansions: `"$file"`. Unquoted values are split on spaces and globbed.

### Working with logs

```
tail -F app.log                          # follow across rotation
journalctl -u myapp --since "10 min ago" -p err
grep -c ' 500 ' access.log
awk '{print $9}' access.log | sort | uniq -c | sort -rn
jq -r 'select(.level=="error") | .request_id' app.jsonl
```
The `awk` column depends on the log format; check a line first. Structured JSON logs with a request ID make this far more reliable than matching prose. On large files, `grep` for a narrow time window before sorting.

### Environment and secrets

Child processes inherit exported variables; a child cannot change the parent's. Command-line arguments are visible to other users in `ps` unless the system restricts it, and shell history keeps them, so do not pass passwords as arguments. Environment variables are less exposed but still readable by the same user and root.

### Safety in production

Look before you change: run the selection (`ls`, `SELECT`) before the destructive form. Never build shell commands from user input. In Python pass a list and no shell:

```python
import subprocess
name = "a; rm -rf /"
subprocess.run(["ls", "--", name])   # one literal filename, nothing is executed
```

### When not to use shell

Shell is excellent for gluing tools. Once a script needs data structures, careful error handling or tests, write it in a programming language.

## Module review prompts

1. What does the shell do when it runs a pipeline?
?? Why did `cmd 2>&1 > file` leave errors on the screen?
>> stderr was duplicated to the terminal before stdout was redirected to the file.
?? A backup pipeline reports success but the file is empty. Likely cause?
>> The first command failed and, without pipefail, the status came from the last one.
@@ Bash reference manual | https://www.gnu.org/software/bash/manual/bash.html
@@ journalctl(1) | https://man7.org/linux/man-pages/man1/journalctl.1.html
@@ Python subprocess security considerations | https://docs.python.org/3/library/subprocess.html#security-considerations

=== Linux tooling/process inspection
## Foundation

When a service is slow, one CPU or memory percentage rarely tells the whole story. Start by asking whether the process is running, waiting or short on a resource; then choose a tool that can gather evidence for that specific symptom. Many Linux tools are views into the information the kernel exposes under `/proc`.

## Engineering detail

### First look

```
ps -eo pid,ppid,stat,%cpu,rss,etime,cmd --sort=-%cpu | head
top -H -p <pid>          # individual threads
free -h
vmstat 1
uptime                   # load averages: 1, 5, 15 minutes
```
`ps` CPU percentage is averaged over the process's lifetime; `top` and `pidstat` show recent use. In `top`, 200% means two CPUs' worth.

### Reading /proc

| Path | Tells you |
|---|---|
| status | State, threads, RSS, context switches |
| limits | Effective resource limits |
| fd/ | Open descriptors |
| smaps_rollup | RSS and PSS |
| cmdline, environ | How it was started (environ shows the initial environment and may hold secrets) |
| wchan | Kernel function where it sleeps, if permitted |

### From symptom to evidence

| Symptom | Check | Suggests |
|---|---|---|
| One core at 100%, requests stall | `py-spy top` / `dump` | CPU work or a loop blocking the event loop |
| Low CPU, requests hang | `py-spy dump`, `ss -tnp` | Waiting on a dependency, pool or lock |
| Many threads in D | `iostat -x 1`, `dmesg` | Slow or failing storage |
| RSS climbing | PSS over time, cgroup stats | Leak, cache or fragmentation |
| Restarts, exit 137 | `memory.events`, kernel log | OOM kill |

```
py-spy dump --pid 1234
py-spy record -o profile.svg --pid 1234 --duration 30
```
`py-spy` reads another process's memory without modifying it; it usually needs root or `CAP_SYS_PTRACE`, especially in containers, and briefly pauses the target unless run with `--nonblocking`. Python 3.15 adds a built-in sampling profiler, `profiling.sampling`.

### Containers

`free` and `nproc` inside a container may describe the host. Read the cgroup files (`memory.current`, `memory.max`, `cpu.max`, `cpu.stat`) under `/sys/fs/cgroup` on a cgroup v2 system. Minimal images may lack tools; use a debug container that shares the PID namespace.

## Advanced practice

### Mistakes

Diagnosing from a single snapshot. Restarting before collecting anything, which destroys the evidence; a 30-second capture of stacks, sockets and memory is cheap. Reading high load as high CPU. Treating high memory "used" as a problem while `available` is ample.

### Exercise

Run a script that spins in one thread and sleeps in two. Find the busy thread with `top -H`, map it to a Python stack with `py-spy dump` (it prints thread IDs), and record its state and context-switch counts.

## Module review prompts

1. Why is load average not the same as CPU utilization?
2. Which measurements help distinguish CPU throttling from database latency?
?? Load average is 30 and CPU idle is 85% on 8 cores. What next?
>> Look for tasks in uninterruptible sleep and check storage or network filesystem latency.
?? Why capture evidence before restarting a hung service?
>> Stacks, sockets and memory state vanish with the process, so the cause may only recur later.
@@ proc(5) | https://man7.org/linux/man-pages/man5/proc.5.html
@@ ps(1) | https://man7.org/linux/man-pages/man1/ps.1.html
@@ py-spy | https://github.com/benfred/py-spy

=== Linux tooling/network inspection
## Foundation

When an API call fails, "the network is down" is too broad to help. Check the path one step at a time: did the name resolve, could the client connect, did TLS succeed, and did the application answer? Timing each step helps show where the wait is.

## Engineering detail

### Sockets

```
ss -ltnp                          # listening TCP sockets and processes
ss -tn state established '( dport = :5432 )'
ss -s                             # summary
```
A server listening on `127.0.0.1` is unreachable from other hosts or from outside its container; bind `0.0.0.0` (or `::`) when it must be reachable, and control access with network rules.

For a **listening** socket, `Recv-Q` is the number of connections waiting to be accepted and `Send-Q` the backlog limit. A persistently full accept queue means the application is not accepting fast enough. For an established socket they are bytes not yet read and bytes not yet acknowledged.

| State | Reading |
|---|---|
| ESTAB | Open |
| SYN-SENT | Waiting for the peer to answer |
| CLOSE-WAIT | Peer closed, your application has not |
| TIME-WAIT | You closed first; normal, expires by itself |

### Test the path

```
dig api.example.com +short
curl -v https://api.example.com/health
curl -s -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} first_byte=%{time_starttransfer} total=%{time_total}\n' https://example.com
```
The timings are cumulative from the start, so subtract neighbours: a large gap between `tls` and `first_byte` is mostly server processing.

`dig` queries DNS directly and skips `/etc/hosts`; `getent hosts name` shows what applications typically resolve.

### Failures mean different things

- **Connection refused:** something answered with a reset. Nothing is listening there, or a firewall rejects.
- **Connection timeout:** no answer. Dropped packets, a wrong address, a firewall, or a dead host.
- **Connection reset mid-stream:** the peer or a middlebox aborted.
- **Read timeout:** connected, but no response in time.
- **502/504 from a proxy:** the problem is between the proxy and your application, or in the application.

Run the test **from where the failing client runs**. Success from your laptop says little about a pod's network.

### Packets

```
sudo tcpdump -ni any 'tcp port 8000' -c 50
```
Captures show retransmissions, who closed, and whether traffic arrives at all. They can contain credentials and personal data: limit the filter and handle files accordingly. TLS hides payloads but not timing or connection behaviour.

## Advanced practice

### Mistakes and limits

`ping` failing does not prove a service is down, since ICMP is often filtered, and succeeding does not prove a port is open. `netstat` is legacy; prefer `ss`. A single successful request does not rule out one bad instance behind a load balancer.

### Exercise

Start `python3 -m http.server 8000 --bind 127.0.0.1`. Observe it with `ss -ltnp`, request it while capturing on loopback, and identify the handshake and teardown. Then request a closed port and compare with an unroutable address such as `192.0.2.1`, using `--connect-timeout 3`.

## Module review prompts

1. What might a growing number of CLOSE-WAIT sockets indicate?
?? Refused versus timed out: what is the practical difference?
>> Refused means a reply arrived rejecting the connection. Timeout means nothing came back.
?? A listen socket's Recv-Q stays at its limit. What does that indicate?
>> Completed connections are waiting because the application is not accepting them quickly enough.
@@ ss(8) | https://man7.org/linux/man-pages/man8/ss.8.html
@@ curl: write-out variables | https://curl.se/docs/manpage.html#-w
@@ tcpdump manual | https://www.tcpdump.org/manpages/tcpdump.1.html

=== Linux tooling/syscall tracing
## Foundation

Application logs tell you what your code meant to do; a system-call trace shows what it actually asked the kernel to do. When a file will not open or a request stalls, that lower-level view can expose the missing step.

## Engineering detail

### strace

```
strace -f -tt -T -p <pid>                    # follow threads, timestamps, duration
strace -f -e trace=openat ./app              # which files does it try?
strace -f -e trace=network -s 200 -p <pid>
strace -c -f -p <pid>                        # summary by call; Ctrl+C to print
```
A line reads: call, arguments, result.

```
openat(AT_FDCWD, "/etc/app/config.yml", O_RDONLY) = -1 ENOENT (No such file or directory)
connect(5, {sa_family=AF_INET, sin_port=htons(5432), ...}, 16) = -1 EINPROGRESS
```
The first explains "my config is ignored". The second is **normal**: a non-blocking connect reports progress later. Likewise `EAGAIN` on non-blocking sockets is not a fault. Missing-file errors during library search at startup are routine.

### Interpreting waits

| Blocked in | Meaning |
|---|---|
| epoll_wait | Event loop waiting; normal when idle |
| futex | Waiting on a lock, condition or GIL; ask who holds it |
| recvfrom / read on a socket | Waiting for a peer |
| fsync | Waiting for storage |
| No calls, CPU busy | Computing in user space; use a profiler |

Map a descriptor number to its target with `ls -l /proc/<pid>/fd`, or add `-yy`.

### Cost and access

`strace` uses `ptrace`, stopping the traced threads at each traced call. On a busy service that can slow it dramatically, so trace one worker, filter, and limit the time. Newer versions offer `--seccomp-bpf` to reduce overhead for filtered traces started by strace (not for attaching). Attaching needs permission: Yama's `ptrace_scope` or a container without `CAP_SYS_PTRACE` will refuse. Output can include secrets and user data.

### Alternatives

`perf trace` and eBPF tools (`bpftrace`, the BCC collection) observe in the kernel with much lower overhead, and need elevated privileges.

```
sudo bpftrace -e 'tracepoint:syscalls:sys_enter_fsync { @[comm] = count(); }'
```

### What tracing cannot show

Pure computation, memory access, page-cache behaviour behind a call, or why a remote service is slow. io_uring operations do not appear as individual read or write calls. Calls served by the vDSO, such as most clock reads, do not appear either.

## Advanced practice

### Exercise

Trace `python3 -c "print(open('/etc/hostname').read())"` with `-e trace=openat,read,write`. Find your file among the interpreter's startup noise. Then trace the blocking and event-loop servers from the I/O lessons while idle and explain the difference.

## Module review prompts

1. What does strace show that application logs may not?
?? An idle server shows only epoll_wait. Is it hung?
>> Not by that alone. An idle event loop waits there. Send a request and see whether it wakes.
?? The app is at 100% CPU and strace shows nothing. Why?
>> It is executing user-space code without system calls. Use a sampling profiler.
@@ strace(1) | https://man7.org/linux/man-pages/man1/strace.1.html
@@ ptrace(2) | https://man7.org/linux/man-pages/man2/ptrace.2.html
@@ bpftrace | https://github.com/bpftrace/bpftrace

=== Linux tooling/resource limits
## Foundation

Sometimes a service works normally until one more connection arrives, then starts failing to open files or create threads. It may have hit a resource limit rather than run out of CPU. Linux applies limits at different scopes, and each tends to leave a different failure signature.

## Engineering detail

### Per-process limits (rlimits)

Set with `setrlimit`, inherited by children. Each has a **soft** limit, which is enforced, and a **hard** limit, the ceiling an unprivileged process may raise it to.

| Limit | `ulimit` | Failure looks like |
|---|---|---|
| Open descriptors | -n | EMFILE, "Too many open files" |
| Processes and threads per user | -u | EAGAIN, "can't start new thread" |
| Stack size | -s | Segmentation fault |
| Virtual memory | -v | Allocation failure |

```
ulimit -Sn; ulimit -Hn
cat /proc/<pid>/limits        # what the running process really has
```
`ulimit` affects the current shell and its children, not a service already running or started by systemd. For a unit, set `LimitNOFILE=65536`; for a container, use the runtime's setting.

### Cgroups

Control groups limit a **group** of processes: `memory.max`, `cpu.max`, `pids.max`, I/O weights. Exceeding memory leads to reclaim and then an OOM kill; exceeding CPU quota leads to throttling; exceeding `pids.max` makes `fork` fail.

Each resource fails differently, so recognise the signature. CPU limits make you slow; memory limits kill you.

### Handle it in code

```python
import resource, socket

soft, hard = resource.getrlimit(resource.RLIMIT_NOFILE)
resource.setrlimit(resource.RLIMIT_NOFILE, (32, hard))
held = []
try:
    while True:
        held.append(socket.socket())
except OSError as e:
    print(e.errno, e.strerror, "after", len(held))
finally:
    for s in held:
        s.close()
    resource.setrlimit(resource.RLIMIT_NOFILE, (soft, hard))
```

### Sizing

Add up the demand. Per worker: client connections, database pool, cache connections, outbound HTTP pool, log files and some margin. Across the deployment, check downstream limits too: 10 instances × 4 workers × 20 connections is 800, well beyond PostgreSQL's default `max_connections` of 100.

Kernel-wide limits also exist, including `fs.file-max`, the accept backlog cap `net.core.somaxconn` and the ephemeral port range, which matters when opening many outbound connections to one destination.

## Advanced practice

### Trade-offs

Generous limits delay a failure and enlarge its blast radius. Tight ones fail early and contain it. Set limits from measured peak plus headroom, alert as usage approaches them, and make the application refuse work cleanly rather than collapse at the ceiling.

### Mistakes

Raising `ulimit` in an interactive shell and expecting production to change. Setting a memory limit from idle usage. Fixing `EMFILE` by raising the limit when `/proc/<pid>/fd` shows a leak (see [[I/O/file descriptors]]).

### Exercise

Run the script above. Then run a shell under `systemd-run --user --scope -p TasksMax=20 bash` (if your system allows user scopes), start background sleeps until it fails, and find the corresponding counter in `pids.events`.

## Module review prompts

1. Why might raising the file-descriptor limit only postpone a failure?
?? You raised ulimit -n but the service still gets EMFILE. Why?
>> It was started by a service manager or container with its own limits. Check /proc/<pid>/limits.
?? A service is slow but never killed. Which kind of limit is a suspect?
>> A CPU quota: it throttles. Memory hard limits kill instead, though memory pressure near them can also slow.
@@ getrlimit(2) | https://man7.org/linux/man-pages/man2/getrlimit.2.html
@@ Linux kernel: cgroup v2 | https://docs.kernel.org/admin-guide/cgroup-v2.html
@@ systemd.exec(5), resource limits | https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html
