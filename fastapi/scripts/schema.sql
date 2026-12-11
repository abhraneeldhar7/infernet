CREATE TABLE IF NOT EXISTS users (
    user_id       uuid        PRIMARY KEY,
    clerk_user_id text        NOT NULL UNIQUE,
    email         text        NOT NULL,
    name          text,
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workspaces (
    workspace_id uuid        PRIMARY KEY,
    name         text        NOT NULL,
    owner_id     uuid        NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_workspaces_owner_id ON workspaces (owner_id);

CREATE TABLE IF NOT EXISTS workspace_members (
    workspace_id uuid        NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    user_id      uuid        NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    role         text        NOT NULL DEFAULT 'member',
    created_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id)
);

CREATE INDEX IF NOT EXISTS ix_workspace_members_user_id ON workspace_members (user_id);

CREATE TABLE IF NOT EXISTS user_providers (
    provider_id   uuid        PRIMARY KEY,
    workspace_id  uuid        NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    provider_key  text        NOT NULL,
    name          text,
    encrypted_key text        NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_user_providers_workspace_id ON user_providers (workspace_id);

CREATE TABLE IF NOT EXISTS models (
    model_id           text        NOT NULL,
    user_provider_id   uuid        NOT NULL REFERENCES user_providers (provider_id) ON DELETE CASCADE,
    provider_key       text        NOT NULL,
    display_name       text,
    context_window     bigint,
    max_output_tokens  bigint,
    output_modalities  text        NOT NULL DEFAULT 'text',
    supports_streaming boolean     NOT NULL DEFAULT true,
    supports_tools     boolean     NOT NULL DEFAULT false,
    is_deprecated      boolean     NOT NULL DEFAULT false,
    indexed_at         timestamptz NOT NULL DEFAULT now(),
    created_at         timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (model_id, user_provider_id)
);

CREATE INDEX IF NOT EXISTS ix_models_user_provider_id ON models (user_provider_id);
CREATE INDEX IF NOT EXISTS ix_models_provider_key ON models (provider_key);

CREATE TABLE IF NOT EXISTS cards (
    card_id             uuid          PRIMARY KEY,
    workspace_id        uuid          NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    owner_id            uuid          NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    provider_id         uuid          NOT NULL REFERENCES user_providers (provider_id) ON DELETE CASCADE,
    name                text          NOT NULL,
    model_id            text,
    status              text          NOT NULL DEFAULT 'active',
    key_hash            text          NOT NULL UNIQUE,
    token_quota_daily   bigint,
    token_quota_monthly bigint,
    max_output_tokens   bigint,
    soft_threshold_pct  integer       NOT NULL DEFAULT 80,
    reserved_tokens     bigint        NOT NULL DEFAULT 0,
    reserved_at         timestamptz,
    created_at          timestamptz   NOT NULL DEFAULT now(),
    updated_at          timestamptz   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_cards_workspace_id ON cards (workspace_id);
CREATE INDEX IF NOT EXISTS ix_cards_provider_id ON cards (provider_id);

CREATE TABLE IF NOT EXISTS model_prices (
    provider_key        text           NOT NULL,
    model_id            text           NOT NULL,
    match_key           text           NOT NULL,
    input_per_1m        numeric(18,8)  NOT NULL DEFAULT 0,
    output_per_1m       numeric(18,8)  NOT NULL DEFAULT 0,
    cached_input_per_1m numeric(18,8)  NOT NULL DEFAULT 0,
    cache_write_per_1m  numeric(18,8)  NOT NULL DEFAULT 0,
    reasoning_per_1m    numeric(18,8),
    context_window      bigint,
    max_output_tokens   bigint,
    source              text           NOT NULL DEFAULT 'litellm',
    last_synced_at      timestamptz    NOT NULL DEFAULT now(),
    PRIMARY KEY (provider_key, model_id)
);

CREATE INDEX IF NOT EXISTS ix_model_prices_match_key ON model_prices (match_key);

CREATE TABLE IF NOT EXISTS usage_logs (
    usage_id            uuid           PRIMARY KEY,
    request_id          text           NOT NULL UNIQUE,
    workspace_id        uuid           NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    card_id             uuid           NOT NULL REFERENCES cards (card_id) ON DELETE CASCADE,
    provider_id         uuid           NOT NULL REFERENCES user_providers (provider_id) ON DELETE CASCADE,
    model_id            text           NOT NULL,
    status              text           NOT NULL DEFAULT 'ok',
    http_status         integer,
    error_code          text,
    finish_reason       text,
    streamed            boolean        NOT NULL DEFAULT false,
    input_tokens        bigint         NOT NULL DEFAULT 0,
    output_tokens       bigint         NOT NULL DEFAULT 0,
    cached_input_tokens bigint         NOT NULL DEFAULT 0,
    reasoning_tokens    bigint         NOT NULL DEFAULT 0,
    cache_write_tokens  bigint         NOT NULL DEFAULT 0,
    total_tokens        bigint         NOT NULL DEFAULT 0,
    price_snapshot      text,
    cost_usd            numeric(18,8)  NOT NULL DEFAULT 0,
    cost_source         text           NOT NULL DEFAULT 'calculated',
    latency_ms          integer,
    ttft_ms             integer,
    created_at          timestamptz    NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_usage_logs_card_created ON usage_logs (card_id, created_at);
CREATE INDEX IF NOT EXISTS ix_usage_logs_workspace_created ON usage_logs (workspace_id, created_at);
CREATE INDEX IF NOT EXISTS ix_usage_logs_model_created ON usage_logs (model_id, created_at);

CREATE TABLE IF NOT EXISTS system_logs (
    log_id       uuid        PRIMARY KEY,
    workspace_id uuid        NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    actor_id     uuid        REFERENCES users (user_id) ON DELETE SET NULL,
    entity_type  text        NOT NULL,
    entity_id    uuid        NOT NULL,
    action       text        NOT NULL,
    changes      text,
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_system_logs_workspace_created ON system_logs (workspace_id, created_at);
CREATE INDEX IF NOT EXISTS ix_system_logs_entity ON system_logs (entity_type, entity_id, created_at);
