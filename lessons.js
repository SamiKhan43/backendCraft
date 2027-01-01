// Lesson registry: addLessons(topic, {concept: {pre, ref, s, code, q, ex, edge, perf, q2}}).
const DOC='https://www.postgresql.org/docs/18/';
const HEAD=['Definition','Why it exists','How it works','Architecture','Real-world use','Trade-offs','Failure scenarios','Common mistakes','Best practices'];
const LESSONS={};const addLessons=(topic,set)=>{for(const n in set)LESSONS[topic+'/'+n]=set[n]};
const TX={
'ACID':{pre:[],ref:['tutorial-transactions.html'],s:[
'A transaction is a group of statements treated as one unit: Atomic, Consistent, Isolated and Durable.',
'A transfer that debits one account and then crashes before crediting the other would lose money.',
'BEGIN opens it, COMMIT makes its changes permanent and visible, ROLLBACK discards them. Changes are written to the write-ahead log (WAL), flushed by default at commit, so committed work can be replayed after a crash. After an error, PostgreSQL rejects further statements until you roll back.',
'Your app holds one connection for the whole transaction. PostgreSQL keeps row versions and WAL; other sessions see the changes only after commit.',
'Payments, inventory, and saving a score together with its outbox event.',
'One transaction gives all-or-nothing writes inside one database. It cannot include an email or another service; use an outbox for those.',
'If the connection drops during COMMIT, you may not know whether it succeeded. Check by a unique request key before retrying.',
'Treating "consistent" as automatic. The database enforces only the constraints you declare.',
'Keep transactions short, declare constraints, and make retried requests idempotent.'],
code:`with conn.transaction():  # psycopg 3: commit, or rollback on error
    conn.execute("UPDATE accounts SET balance = balance - %s WHERE id = %s", (50, 1))
    conn.execute("UPDATE accounts SET balance = balance + %s WHERE id = %s", (50, 2))`,
q:[['COMMIT was sent and the connection died. What should you do?',['Retry at once','Look up the request’s unique key, then decide','Assume it rolled back'],1,'The commit may or may not have happened.']],
ex:'Transfer money, force an error between the updates, and confirm both rows are unchanged.'},
'isolation levels':{pre:['ACID'],ref:['transaction-iso.html','mvcc-serialization-failure-handling.html'],s:[
'The rule for what a transaction can see of other concurrent transactions.',
'Stronger isolation removes surprising results but causes more conflicts.',
'Read Committed, the default, takes a new snapshot per statement. Repeatable Read keeps one snapshot for the transaction. Serializable also detects patterns that no one-at-a-time order could produce and aborts one transaction. PostgreSQL treats Read Uncommitted as Read Committed.',
'The level is set per transaction. The database detects conflicts; your application must retry.',
'Reports needing a stable view; booking rules that span several rows.',
'Higher levels are simpler to reason about but need retries. Explicit row locks are the alternative for a known set of rows.',
'SQLSTATE 40001 (serialization failure) at Repeatable Read or Serializable.',
'Retrying only the failed statement. Retry the whole transaction, including the reads and decisions.',
'Use a bounded retry with backoff and keep external side effects outside the retried block.'],
code:`conn.isolation_level = psycopg.IsolationLevel.SERIALIZABLE
for attempt in range(5):
    try:
        with conn.transaction():
            book_if_free(conn)
        break
    except psycopg.errors.SerializationFailure:
        time.sleep(0.05 * 2**attempt)
else:
    raise RuntimeError("booking still conflicting")`,
q:[['At Read Committed, two SELECTs in one transaction can differ because:',['Each statement takes a new snapshot','Reads are dirty','Indexes are stale'],0,'Another transaction may commit between them.']],
ex:'In two psql sessions, repeat a SELECT at Read Committed and at Repeatable Read while the other session updates the row.'},
'anomalies':{pre:['isolation levels'],ref:['transaction-iso.html'],s:[
'Wrong results caused by interleaving: dirty, non-repeatable and phantom reads, lost updates and write skew.',
'Naming them tells you which protection you need.',
'Lost update: two requests read 10, both write 11. Write skew: two doctors each see the other on call and both go off call, updating different rows.',
'They arise between a read and a later write that depends on it.',
'Counters, stock, seat booking, on-call rules.',
'Fix with an atomic UPDATE, a constraint, a row lock or Serializable. Prefer the simplest that protects the rule.',
'No error is raised for a lost update at Read Committed; the data is just wrong.',
'Believing that wrapping read-then-write in a transaction is enough.',
'Write `SET n = n + 1`, and test with concurrent requests.'],
code:`-- unsafe: read n in the app, then UPDATE ... SET n = 11
UPDATE counters SET n = n + 1 WHERE id = 1 RETURNING n;`,
q:[['Two different rows are updated and a rule across them breaks. This is:',['A dirty read','Write skew','A deadlock'],1,'Snapshot isolation does not prevent it; Serializable does.']],
ex:'Reproduce a lost update with two threads, then fix it two ways.'},
'MVCC':{pre:['ACID'],ref:['mvcc-intro.html','routine-vacuuming.html'],s:[
'Multiversion concurrency control: updates create new row versions.',
'Readers can see a consistent snapshot without blocking writers.',
'Each row version records the transaction that created it (xmin) and removed or locked it (xmax). Your snapshot decides which version is visible. VACUUM later reclaims dead versions.',
'Heap tables hold the versions; autovacuum cleans them in the background.',
'Serving reads while writes continue.',
'Great read concurrency, paid for with dead rows and vacuum work.',
'A long-open transaction stops cleanup, so tables and indexes bloat.',
'Thinking MVCC means no locks. Two writers of one row still wait.',
'Monitor old and idle-in-transaction sessions; leave autovacuum on.'],
code:`SELECT xmin, xmax, * FROM accounts WHERE id = 1;
SELECT pid, state, xact_start FROM pg_stat_activity ORDER BY xact_start;`,
q:[['A table keeps growing although its row count is stable. What do you check first?',['Long-running transactions blocking vacuum','DNS','The isolation level of reads only'],0,'Old snapshots keep dead versions needed.']],
ex:'Update a row and watch xmin change.'},
'optimistic and pessimistic locking':{pre:['anomalies'],ref:['explicit-locking.html'],s:[
'Pessimistic locking locks before changing; optimistic locking checks at write time that nothing changed.',
'Both stop one request silently overwriting another.',
'SELECT ... FOR UPDATE holds a row lock until commit or rollback. The optimistic way updates WHERE version matches and treats zero rows as a conflict.',
'The lock lives in PostgreSQL; the version column is checked by your query.',
'Wallets and job claiming (FOR UPDATE SKIP LOCKED) versus edit forms.',
'Pessimistic suits frequent conflicts but makes others wait. Optimistic suits rare conflicts but needs a retry or a user message.',
'Holding a lock during a slow external call stalls other requests.',
'Ignoring the updated row count.',
'Lock as late and as briefly as possible; set lock_timeout.'],
code:`UPDATE docs SET body = %s, version = version + 1
WHERE id = %s AND version = %s;  -- rowcount 0 means conflict`,
q:[['A user edits a form for five minutes. Which fits?',['FOR UPDATE for five minutes','A version check on save','No protection'],1,'Do not hold database locks across user think time.']],
ex:'Add a version column to an update endpoint and return HTTP 409 on conflict.'},
'deadlocks':{pre:['optimistic and pessimistic locking'],ref:['explicit-locking.html'],s:[
'Transactions waiting on each other in a cycle.',
'Locks protect data, but taking them in different orders can create a cycle.',
'A locks row 1 and wants 2; B locks 2 and wants 1. After deadlock_timeout (1s by default) PostgreSQL checks for a cycle and aborts one transaction.',
'Detection is in the database; retry belongs in the application.',
'Opposite-direction transfers and batch updates.',
'A consistent lock order prevents most deadlocks but must be followed by every code path.',
'SQLSTATE 40P01 (deadlock_detected).',
'Raising timeouts instead of fixing lock order.',
'Lock rows in a fixed order, keep transactions short, and retry the whole transaction.'],
code:`SELECT id FROM accounts WHERE id IN (%s, %s) ORDER BY id FOR UPDATE;`,
q:[['Two transfers run A→B and B→A and deadlock. Best fix?',['Lock accounts in ID order','Add an index','Use a longer timeout'],0,'A single order removes the cycle.']],
ex:'Create a deadlock in two sessions, then remove it by ordering the locks.'}};

