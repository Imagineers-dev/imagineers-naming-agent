-- STEP 9: one row per (eval run, case, grader). This is the table you'll query most:
-- "did the judge's pass rate move after my prompt change?" is a GROUP BY eval_run_id.
-- details holds whatever the grader explains (JSON text), so new graders need no migration.
CREATE TABLE IF NOT EXISTS eval_results
(
    eval_run_id   String,                  -- the .eve/evals/<start time> folder name
    at            DateTime64(3, 'UTC'),
    eval_name     LowCardinality(String),  -- 'core', 'stay-on-topic', ...
    case_id       String,
    agent_variant LowCardinality(String),
    git_sha       String,
    grader        LowCardinality(String),
    grader_kind   LowCardinality(String),  -- 'code' | 'judge' | 'human'
    judge_model   LowCardinality(String) DEFAULT '',
    score         Float64,
    passed        Bool,
    run_id        Nullable(UUID),          -- the agent_runs row this case produced, if logged
    details       String DEFAULT ''
)
ENGINE = MergeTree
ORDER BY (eval_name, eval_run_id, case_id, grader)
