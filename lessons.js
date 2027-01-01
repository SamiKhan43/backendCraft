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
