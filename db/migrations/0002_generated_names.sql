-- STEP 7: the names a run gave, one row per name, joined to agent_runs by run_id.
-- Ordered by run so "show me run X's five names" reads one small range.
CREATE TABLE IF NOT EXISTS generated_names
(
    run_id    UUID,
    at        DateTime64(3, 'UTC'),
    position  UInt8,                       -- 1..5, the order the agent gave them
    name      String,
    rationale String DEFAULT '',
    domain    String DEFAULT '',           -- e.g. 'flarely.com', once the domain check exists
    domain_free Nullable(Bool)
)
ENGINE = MergeTree
ORDER BY (run_id, position)
