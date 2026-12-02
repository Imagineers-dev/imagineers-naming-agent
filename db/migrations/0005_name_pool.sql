-- STEP 10: the name pool behind "Get instant suggestions from past names". One row per name;
-- ReplacingMergeTree keeps the newest row for a name when parts merge (read with FINAL).
-- embedding + the vector_similarity index let you ask "which past names feel like this brief?"
-- 1536 is the size of OpenAI text-embedding-3-small; change it before the first insert if you
-- pick another embedding model. No brief text lives here: a founder's idea stays private.
CREATE TABLE IF NOT EXISTS name_pool
(
    name          String,
    updated_at    DateTime64(3, 'UTC'),
    source_run_id Nullable(UUID),
    tags          Array(LowCardinality(String)),
    embedding     Array(Float32),
    INDEX embedding_idx embedding TYPE vector_similarity('hnsw', 'cosineDistance', 1536)
)
ENGINE = ReplacingMergeTree(updated_at)
ORDER BY name