const fix=(n,o)=>Object.assign(TX[n],o);
const SETUP=`-- Practice setup: run once in an empty practice database
CREATE TABLE accounts(id int PRIMARY KEY, balance int NOT NULL CHECK (balance >= 0));
INSERT INTO accounts VALUES (1,100),(2,100);
CREATE TABLE counters(id int PRIMARY KEY, n int NOT NULL);
INSERT INTO counters VALUES (1,10);
CREATE TABLE doctors(name text PRIMARY KEY, on_call boolean NOT NULL);
INSERT INTO doctors VALUES ('a',true),('b',true);`;
fix('ACID',{edge:'A CHECK failure aborts the transaction; COMMIT then rolls back. An UPDATE matching no row is not an error, so check the affected row count. Each statement outside BEGIN is its own transaction.',perf:'Each commit normally waits for a WAL flush. Grouping related writes helps; very long transactions hurt.',
code:`-- psql
BEGIN;
UPDATE accounts SET balance = balance - 50 WHERE id = 1;
UPDATE accounts SET balance = balance - 500 WHERE id = 2;  -- CHECK fails
COMMIT;  -- reports ROLLBACK
SELECT * FROM accounts ORDER BY id;  -- both still 100

# psycopg 3: connect with autocommit=True, otherwise this block may only be a savepoint
with conn.transaction():
    conn.execute("UPDATE accounts SET balance = balance - 50 WHERE id = 1")`});
