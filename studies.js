// Beginner topic pages: problem, solution, diagram, example, question.
const box=(t,n='')=>`<div class="dg-box"><b>${t}</b>${n?`<span>${n}</span>`:''}</div>`;
const flow=steps=>`<div class="dg-flow">${steps.map(x=>box(...x)).join('<i aria-hidden="true">↓</i>')}</div>`;
const cols=list=>`<div class="dg-cols">${list.map(([h,steps])=>`<div><h3>${h}</h3>${flow(steps)}</div>`).join('')}</div>`;
const seq=(a,b,msgs)=>`<div class="dg-seq"><div class="dg-ends"><b>${a}</b><b>${b}</b></div>${msgs.map(([d,t])=>`<div class="dg-msg ${d}"><span>${t}</span></div>`).join('')}</div>`;
const bars=(h,parts)=>`<h3>${h}</h3><div class="dg-bars">${parts.map(([n,len])=>`<span class="dg-${n}" style="flex:${len}">${n} · ${len}</span>`).join('')}</div>`;
const GUIDES={
eventloop:{
problem:`<p>A Python server spends much of its time <b>waiting</b> for databases and other APIs. If it waits for one before starting the next, users queue up behind each other, like a single waiter standing in the kitchen until one meal is cooked.</p>`,
solution:`<p><code>asyncio</code> runs an <b>event loop</b>. When a task reaches an <code>await</code> that has to wait, it pauses, and the loop runs another task that is ready.</p>`,
diagram:flow([['Ready tasks','waiting for their turn'],['Event loop runs one','until it must wait or finishes'],['Task waits at await','the loop serves others meanwhile'],['Result arrives','task joins the ready queue again']]),
after:`<h2>In Python</h2><pre>import asyncio

async def work(name, seconds):
    print(name, "start")
    await asyncio.sleep(seconds)
    print(name, "done")

async def main():
    await asyncio.gather(work("A", 2), work("B", 1))

asyncio.run(main())</pre><p>It prints A start, B start, B done, A done, in about 2 seconds rather than 3, because both waits overlap.</p><h2>The mistake to avoid</h2><p><code>time.sleep()</code> or a blocking database call inside <code>async def</code> freezes every task. Use an async library, or <code>asyncio.to_thread()</code> for blocking I/O. Heavy calculation usually belongs in another process.</p>`,
q:`What happens if one task calls time.sleep(5)?`,
a:`The whole event loop stops for 5 seconds, including all other tasks.`},
request:{
diagram:seq('Your app','Server',[['r','1. DNS lookup first (asks a DNS resolver)'],['r','2. TCP: open connection'],['r','3. TLS: verify and encrypt'],['r','4. HTTP: GET /users'],['l','5. HTTP: 200 OK + data']]),
problem:`<p>Your app needs a list of users, but the data lives on another computer. Your app knows only a name, <code>api.example.com</code>. The network between you is shared, can lose messages, and strangers may be able to read them.</p><p>So you must find the server, connect to it, protect the conversation and say what you want.</p>`,
solution:`<p>Each step solves one of those problems:</p><ol><li><b>DNS</b> finds the server's IP address, like looking up a contact's number.</li><li><b>TCP</b> opens a connection that delivers data in order and resends what is lost.</li><li><b>TLS</b> checks the server's identity and encrypts the conversation.</li><li><b>HTTP</b> carries your request, such as <code>GET /users</code>, and the answer.</li></ol><p>This is the HTTPS path over TCP. HTTP/3 uses QUIC in place of TCP.</p>`,
after:`<h2>In Python</h2><pre>import requests

res = requests.get("https://api.example.com/users", timeout=5)
res.raise_for_status()   # turn 4xx and 5xx into an error
users = res.json()</pre><p>Always set a timeout, or a silent server can leave your program waiting.</p><h2>Why reuse matters</h2><p>Setting up a connection costs extra trips across the network. Keeping it open lets the next request skip DNS, TCP and TLS.</p>`,
q:`The server returns 500. Does requests.get raise an error by itself?`,
a:`No. Call raise_for_status() or check status_code.`},
cache:{
diagram:flow([['App needs user 7'],['Ask Redis','key user:7']])+cols([['Hit',[['Return the copy','database untouched']]],['Miss',[['Read database'],['Save in Redis','TTL 60 s'],['Return the user']]]]),
problem:`<p>A popular profile is read thousands of times but rarely changes. Asking the database the same question every time wastes work and can slow everything down.</p><p>It is like walking to the library each time you need one phone number, when you could write it on a note on your desk.</p>`,
solution:`<p><b>Cache-aside</b> keeps a temporary copy in fast memory, here Redis:</p><ol><li>Ask the cache.</li><li><b>Hit</b>: the copy is there, so return it.</li><li><b>Miss</b>: read the database, save a copy with an expiry time (<b>TTL</b>), then return it.</li></ol><p>The database remains the source of truth.</p>`,
after:`<h2>In Python</h2><pre>def get_user(user_id):
    key = f"user:{user_id}"
    cached = cache.get(key)
    if cached is not None:
        return json.loads(cached)          # hit
    user = db.find_user(user_id)           # miss
    if user is not None:
        cache.set(key, json.dumps(user), ex=60)
    return user</pre><h2>The catch: old data</h2><p>If a user changes their name, the cache may still hold the old one. After saving to the database, <b>delete</b> the cache key. A rare overlap of a read and a write can still put old data back, so keep the TTL as a safety limit.</p><p>Also plan for the cache being down: catch its errors and read the database, without letting the extra load overwhelm it.</p>`,
q:`You updated a user in the database. What should happen to the cached copy?`,
a:`Delete it. The next read misses and stores the fresh value.`},
cpu:{
problem:`<p>Your code says <code>total = 2 + 3</code>, but a processor cannot read Python. It only performs tiny machine instructions, one small operation at a time.</p>`,
solution:`<p>For each instruction the CPU repeats a cycle. The <b>program counter</b> remembers which instruction is next, and <b>registers</b> hold the values being used.</p>`,
diagram:flow([['Fetch','read the instruction from memory'],['Decode','work out what it asks'],['Execute','for example, add 2 and 3'],['Write back','store 5 in a register, then repeat']]),
after:`<h2>Why backends care</h2><p>Data in registers and CPU caches is reached far faster than data in main memory. One line of Python becomes many of these instructions.</p>`,
q:`What does the program counter hold?`,a:`The address of the next instruction.`},
program:{
problem:`<p>You write <code>python app.py</code>. The file is just text, so something must turn it into actions the computer can perform.</p>`,
solution:`<p>The operating system starts a <b>process</b> for Python. CPython, the standard Python, compiles your code into <b>bytecode</b> and then runs it.</p>`,
diagram:flow([['app.py','the text you wrote'],['Compile','checks syntax, makes bytecode'],['CPython interpreter','executes bytecode instructions'],['CPU','runs the interpreter’s machine code']]),
after:`<h2>Good to know</h2><p>The <code>__pycache__</code> folder stores bytecode of imported modules, so they load faster next time. A syntax error stops the file before any of it runs.</p>`,
q:`Does the CPU run Python bytecode directly?`,a:`No. The CPython interpreter, itself machine code, carries it out.`},
http:{
problem:`<p>A request reaches your server as bytes from the internet. Something must receive them and find the Python function that should answer.</p>`,
solution:`<p>Several layers each do one job. A common Python setup looks like this:</p>`,
diagram:flow([['Internet','routers forward packets to your server’s IP'],['Reverse proxy (Nginx)','often handles TLS and forwards'],['App server (Uvicorn)','reads HTTP and calls your app'],['Framework (FastAPI)','matches method and path'],['Your function','queries data, returns a response']]),
after:`<h2>In Python</h2><pre>from fastapi import FastAPI

app = FastAPI()

@app.get("/users/{user_id}")
def read_user(user_id: int):
    return {"id": user_id}</pre><h2>Debugging tip</h2><p>A 502 from the proxy often means it could not get a valid answer from your app server.</p>`,
q:`Which part chooses the function for GET /users/7?`,a:`The framework’s router.`},
tcp:{
problem:`<p>The network can lose or reorder data. Before talking, both sides need to know the other is listening and where each will start numbering its bytes.</p>`,
solution:`<p>TCP uses a <b>three-way handshake</b>. SYN means “let’s start numbering”, and ACK means “I received yours”.</p>`,
diagram:seq('Client','Server',[['r','SYN, seq = x'],['l','SYN-ACK, seq = y, ack = x + 1'],['r','ACK, ack = y + 1']]),
after:`<h2>Why three messages</h2><p>Each side sends its own starting number and gets it confirmed. The server combines its confirmation and its number in one message. Reusing connections avoids repeating this delay.</p>`,
q:`What does ack = x + 1 tell the client?`,a:`The server received its SYN and expects byte number x + 1 next.`},
schedule:{
problem:`<p>Many programs want the CPU, but one core runs one thread at a time. Who goes next, and for how long?</p>`,
solution:`<p>The <b>scheduler</b> decides. Suppose task A needs 5 units and B needs 2, with A first.</p>`,
diagram:bars('First come, first served',[['A',5],['B',2]])+bars('Round robin, turns of 2',[['A',2],['B',2],['A',3]]),
after:`<h2>The trade-off</h2><p>B finishes at 7 in the first plan and at 4 with round robin. Taking turns helps short tasks, but each switch costs time. The last A block is two turns in a row, since nothing else is waiting. Real schedulers are more advanced.</p>`,
q:`What goes wrong if turns are extremely short?`,a:`Too much time is spent switching instead of working.`},
btree:{
problem:`<p>Finding one user among millions by reading every row is slow, like searching a book page by page.</p>`,
solution:`<p>An index keeps keys <b>sorted in a shallow tree</b>. Each level narrows the search. This shows the B+ tree form many databases use.</p>`,
diagram:`<div class="dg-tree">${box('35 | 68','root')}<i aria-hidden="true">↓</i><div class="dg-leaves">${box('12 28','below 35')}${box('41 52','35 to 67')}${box('74 91','68 and up')}</div></div>`,
after:`<h2>Find 52</h2><p>52 is between 35 and 68, so follow the middle branch. The leaf leads to the row.</p><h2>The cost</h2><p>Inserts must update the index, and a full page splits in two. So add indexes for real queries, not for every column.</p><pre>CREATE INDEX idx_users_email ON users (email);</pre>`,
q:`Why not index every column?`,a:`Each index takes space and slows writes.`}
};
function studyPage(demo){
  const g=GUIDES[demo.id];
  return `<div class="lib-page vz-page"><div class="lib-crumb"><a href="#library">Topic Library</a></div><h1>${demo.title}</h1>
  <div class="vz-text"><h2>The problem</h2>${g.problem}<h2>The solution</h2>${g.solution}<figure class="dg">${g.diagram}</figure>${g.after}<h2>Check yourself</h2><details><summary>${g.q}</summary><p>${g.a}</p></details></div></div>`;
}
