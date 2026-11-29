-- STEP 8: one row per guardrail decision. Matches what the Stay on topic guardrail already logs
-- to verdicts.jsonl (at, session, turn, chars, answer, confidence, provider, model), so that
-- log can be copied here as-is. The message itself is never stored, only its length.
CREATE TABLE IF NOT EXISTS guardrail_verdicts
(
    at          DateTime64(3, 'UTC'),
    guardrail   LowCardinality(String),    -- 'stay-on-topic', later others
    session_id  String,
    turn_id     String,
    chars       UInt32,
    answer      LowCardinality(String),    -- 'on_topic' | 'off_topic' | 'unclear'
    confidence  Float32,
    provider    LowCardinality(String),    -- 'jev' | 'openai'
    model       LowCardinality(String),
    latency_ms  UInt32 DEFAULT 0
)
ENGINE = MergeTree
ORDER BY (guardrail, at)
