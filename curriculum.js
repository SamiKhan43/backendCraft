const TAX=`#Computing and OS foundations
Processes and threads:process lifecycle;scheduling;context switching;signals;inter-process communication
Memory:stack and heap;virtual memory;paging and page cache;allocation;leaks and OOM behavior
I/O:blocking and non-blocking;epoll, kqueue, io_uring;buffering;fsync and durability;file descriptors
Concurrency:mutexes and semaphores;atomics;memory models;deadlocks and livelocks;race conditions;lock-free structures
Data structures in practice:hash tables;trees and tries;heaps and queues;probabilistic structures;complexity analysis
Linux tooling:shell;process inspection;network inspection;syscall tracing;resource limits
#Networking and protocols
Network fundamentals:IP and subnetting;routing;NAT;firewalls
Transport:TCP handshake and teardown;flow and congestion control;UDP;QUIC;sockets and keep-alive
Name resolution:DNS records;resolution and TTLs;DNS load balancing;service discovery
HTTP:methods and status codes;headers;caching semantics;HTTP/1.1;HTTP/2;HTTP/3;cookies;CORS
Transport security:TLS handshake;certificates and PKI;mTLS;certificate rotation
Traffic components:forward and reverse proxies;L4 and L7 load balancing;balancing algorithms;health checks;CDNs
Real-time:long polling;server-sent events;WebSockets;connection scaling
#Language and runtime engineering
@
Version control:Git internals;branching strategies;history rewriting;conflict resolution
#API design and communication
REST:resource modeling;status and error contracts;pagination;filtering and sorting;content negotiation
RPC:gRPC;Protocol Buffers;streaming modes;deadlines
GraphQL:schema design;resolvers;N+1 and batching;query cost limits
Contracts:OpenAPI;schema validation;versioning;backward compatibility;deprecation
Request safety:idempotency keys;timeouts;rate limits and quotas;conditional requests
Asynchronous APIs:webhooks;signature verification;long-running operations;AsyncAPI
Gateways:API gateway;backend for frontend;request aggregation
#Application architecture
Code design:modularity;coupling and cohesion;dependency injection;common design patterns
Structural styles:layered;hexagonal;modular monolith;microservices;serverless
Domain modeling:bounded contexts;aggregates;domain events;state machines
Request lifecycle:middleware;validation;serialization;error mapping;context propagation
Background work:job queues;cron and schedulers;batch jobs;workflow engines
Common capabilities:configuration;file uploads and object handling;email and notifications;search integration;multi-tenancy;internationalization and time zones
#Relational databases
Modeling:normalization;denormalization;keys and constraints;temporal data;soft deletes
SQL:joins;aggregation;window functions;CTEs;upserts
Indexing:B-trees;composite and covering indexes;partial and expression indexes;full-text and inverted indexes
Query performance:execution plans;planner statistics;slow query analysis;N+1 queries
Transactions:ACID;isolation levels;anomalies;MVCC;optimistic and pessimistic locking;deadlocks
Operations:connection pooling;online schema migrations;backups and point-in-time recovery;vacuum and maintenance;upgrades
Scaling:read replicas;replication lag;partitioning;sharding;failover
#Non-relational and specialized storage
Data models:key-value;document;wide-column;graph;time-series
Search engines:analyzers;relevance scoring;index design;reindexing
Object and block storage:object stores;presigned URLs;lifecycle policies;block and file storage
Analytical stores:columnar storage;OLTP and OLAP;warehouses and lakehouses
Vector stores:embeddings storage;approximate nearest neighbor indexes;hybrid search
Storage engine internals:write-ahead log;LSM trees;compaction;buffer pools
Datastore selection:access pattern modeling;consistency needs;operational cost
#Caching
Layers:client;CDN and edge;reverse proxy;in-process;distributed;database
Patterns:cache-aside;read-through;write-through;write-behind;refresh-ahead
Invalidation:TTLs;explicit purge;event-driven invalidation;versioned keys
Failure modes:stampede;penetration;avalanche;hot keys;stale reads
Cache operations:eviction policies;memory sizing;hit ratio analysis;clustering;persistence
Redis or Valkey:data types;pipelining;scripting;high availability
#Messaging and event streaming
Models:work queues;publish/subscribe;log-based streams
Delivery:at-most-once;at-least-once;effectively-once;acknowledgements;ordering
Consumers:consumer groups;partitioning;rebalancing;lag;backpressure
Failure handling:retries;dead-letter queues;poison messages;replay
Event design:schemas and registry;schema evolution;event notification and state transfer
Patterns:transactional outbox;inbox and deduplication;change data capture;event sourcing;CQRS
Brokers:Kafka;RabbitMQ;NATS;managed cloud queues
#Distributed systems
Failure model:partial failure;network partitions;crash and Byzantine faults;gray failure
Time and ordering:clock skew;logical clocks;vector clocks;hybrid logical clocks
Consistency:linearizability;sequential and causal;eventual;session guarantees;CAP and PACELC
Replication:single-leader;multi-leader;leaderless;quorums;conflict resolution;CRDTs
Partitioning:hash and range;consistent hashing;rebalancing;hot partitions
Consensus:Raft;Paxos;leader election;membership and gossip
Coordination:distributed locks;leases;fencing tokens;coordination services
Distributed transactions:two-phase commit;sagas;compensation;idempotency
#System design and scalability
Requirements:functional and non-functional;capacity estimation;constraints;trade-off records
Scaling:vertical and horizontal;statelessness;autoscaling;data scaling
Traffic management:rate limiting algorithms;load shedding;admission control;queue-based leveling
Service topology:service boundaries;synchronous and asynchronous coupling;service mesh;cell-based design
Global design:multi-region;active-passive and active-active;data residency;edge compute
Reusable building blocks:unique ID generation;counters;feeds and fan-out;geospatial indexing;deduplication
Evolution:strangler migration;dual writes and backfills;decommissioning
#Reliability and resilience
Targets:SLIs;SLOs;SLAs;error budgets
Resilience patterns:timeouts;retries with backoff and jitter;circuit breakers;bulkheads;fallbacks;graceful degradation
Availability:redundancy;failover;blast radius;dependency mapping
Recovery:RPO and RTO;restore testing;disaster recovery strategies
Lifecycle:readiness and liveness;graceful shutdown;connection draining
Verification:fault injection;chaos experiments;game days
#Authentication and authorization
Credentials:password hashing;account recovery;MFA;passkeys and WebAuthn
Sessions:server-side sessions;cookie attributes;fixation and hijacking;expiry and logout
Tokens:JWT structure;signing and key rotation;audience and expiry validation;refresh token rotation;revocation;sender-constrained tokens
OAuth:authorization code with PKCE;client credentials;device flow;scopes and consent;RFC 9700 practices
Federation:OpenID Connect;SAML;single sign-on;SCIM provisioning
Authorization models:RBAC;ABAC;relationship-based access;policy engines;object-level checks;tenant isolation
Machine identity:API keys;mTLS identity;workload identity
#Security engineering
Web and API risks:broken access control;injection;XSS;CSRF;SSRF;unsafe deserialization;mass assignment
Secure design:threat modeling;least privilege;defense in depth;secure defaults;fail-safe error handling
Cryptography:symmetric and asymmetric;hashing and MACs;encryption at rest and in transit;key management
Secrets:vaults;rotation;leak detection
Supply chain:dependency scanning;SBOMs;artifact signing;build integrity
Defense and detection:WAF;DDoS protection;abuse prevention;audit logs;security alerting
Data protection:PII classification;retention and deletion;masking;regulatory basics
#Testing and quality
Test levels:unit;integration;contract;end-to-end
Techniques:test doubles;property-based testing;fuzzing;mutation testing
Test environments:ephemeral dependencies;test data;determinism and flakiness
Non-functional testing:load;stress;soak;security testing
Code quality:code review;static analysis;refactoring;technical debt
#Observability
Logging:structured logs;correlation IDs;sampling and retention;redaction
Metrics:counters, gauges and histograms;percentiles;cardinality;RED and USE
Tracing:context propagation;spans;sampling strategies
Instrumentation:OpenTelemetry;collectors and pipelines
Alerting:symptom-based alerts;burn-rate alerts;noise reduction
Investigation:dashboards;error tracking;continuous profiling;synthetic checks
#Performance engineering
Measurement:latency and throughput;tail latency;benchmarking;Little’s law
Profiling:CPU;memory;I/O;lock contention;flame graphs
Optimization:batching;pooling;compression;serialization cost;parallelism
Capacity:saturation analysis;headroom planning;cost per request
#Infrastructure and cloud
Containers:images and layers;namespaces and cgroups;image hardening;registries
Kubernetes:workloads;services and ingress;configuration and secrets;requests and limits;probes;autoscaling;RBAC;operators
Cloud primitives:compute;VPC networking;managed data services;IAM
Serverless:functions;cold starts;limits;event triggers
Infrastructure as code:Terraform or OpenTofu;state management;drift;modules;policy checks
Cost:cost attribution;rightsizing;egress and storage costs
#Delivery and release
CI:build pipelines;test gating;caching;artifacts
CD:environment promotion;GitOps;approvals
Release strategies:rolling;blue-green;canary;feature flags;shadow traffic
Release safety:rollback and roll-forward;expand and contract migrations;progressive delivery
#Operations and engineering practice
Incidents:on-call;triage;mitigation;communication;postmortems
Operational readiness:runbooks;production readiness review;ownership;toil reduction
Documentation:design documents;decision records;API documentation
Collaboration:estimation;scoping;technical trade-off communication;mentoring
#Data engineering for backends
Pipelines:ETL and ELT;batch processing;orchestration
Stream processing:windows;watermarks;stateful processing;late data
Data quality:data contracts;validation;lineage;reconciliation
#AI and LLM integration
Model APIs:streaming responses;structured output;tool calling;token and cost budgets
Retrieval:chunking;embedding pipelines;reranking;permission-aware retrieval
Production concerns:evaluation;guardrails;prompt injection defense;fallbacks;tracing model calls
Agent systems:tool protocols such as MCP;durable execution;sandboxing`;
const LANG={
"Generic":"Language depth:type system;error handling;standard library;idioms\nRuntime:garbage collection;memory profiling;event loop or scheduler;startup behavior\nConcurrency models:thread pools;async/await;actors;channels;backpressure;cancellation\nDependencies:package management;version pinning;upgrades;build reproducibility",
"Go":"Go language:types and interfaces;generics;error wrapping;slices and maps;standard library;net/http\nGo runtime:GMP scheduler;garbage collector tuning;escape analysis;pprof;execution tracer\nGo concurrency:goroutines;channels;select;sync primitives;context cancellation;race detector;leak prevention\nGo toolchain:modules;build and cross-compile;go vet and linters;table-driven tests;benchmarks",
"Node.js and TypeScript":"TypeScript:structural typing;generics;narrowing;strict mode;runtime validation\nNode.js runtime:event loop phases;libuv thread pool;V8 garbage collection;heap snapshots;ESM and CommonJS\nNode concurrency:promises and async/await;streams and backpressure;worker threads;cluster;AbortController\nNode toolchain:package managers and lockfiles;build and transpile;linting;test runners;framework fundamentals",
"Python":"Python language:data model;type hints;decorators;generators;context managers;exceptions\nPython runtime:GIL and free-threading;reference counting and GC;CPython internals;profiling\nPython concurrency:asyncio;threading;multiprocessing;cancellation;WSGI and ASGI\nPython toolchain:virtual environments;packaging and lockfiles;linters and type checkers;pytest;framework fundamentals",
"Java":"Java language:type system and generics;collections;streams;exceptions;records and sealed types\nJVM:class loading;JIT compilation;garbage collectors;heap tuning;flight recorder\nJava concurrency:memory model;executors;virtual threads;CompletableFuture;concurrent collections\nJava toolchain:Maven or Gradle;dependency conflicts;testing;framework fundamentals",
"Rust":"Rust language:ownership and borrowing;lifetimes;traits and generics;Result and error handling;unsafe\nRust runtime:allocation model;async executors;Tokio;profiling\nRust concurrency:Send and Sync;async/await;channels;shared state;cancellation safety\nRust toolchain:Cargo and workspaces;features;clippy;testing;compile times"};
