CREATE TABLE IF NOT EXISTS users (
    user_id       uuid        PRIMARY KEY,
    clerk_user_id varchar(255) NOT NULL UNIQUE,
    email         varchar(320) NOT NULL,
    name          varchar(160),
    created_at    timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
    workspace_id uuid        PRIMARY KEY,
    name         varchar(80) NOT NULL,
    created_at   timestamptz NOT NULL,
    updated_at   timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_members (
    workspace_id uuid        NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    user_id      uuid        NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    role         varchar(16) NOT NULL,
    created_at   timestamptz NOT NULL,
    PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS user_providers (
    provider_id   uuid        PRIMARY KEY,
    workspace_id  uuid        NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    owner_id      uuid        NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    provider_key  varchar(40) NOT NULL,
    name          varchar(80),
    encrypted_key text        NOT NULL,
    created_at    timestamptz NOT NULL,
    updated_at    timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS models (
    provider_key       varchar(40)  NOT NULL,
    model_id           varchar(200) NOT NULL,
    display_name       varchar(200),
    context_window     bigint,
    max_output_tokens  bigint,
    output_modalities  text[]      NOT NULL DEFAULT '{"text"}',
    input_modalities   text[]      NOT NULL DEFAULT '{"text"}',
    supports_streaming boolean      NOT NULL,
    supports_tools     boolean      NOT NULL,
    is_deprecated      boolean      NOT NULL,
    indexed_at         timestamptz  NOT NULL,
    created_at         timestamptz  NOT NULL,
    PRIMARY KEY (provider_key, model_id)
);

CREATE TABLE IF NOT EXISTS cards (
    card_id             uuid         PRIMARY KEY,
    workspace_id        uuid         NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    owner_id            uuid         NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    provider_id         uuid         NOT NULL REFERENCES user_providers (provider_id) ON DELETE CASCADE,
    name                varchar(80)  NOT NULL,
    model_id            varchar(200),
    status              varchar(16)  NOT NULL,
    key_hash            varchar(128) NOT NULL UNIQUE,
    token_quota_daily   bigint,
    token_quota_monthly bigint,
    max_output_tokens   bigint,
    soft_threshold_pct  integer      NOT NULL,
    reserved_tokens     bigint       NOT NULL,
    reserved_at         timestamptz,
    created_at          timestamptz  NOT NULL,
    updated_at          timestamptz  NOT NULL
);

CREATE TABLE IF NOT EXISTS model_prices (
    provider_key        varchar(40)   NOT NULL,
    model_id            varchar(200)  NOT NULL,
    match_key           varchar(200)  NOT NULL,
    input_per_1m        numeric(18,8) NOT NULL,
    output_per_1m       numeric(18,8) NOT NULL,
    cached_input_per_1m numeric(18,8) NOT NULL,
    cache_write_per_1m  numeric(18,8) NOT NULL,
    reasoning_per_1m    numeric(18,8),
    context_window      bigint,
    max_output_tokens   bigint,
    source              varchar(40)   NOT NULL,
    last_synced_at      timestamptz   NOT NULL,
    PRIMARY KEY (provider_key, model_id)
);

CREATE TABLE IF NOT EXISTS usage_logs (
    usage_id            uuid          PRIMARY KEY,
    request_id          varchar(80)   NOT NULL UNIQUE,
    workspace_id        uuid          NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    card_id             uuid          NOT NULL REFERENCES cards (card_id) ON DELETE CASCADE,
    provider_id         uuid          NOT NULL REFERENCES user_providers (provider_id) ON DELETE CASCADE,
    model_id            varchar(200)  NOT NULL,
    status              varchar(16)   NOT NULL,
    http_status         integer,
    error_code          varchar(80),
    finish_reason       varchar(40),
    streamed            boolean       NOT NULL,
    input_tokens        bigint        NOT NULL,
    output_tokens       bigint        NOT NULL,
    cached_input_tokens bigint        NOT NULL,
    reasoning_tokens    bigint        NOT NULL,
    cache_write_tokens  bigint        NOT NULL,
    total_tokens        bigint        NOT NULL,
    price_snapshot      text,
    cost_usd            numeric(18,8) NOT NULL,
    cost_source         varchar(16)   NOT NULL,
    latency_ms          integer,
    ttft_ms             integer,
    created_at          timestamptz   NOT NULL
);

CREATE TABLE IF NOT EXISTS system_logs (
    log_id       uuid        PRIMARY KEY,
    workspace_id uuid        NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    actor_id     uuid        REFERENCES users (user_id) ON DELETE SET NULL,
    entity_type  varchar(40) NOT NULL,
    entity_id    uuid        NOT NULL,
    action       varchar(40) NOT NULL,
    changes      text,
    created_at   timestamptz NOT NULL
);
