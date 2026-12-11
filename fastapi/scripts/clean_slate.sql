-- clean slate. drops every infernet table and starts fresh.
-- paste into the neon sql editor. children go before parents so the drop order
-- never depends on the cascade behaviour.

BEGIN;

DROP TABLE IF EXISTS usage_logs;
DROP TABLE IF EXISTS system_logs;
DROP TABLE IF EXISTS model_prices;
DROP TABLE IF EXISTS cards;
DROP TABLE IF EXISTS models;
DROP TABLE IF EXISTS user_providers;
DROP TABLE IF EXISTS workspace_members;
DROP TABLE IF EXISTS workspaces;
DROP TABLE IF EXISTS users;

COMMIT;
