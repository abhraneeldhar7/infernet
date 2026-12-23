CREATE TABLE IF NOT EXISTS users (
    user_id  varchar(255) PRIMARY KEY,
    email    varchar(320) NOT NULL,
    name     varchar(160) NOT NULL,
    avatar_url text,
    created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
    workspace_id uuid        PRIMARY KEY,
    name         varchar(80) NOT NULL,
    type         varchar(16) NOT NULL DEFAULT 'personal',
    logo_url     text        DEFAULT NULL,
    created_at   timestamptz NOT NULL,
    updated_at   timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_members (
    workspace_id uuid        NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    user_id      varchar(255) NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    role         varchar(16) NOT NULL,
    created_at   timestamptz NOT NULL,
    updated_at   timestamptz NOT NULL,
    PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS user_providers (
    provider_id   uuid        PRIMARY KEY,
    workspace_id  uuid        NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    owner_id     varchar(255) NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    provider_key  varchar(40) NOT NULL,
    name          varchar(80) NOT NULL,
    encrypted_key text,
    created_at    timestamptz NOT NULL,
    updated_at    timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS models (
    provider_key       varchar(40)  NOT NULL,
    model_id           varchar(200) NOT NULL,
    display_name       varchar(200) NOT NULL,
    model_type         varchar(20)  NOT NULL DEFAULT 'chat',
    context_window     bigint,
    max_output_tokens  bigint,
    output_modalities  varchar(20)[] NOT NULL DEFAULT '{"text"}',
    input_modalities   varchar(20)[] NOT NULL DEFAULT '{"text"}',
    supports_streaming boolean      NOT NULL,
    supports_tools     boolean      NOT NULL,
    is_deprecated      boolean      NOT NULL,
    input_per_1m        numeric(18,8) NOT NULL DEFAULT 0,
    output_per_1m       numeric(18,8) NOT NULL DEFAULT 0,
    cached_input_per_1m numeric(18,8) NOT NULL DEFAULT 0,
    cache_write_per_1m  numeric(18,8) NOT NULL DEFAULT 0,
    reasoning_per_1m    numeric(18,8) NOT NULL DEFAULT 0,
    audio_input_token_per_1m numeric(18,8) NOT NULL DEFAULT 0,
    audio_output_token_per_1m numeric(18,8) NOT NULL DEFAULT 0,
    image_input_token_per_1m numeric(18,8) NOT NULL DEFAULT 0,
    image_output_token_per_1m numeric(18,8) NOT NULL DEFAULT 0,
    image_per_unit      numeric(18,8) NOT NULL DEFAULT 0,
    audio_per_second    numeric(18,8) NOT NULL DEFAULT 0,
    video_per_second    numeric(18,8) NOT NULL DEFAULT 0,
    per_request         numeric(18,8) NOT NULL DEFAULT 0,
    last_synced_price_at timestamptz,
    indexed_at         timestamptz  NOT NULL,
    created_at         timestamptz  NOT NULL,
    PRIMARY KEY (provider_key, model_id)
);

CREATE TABLE IF NOT EXISTS cards (
    card_id             uuid         PRIMARY KEY,
    workspace_id        uuid         NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    owner_id            varchar(255) NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    name                varchar(80)  NOT NULL,
    inference           jsonb        NOT NULL DEFAULT '[]'::jsonb,
    status              varchar(16)  NOT NULL,
    key_hash            varchar(128) NOT NULL UNIQUE,
    token_limit         bigint,
    token_limit_window  varchar(16),
    created_at          timestamptz  NOT NULL,
    updated_at          timestamptz  NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_logs (
    usage_id            uuid          PRIMARY KEY,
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
    audio_input_tokens  bigint        NOT NULL,
    audio_output_tokens bigint        NOT NULL,
    image_input_tokens  bigint        NOT NULL,
    image_output_tokens bigint        NOT NULL,
    image_count         bigint        NOT NULL,
    audio_seconds       numeric(18,8) NOT NULL,
    video_seconds       numeric(18,8) NOT NULL,
    request_count       bigint        NOT NULL,
    total_tokens        bigint        NOT NULL,
    cost_usd            numeric(18,8) NOT NULL,
    cost_source         varchar(16)   NOT NULL,
    latency_ms          integer,
    created_at          timestamptz   NOT NULL
);

CREATE TABLE IF NOT EXISTS inbox_items (
    inbox_id     uuid         PRIMARY KEY,
    scope        varchar(16)  NOT NULL,
    kind         varchar(16)  NOT NULL,
    title        varchar(200) NOT NULL,
    content      text         NOT NULL,
    user_id      varchar(255) REFERENCES users (user_id) ON DELETE CASCADE,
    workspace_id uuid         REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    seen         boolean      NOT NULL DEFAULT false,
    created_at   timestamptz  NOT NULL
);

CREATE TABLE IF NOT EXISTS system_logs (
    log_id       uuid        PRIMARY KEY,
    workspace_id uuid        NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    actor_id     varchar(255) REFERENCES users (user_id) ON DELETE SET NULL,
    entity_type  varchar(40) NOT NULL,
    entity_id    uuid        NOT NULL,
    action       varchar(40) NOT NULL,
    created_at   timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id ON workspace_members (user_id);
CREATE INDEX IF NOT EXISTS idx_user_providers_workspace_id ON user_providers (workspace_id);
CREATE INDEX IF NOT EXISTS idx_user_providers_owner_id ON user_providers (owner_id);
CREATE INDEX IF NOT EXISTS idx_cards_workspace_id ON cards (workspace_id);
CREATE INDEX IF NOT EXISTS idx_usage_logs_workspace_id ON usage_logs (workspace_id);
CREATE INDEX IF NOT EXISTS idx_usage_logs_card_id ON usage_logs (card_id);
CREATE INDEX IF NOT EXISTS idx_usage_logs_model_id ON usage_logs (model_id);
CREATE INDEX IF NOT EXISTS idx_usage_logs_created_at ON usage_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_inbox_items_scope ON inbox_items (scope);
CREATE INDEX IF NOT EXISTS idx_inbox_items_user_id ON inbox_items (user_id);
CREATE INDEX IF NOT EXISTS idx_inbox_items_workspace_id ON inbox_items (workspace_id);
CREATE INDEX IF NOT EXISTS idx_inbox_items_created_at ON inbox_items (created_at);
CREATE INDEX IF NOT EXISTS idx_system_logs_workspace_id ON system_logs (workspace_id);
CREATE INDEX IF NOT EXISTS idx_system_logs_entity_type ON system_logs (entity_type);
CREATE INDEX IF NOT EXISTS idx_system_logs_entity_id ON system_logs (entity_id);
