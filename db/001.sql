CREATE TABLE IF NOT EXISTS providers(id text PRIMARY KEY, metadata jsonb NOT NULL, checked timestamptz, success timestamptz, observed timestamptz, state text NOT NULL DEFAULT 'pending');
CREATE TABLE IF NOT EXISTS market_observations(
 source text REFERENCES providers, asset text NOT NULL, observed timestamptz NOT NULL,
 published timestamptz, ingested timestamptz NOT NULL, available timestamptz NOT NULL,
 value double precision NOT NULL, unit text NOT NULL, currency text, region text NOT NULL,
 category text NOT NULL, quality text NOT NULL, provenance jsonb NOT NULL, url text NOT NULL,
 PRIMARY KEY(source,asset,observed,available));
CREATE INDEX IF NOT EXISTS market_time ON market_observations(observed DESC,available DESC);
CREATE TABLE IF NOT EXISTS event_clusters(id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS news_events(id text PRIMARY KEY, source text REFERENCES providers, url text NOT NULL,
 observed timestamptz NOT NULL, published timestamptz NOT NULL, ingested timestamptz NOT NULL, available timestamptz NOT NULL,
 region text NOT NULL, category text NOT NULL, quality text NOT NULL, data jsonb NOT NULL);
CREATE INDEX IF NOT EXISTS news_time ON news_events(available DESC, published DESC);
CREATE TABLE IF NOT EXISTS scientific_developments(id text PRIMARY KEY REFERENCES news_events, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS worker_executions(id text PRIMARY KEY, started timestamptz NOT NULL, status text NOT NULL, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS indicator_snapshots(id text PRIMARY KEY, calculated timestamptz NOT NULL, version text NOT NULL, data jsonb NOT NULL);
CREATE INDEX IF NOT EXISTS snapshot_time ON indicator_snapshots(calculated DESC);
CREATE TABLE IF NOT EXISTS risk_assessments(id text PRIMARY KEY REFERENCES indicator_snapshots, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS hypotheses(id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS evidence(id text PRIMARY KEY, hypothesis text REFERENCES hypotheses, event text REFERENCES news_events, position text CHECK(position IN ('support','contradict')), data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS ai_results(id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS backtests(id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS budgets(day date PRIMARY KEY, reserved numeric NOT NULL);
CREATE TABLE IF NOT EXISTS subscribers(id text PRIMARY KEY, sent timestamptz, alert text);
CREATE TABLE IF NOT EXISTS telegram_updates(id text PRIMARY KEY, received timestamptz DEFAULT now());