fix('isolation levels',{edge:'A Repeatable Read snapshot starts at the first real statement, not at BEGIN. Serializable protects a rule only if the transactions involved use it. Data read in a Serializable transaction is reliable only once it commits.',perf:'More contention means more retries. Short transactions and suitable indexes reduce false conflicts.',
code:`# conn = psycopg.connect(DSN, autocommit=True); import random, time, psycopg
conn.isolation_level = psycopg.IsolationLevel.SERIALIZABLE
def go_off_call(name):
    for attempt in range(5):
        try:
            with conn.transaction():  # retry reads, decision and write together
                n = conn.execute("SELECT count(*) FROM doctors WHERE on_call").fetchone()[0]
                if n > 1:
                    conn.execute("UPDATE doctors SET on_call=false WHERE name=%s", (name,))
            return
        except (psycopg.errors.SerializationFailure, psycopg.errors.DeadlockDetected):
            time.sleep(random.uniform(0, 0.05 * 2**attempt))
    raise RuntimeError("still conflicting")`});
fix('anomalies',{edge:'At Repeatable Read, the lost update below fails with 40001 in the second session instead of silently overwriting. Write skew still succeeds there.',perf:'An atomic UPDATE needs one round trip and holds the row lock briefly.',
code:`-- Lost update at Read Committed (A and B are two psql sessions)
A: BEGIN; SELECT n FROM counters WHERE id=1;  -- 10
B: BEGIN; SELECT n FROM counters WHERE id=1;  -- 10
A: UPDATE counters SET n=11 WHERE id=1; COMMIT;
B: UPDATE counters SET n=11 WHERE id=1; COMMIT;  -- one increment lost
-- Fix: UPDATE counters SET n = n + 1 WHERE id=1;

-- Write skew at Repeatable Read
A: BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT count(*) FROM doctors WHERE on_call;
B: BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT count(*) FROM doctors WHERE on_call;
A: UPDATE doctors SET on_call=false WHERE name='a'; COMMIT;
B: UPDATE doctors SET on_call=false WHERE name='b'; COMMIT;  -- nobody on call`});
fix('MVCC',{edge:'Reads and writes do not block each other, but schema changes taking ACCESS EXCLUSIVE do block reads. A nonzero xmax can come from a row lock or a rolled-back change, so it does not prove deletion. Replication slots and prepared transactions can also hold back cleanup.',perf:'Dead row versions cost space and scan time. Plain VACUUM makes space reusable; VACUUM FULL rewrites and locks the table.',
code:`SELECT xmin, xmax, * FROM accounts WHERE id = 1;
UPDATE accounts SET balance = balance WHERE id = 1;
SELECT xmin, * FROM accounts WHERE id = 1;  -- a new xmin
SELECT pid, state, xact_start FROM pg_stat_activity
WHERE xact_start IS NOT NULL ORDER BY xact_start;`});
fix('optimistic and pessimistic locking',{edge:'Row locks do not block a plain SELECT. FOR UPDATE locks existing rows only and cannot stop an insert; use a unique constraint or Serializable. NOWAIT errors instead of waiting.',perf:'Waiting locks limit throughput on popular rows. SKIP LOCKED lets workers claim different jobs.',
code:`-- Pessimistic: session B waits at FOR UPDATE until A commits
A: BEGIN; SELECT balance FROM accounts WHERE id=1 FOR UPDATE;
B: BEGIN; SELECT balance FROM accounts WHERE id=1 FOR UPDATE;  -- waits
A: UPDATE accounts SET balance=balance-10 WHERE id=1; COMMIT;
B: COMMIT;
-- Optimistic
ALTER TABLE accounts ADD version int NOT NULL DEFAULT 1;
UPDATE accounts SET balance=90, version=version+1
WHERE id=1 AND version=1;  -- "UPDATE 0" means conflict`});
fix('deadlocks',{edge:'Plain UPDATEs can deadlock without any explicit locking. A lock wait that is not a cycle is not detected and can wait indefinitely, so set lock_timeout.',perf:'The check runs only after waiting deadlock_timeout, because it is relatively expensive.',
code:`A: BEGIN; UPDATE accounts SET balance=balance-1 WHERE id=1;
B: BEGIN; UPDATE accounts SET balance=balance-1 WHERE id=2;
A: UPDATE accounts SET balance=balance+1 WHERE id=2;  -- waits
B: UPDATE accounts SET balance=balance+1 WHERE id=1;  -- cycle: one is aborted
-- Prevention: each transaction locks in the same order first
BEGIN; SELECT id FROM accounts WHERE id IN (1,2) ORDER BY id FOR UPDATE;`,
q2:['A transaction fails with 40P01. What do you retry?',['Only the last statement','The whole transaction','Nothing, ever'],1,'The server rolled the transaction back.']});
fix('anomalies',{q2:['Which prevents two doctors both going off call?',['Repeatable Read','Serializable','Read Committed'],1,'Serializable detects the dependency; the loser must retry.']});
addLessons('Transactions',TX);
function lesson(s){const l=LESSONS[s.topic+'/'+s.name];if(!l)return'<p class="mut">No written lesson yet. Use your own source and record notes below.</p>';
if(l.full)return fullLesson(l);
if(l.deep)return deepLesson(l,s.d.n);
const id=n=>s.d.n+'/'+s.topic+'/'+n,sec=(h,t)=>t?`<h2>${h}</h2><p>${esc(t)}</p>`:'';
return`<article class="doc"><p class="mut">Before this: ${l.pre.map(p=>link(id(p))+(db.concepts[id(p)]?.studied?' ✓':' (not studied)')).join(', ')||'nothing required'}</p>
${l.s.map((t,i)=>sec(HEAD[i],t)).join('')}${sec('Edge cases',l.edge)}${sec('Performance',l.perf)}<h2>Examples</h2>${l.plain?'':`<details><summary>Practice tables</summary><pre>${esc(SETUP)}</pre></details>`}<pre>${esc(l.code)}</pre>
<h2>Check yourself</h2>${[...l.q,...(l.q2?[l.q2]:[])].map(([q,o,a,why])=>`<p>${esc(q)}</p>${o.map((x,i)=>`<details><summary>${esc(x)}</summary><p class="${i==a?'ac':'bad'}">${i==a?'Correct. '+esc(why):'Not correct. Try another.'}</p></details>`).join('')}`).join('')}
<h2>Exercise</h2><p>${esc(l.ex)} ${l.plain?'':'Use the practice tables and the example above.'}</p><div class="bar"><button data-make="lab">Start this in Engineering Lab</button><button class="pri" data-study>Mark as studied</button></div>
${l.plain?'':'<h2>In a project</h2><p>Real-Time Leaderboard: apply this when saving a score and its event under concurrent requests.</p>'}
<h2>References</h2>${l.ref.map(r=>`<p>${href(r.startsWith('http')?r:DOC+r)}</p>`).join('')}</article>`}

