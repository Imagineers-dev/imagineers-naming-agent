-- STEP 6: one row per agent run (one brief in, names out), from any source: the test bench,
-- an eval case, or the live app. Append-only, so MergeTree ordered by time is all we need.
-- The brief is kept for 90 days only (TTL): see the brief-privacy open question in Galley.
CREATE TABLE IF NOT EXISTS agent_runs
(
    run_id        UUID,
    session_id    String,
    at            DateTime64(3, 'UTC'),
    source        LowCardinality(String),   -- 'bench' | 'eval' | 'live' | 'dev'
    agent_variant LowCardinality(String),   -- which prompt/model variant ran (ablations)
    model         LowCardinality(String),
    git_sha       String,
    brief         String,
    brief_chars   UInt32,
    latency_ms    UInt32,
    input_tokens  UInt32,
    output_tokens UInt32,
    cost_usd      Float64,
    error         String DEFAULT ''
)
ENGINE = MergeTree
ORDER BY (at, run_id)
TTL toDateTime(at) + INTERVAL 90 DAY DELETE