const plain=(topic,name,ref,s,edge,perf,code,q,ex)=>addLessons(topic,{[name]:{plain:true,pre:[],ref:[ref],s,edge,perf,code,q:[q],ex}});
plain('Request safety','idempotency keys','https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/',
['A client-chosen key that lets a server recognise a retry of the same operation.','A response can be lost after the work succeeded, so a blind retry may charge twice.','The server stores the key with a fingerprint of the request and the result. A repeat returns the stored result.','Key table with a unique constraint, written in the same transaction as the business change.','Payments, order creation, webhook handling.','Safe retries cost storage and an expiry policy.','Two copies arrive together: the unique constraint must pick one winner.','Checking for the key and then inserting in a separate step.','Scope keys per caller, reject a reused key with a different body, and set a retention period.'],
'If the side effect is in another service, pass an idempotency key to it too.','One indexed lookup per write.',
`CREATE TABLE idem(caller text, key text, body_hash text NOT NULL, response jsonb, PRIMARY KEY (caller, key));
BEGIN;
INSERT INTO idem(caller,key,body_hash) VALUES ('c1','k-42','abc') ON CONFLICT DO NOTHING;
-- 1 row: do the work and store the response. 0 rows: return the stored one.
COMMIT;`,['Where should the key be recorded?',['In the same transaction as the change','In a log after responding','Only in the client'],0,'Both commit or neither does.'],'Build a POST /orders handler that is safe to retry.');
plain('Request safety','timeouts','https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/',
['A limit on how long you wait for an operation.','Without one, a slow dependency holds threads and connections until your service stalls.','Set separate connect and request limits, and pass the remaining time budget to downstream calls.','Every network boundary: client, gateway, service, database.','HTTP clients, database statements, lock waits.','Too short fails healthy requests; too long lets failures pile up.','A timeout does not tell you whether the work happened.','Using library defaults, which may be unlimited.','Base limits on measured latency, retry only safe operations, and use backoff with jitter.'],
'Retries at several layers multiply load.','Track how often each timeout fires.',
`async with asyncio.timeout(2):   # Python 3.11+
    await client.get(url)`,['A write timed out. What do you know?',['It failed','It succeeded','Either is possible'],2,'The reply, not necessarily the work, was missed.'],'Add timeouts to one outbound call and test it against a slow stub.');
plain('Request safety','rate limits and quotas','https://www.rfc-editor.org/rfc/rfc6585',
['A cap on how many requests a caller may make in a period.','It protects capacity and stops one caller starving others.','A token bucket refills at a steady rate and allows bursts up to its size. Excess requests get 429, optionally with Retry-After.','At the gateway or in middleware, with shared state when there are several instances.','Public APIs, login attempts, expensive endpoints.','Local counters are fast but inexact across instances.','If the limiter store is down, you must choose to allow or reject.','Limiting only by IP address.','Choose the caller identity deliberately and tell clients when to retry.'],
'Fixed windows allow a double burst at the boundary.','Keep the check to one atomic operation.',
`def allow(b, now, rate=5, size=10):
    b['tokens'] = min(size, b['tokens'] + (now - b['at']) * rate); b['at'] = now
    if b['tokens'] < 1: return False
    b['tokens'] -= 1; return True`,['Which status means too many requests?',['403','429','503'],1,'RFC 6585 defines 429.'],'Implement a token bucket with tests for bursts and refill.');
plain('Indexing','B-trees','https://www.postgresql.org/docs/18/btree.html',
['A balanced, sorted tree and the default PostgreSQL index type.','It finds matching rows without reading the whole table.','Searches descend from the root to a leaf; linked leaves support range scans.','A separate structure that points to table rows.','Equality, ranges and ordering on columns such as ids and timestamps.','Faster reads cost extra storage and slower writes.','Updates and deletes can leave bloat.','Indexing every column, or expecting an index to help when most rows match.','Index for real queries and confirm with EXPLAIN.'],
'A leading wildcard such as LIKE \'%abc\' cannot use an ordinary B-tree search.','Lookups grow with tree height, which rises slowly.',
`CREATE TABLE events(id bigserial PRIMARY KEY, user_id int, at timestamptz DEFAULT now());
INSERT INTO events(user_id) SELECT g % 1000 FROM generate_series(1,100000) g;
CREATE INDEX ON events(user_id, at);
EXPLAIN ANALYZE SELECT * FROM events WHERE user_id = 7 ORDER BY at;`,['What does an index make slower?',['Writes','Primary key lookups','Range reads'],0,'Each affected index must be maintained.'],'Compare the query plan before and after adding an index.');
