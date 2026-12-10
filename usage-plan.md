# Cost, budget and limit implementation plan

Scope: costing, usage, budgets, limits and the two log tables. No routing, no
dashboard, no apps/store work.

Source: `idea.md` for intent, the code in `fastapi/app` for what already
exists, and the decisions confirmed in conversation.

---

## 1. Confirmed decisions

| Decision | Value |
| --- | --- |
| Primary currency | **USD only**. Other currencies are a display concern, later. |
| Budget unit | USD by default. Token mode is an optional per-card alternative. |
| Toggle | Enforcement uses one unit per card. Dashboards toggle display freely. |
| Card identity | one provider + one model + one virtual key. Provider/model stay required. |
| Price source | LiteLLM cost map, synced daily into our own table. Never called at runtime. |
| OpenRouter per-response cost | deferred. One cost path for MVP. Column reserved. |
| Logs | two separate tables, `system_logs` and `usage_logs`. |
| Ledger discipline | append only. Never updated, never recomputed. |

---

## 2. How the units actually work

This is the part most likely to get misread, so it is stated once here and
referenced everywhere else.

**Tokens are the measurement. Currency is the limit.**

- Every request records its token breakdown and its dollar cost.
- The card has exactly one active limit, and that limit has one unit.
- The unit is whatever the user set the limit in.

```
card.budget_mode = 'usd'    -> budget_usd_daily / budget_usd_monthly are enforced
                               spent = sum(usage_logs.cost_usd)
                               remaining_usd = limit - spent  (shown as is)

card.budget_mode = 'token'  -> token_quota_daily / token_quota_monthly enforced
                               spent = sum(usage_logs.total_tokens)
                               remaining_usd = still shown, derived, for display
```

Either way, both columns are always written to `usage_logs`. The mode only
chooses **which number is compared against a limit**, and **which column the
atomic reserve statement increments**.

The dashboard toggle is display only. It reads whichever column you ask for.
It never changes what is enforced.

**Why not enforce both at once.** Two live limits means two failure modes, two
error messages, and a user who cannot tell which one tripped. One limit per
card, whichever unit they chose. Flipping the mode is a settings change, not a
second concurrent cap.

---

## 3. Data model

Four new tables, plus columns on `cards`.

### 3.1 `model_prices`

The rate card. Written by the daily sync, read on every request.

```
model_id             text        -- as the provider lists it, for display
provider_key         text        -- 'openai', 'anthropic', 'deepseek', ...
match_key            text        -- normalized lookup form, indexed
input_per_1m         numeric(12,6)
output_per_1m        numeric(12,6)
cached_input_per_1m  numeric(12,6) default 0
cache_write_per_1m   numeric(12,6) default 0
reasoning_per_1m     numeric(12,6) null     -- falls back to output_per_1m
context_window       int null
max_output_tokens    int null
source               text        -- 'litellm' | 'manual'
last_synced_at       timestamptz
PRIMARY KEY (provider_key, model_id)
```

`source = 'manual'` rows are never overwritten by the sync. That is the whole
override mechanism: insert a row by hand, the daily job skips it.

`match_key` is resolved once at sync time, not on the request path. The
normalization has to cope with LiteLLM storing some models bare (`gpt-4o`,
`claude-sonnet-5`) and others prefixed (`deepseek/deepseek-chat`,
`moonshot/kimi-k2.6`). Rules, applied in order:

```
lowercase
strip a leading "<provider>/"
strip a trailing ":free" / ":beta"
strip a trailing date suffix  -YYYY-MM-DD  or  -YYYYMMDD  or  -v1:0
```

So `deepseek/deepseek-chat` and `deepseek-chat` both store `deepseek-chat`.
Lookup is `match_key = normalize(model_id)` plus `provider_key`, then a
provider-agnostic fallback on `match_key` alone, so an OpenRouter-hosted
`gpt-4o` still prices.

Seeding: rows come only from the sync. No JSON file in the repo. A model with
no row is simply unpriced.

### 3.2 `usage_logs`

One row per gateway request. Append only.

```
usage_id             uuid primary key
request_id           text unique          -- returned as x-infernet-request-id
workspace_id         uuid
card_id              uuid
provider_id          uuid
model_id             text

status               text        -- ok | error | aborted | limit_blocked | unpriced
http_status          int null
error_code           text null
finish_reason        text null
streamed             boolean

input_tokens         int default 0
output_tokens        int default 0
cached_input_tokens  int default 0
reasoning_tokens     int default 0
cache_write_tokens   int default 0
total_tokens         int default 0    -- stored, so token mode never sums in a query

price_snapshot       jsonb        -- the exact rates used, frozen
cost_usd             numeric(12,8) not null default 0
cost_source          text         -- provider_reported | calculated | unpriced

latency_ms           int null
ttft_ms              int null
created_at           timestamptz
```

Indexes: `(card_id, created_at)`, `(workspace_id, created_at)`,
`(model_id, created_at)`.

No prompt text, no response text. Privacy requirement, non negotiable.

`price_snapshot` is why a stored cost can be re-derived years later. Prices
move; a snapshot does not. Without it, any recompute silently rewrites history
and stops matching the provider invoice.

### 3.3 `system_logs`

Who changed what. Kept forever.

```
log_id        uuid primary key
workspace_id  uuid
actor_id      uuid null          -- null for system actions
entity_type   text               -- user | workspace | provider | card
entity_id     uuid
action        text               -- created | updated | deleted | paused | resumed
changes       jsonb              -- field level diff, secrets excluded
created_at    timestamptz
```

Indexes: `(workspace_id, created_at)`, `(entity_type, entity_id, created_at)`.

`changes` never contains `encrypted_key`, key hashes, or any secret. Only field
names and non-secret values.

### 3.4 Columns added to `cards`

```
budget_mode          text default 'usd'  -- 'usd' | 'token'
budget_usd_daily     numeric(12,8) null
budget_usd_monthly   numeric(12,8) null
token_quota_daily    bigint null
token_quota_monthly  bigint null
max_output_tokens    int null
soft_threshold_pct   int default 80
reserved_usd         numeric(12,8) default 0    -- in flight estimate, usd mode
reserved_tokens      bigint default 0           -- in flight estimate, token mode
reserved_at          timestamptz null
```

`reserved_usd` and `reserved_tokens` are the only mutable counters. Spent
totals are always derived from `usage_logs`, so they cannot drift from the
ledger.

---

## 4. Price sync

`fastapi/scripts/sync_prices.py`, run daily. Not a service, not a scheduled
task inside the app.

```
1. GET https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json
2. For each entry with a chat mode and a cost:
       normalize the key -> match_key
       derive provider_key from the litellm prefix when present, else from the model family
       upsert unless source = 'manual'
3. UPDATE model_prices SET last_synced_at = now() WHERE source = 'litellm'
```

The file is 5.5 MB. It is fetched once a day into the database. It is never
fetched at request time. A failed run costs one day of price staleness, and
prices move on a scale of weeks, so there is no retry logic, no sync log
table, no alerting. One `last_synced_at` is enough to eyeball staleness.

Per-token to per-million: multiply by 1,000,000. LiteLLM stores per token.

---

## 5. Request lifecycle

Six stages, all of them inside `gateway_service`.

```
resolve -> estimate -> reserve -> call -> meter -> settle
             |                                |
             +------ 402 when no headroom ----+
```

### 5.1 Resolve

The card and provider already arrive from `deps.get_gateway_caller`. New work
is price lookup.

- Price found: continue.
- Price missing, card has a limit: reject `422 price_unknown`.
- Price missing, card has no limit: allow, record `cost_source = 'unpriced'`,
  `cost_usd = 0`. Nothing is silently impossible to spend against.

### 5.2 Estimate and reserve

```
estimated_output = min(body.max_tokens, card.max_output_tokens) or 1024
estimated_input  = this card's last usage_logs input_tokens, or len(chars)//4
```

The estimate is an upper bound, not an accurate figure. Using the card's own
last observed input size makes it self correcting after the first call.

The spent totals come from `usage_logs` and are read first. They are safe to
read outside the atomic statement, because a settled row never changes: the
only thing that moves between two concurrent requests is `reserved_usd`. So
read spent once, then let the single `UPDATE` do check and book together:

```sql
-- usd mode, :spent_daily and :spent_monthly read just above
UPDATE cards
   SET reserved_usd = reserved_usd + :est,
       reserved_at  = COALESCE(reserved_at, now())
 WHERE card_id = :card
   AND (:daily   IS NULL OR :spent_daily   + reserved_usd + :est <= :daily)
   AND (:monthly IS NULL OR :spent_monthly + reserved_usd + :est <= :monthly)
RETURNING reserved_usd;
```

Token mode is the same statement against `reserved_tokens` and the token
quotas. Add `reserved_tokens bigint default 0` to the card columns; it is the
token counterpart of `reserved_usd`.

Zero rows returned means denied. A read-then-write of *both* spent and
reserved would let N concurrent requests all pass against the same remaining
balance. Splitting them this way keeps the race closed and the statement to
one round trip, because the mutable half lives in one row.

On denial: write a `usage_logs` row with `status = 'limit_blocked'`,
`cost_usd = 0`, and return `402` with code `budget_exceeded`.

### 5.3 Call

Unchanged forwarding. Generate `request_id` first. For streaming, inspect each
SSE frame in passing for the usage block; do not buffer.

### 5.4 Meter

`app/providers/usage.py`, one function, the only token parser in the codebase:

```
prompt_tokens                              -> input_tokens
completion_tokens                          -> output_tokens
prompt_tokens_details.cached_tokens        -> cached_input_tokens
completion_tokens_details.reasoning_tokens -> reasoning_tokens
prompt_cache_hit_tokens        (deepseek)  -> cached_input_tokens
cache_read_input_tokens        (anthropic) -> cached_input_tokens
cache_creation_input_tokens    (anthropic) -> cache_write_tokens
total_tokens                                            -> total_tokens (computed if absent)
```

No usage block at all: `cost_source = 'calculated'` from a `len(text)//4`
fallback, marked honestly rather than written as zero.

### 5.5 Settle

In `finally`, always. A disconnected stream still cost money.

```
cost = cost_of(price_snapshot, tokens)
insert usage_logs row
UPDATE cards SET reserved_usd = reserved_usd - :est,
                 reserved_at  = NULL
```

Insert and release in one transaction. If the insert fails the reservation is
still released, so a database blip never permanently locks a card.

### 5.6 Money math

`pricing_service.cost_of`, the only place a number becomes currency:

```
billable_input = input_tokens - cached_input_tokens - cache_write_tokens
cost = (billable_input * input_per_1m
      + cached_input   * cached_input_per_1m
      + cache_write    * cache_write_per_1m
      + output         * output_per_1m) / 1_000_000
```

The subtraction is the single most important line in the system. Cached tokens
are already counted inside input tokens, and cached input is roughly ten times
cheaper. Charging full input rate for them overcharges every cached request,
never raises an error, and is the most common billing bug in gateways.

Reasoning tokens are a subset of output on OpenAI and Anthropic. Charge them
at `output_per_1m` unless `reasoning_per_1m` is set. Never add them on top.

---

## 6. API surface

Cards gain limit fields. No new router for creation or editing.

```
PATCH /workspaces/{ws}/cards/{card_id}
  budget_mode, budget_usd_daily, budget_usd_monthly,
  token_quota_daily, token_quota_monthly,
  max_output_tokens, soft_threshold_pct
```

Usage reads, one new router:

```
GET /workspaces/{ws}/cards/{card_id}/usage?range=today|1h|7d|30d|custom&from=&to=
    -> spent tokens and usd, request count, by status
GET /workspaces/{ws}/cards/{card_id}/usage/logs?range=...&limit=&cursor=
    -> the per request rows, no prompt or response text
GET /workspaces/{ws}/usage?range=...&group_by=card|model|provider
    -> the same aggregates across the workspace
```

`range` is a small enum, not a full query language. The custom case takes two
timestamps. That covers "today, last hour, custom" without building a query
builder.

Response headers on every gateway response, streamed or not:

```
x-infernet-request-id
x-infernet-usage-usd
x-infernet-budget-remaining-usd      (usd mode)
x-infernet-budget-remaining-tokens   (token mode)
```

Blocked requests carry them too, with `x-infernet-usage-usd: 0`.

---

## 7. Files

New:

```
fastapi/app/models/entities.py        ModelPrice, UsageLog, SystemLog, Card fields
fastapi/app/models/tables.py          register three tables
fastapi/app/repositories/entities.py  three repositories
fastapi/app/schemas/entities.py       limit fields, usage response shapes
fastapi/app/services/pricing_service.py     resolve_price, cost_of
fastapi/app/services/usage_service.py       record, aggregate ranges
fastapi/app/services/budget_service.py      estimate, reserve, release, sweep
fastapi/app/services/audit_service.py       write system_logs
fastapi/app/api/usage.py                    the three read endpoints
fastapi/app/providers/usage.py              normalize_usage
fastapi/scripts/sync_prices.py              the daily sync
```

Changed:

```
fastapi/app/services/gateway_service.py   the six stages
fastapi/app/api/gateway.py                limit errors, response headers
fastapi/app/api/cards.py                  limit fields on PATCH
fastapi/app/api/providers.py              system_logs on create/update/delete
fastapi/app/api/router.py                 include usage router
fastapi/scripts/schema.sql                three tables + card columns
fastapi/scripts/clean_slate.sql           drop order updated
```

`clean_slate.sql` must drop in dependency order: `usage_logs`, `system_logs`,
`cards`, `models`, `user_providers`, `workspaces`, `users`, `model_prices`
(`model_prices` has no foreign keys and can go anywhere).

---

## 8. Build order

Each step leaves the gateway working end to end.

1. **Schema.** Three tables, card columns, both SQL files consistent.
2. **Prices.** Entity, repository, `sync_prices.py`, `resolve_price`, `cost_of`.
   Verify one real model resolves and a known token count produces a known cost.
3. **Usage ledger, non streaming.** `normalize_usage`, record, settle in
   `finally`. No budget yet.
4. **Budget admission.** Card fields, atomic reserve, 402, `limit_blocked` rows.
5. **Streaming settlement.** Usage from the final chunk, estimate when absent.
6. **Range queries and headers.** The three read endpoints, response headers.
7. **Reservation sweep.** Periodic release of stale `reserved_usd` and
   `reserved_tokens`.
8. **System logs.** `audit_service` wired into card, provider and workspace
   mutations.

Step 3 is the one that matters. A correct ledger with no budget is already
useful. A budget over a broken ledger is actively harmful, because it will
confidently block a card that never spent anything.

---

## 9. Exit criteria

- A non streaming call writes one `usage_logs` row with correct input, output,
  cached and reasoning tokens, and a cost matching the price row.
- A streaming call does the same, and a disconnect mid stream still writes a
  row marked `aborted`.
- A card with a $0.01 daily limit allows calls until headroom is gone, then
  returns 402 `budget_exceeded` and writes a `limit_blocked` row at zero cost.
- Twenty parallel requests against a nearly exhausted card do not overshoot.
- The same holds in token mode against a token quota.
- A card with no limit and an unpriced model serves the request, recorded with
  `cost_source = 'unpriced'`.
- Changing a `model_prices` row does not change any recorded `cost_usd`.
- `usage_logs` contains no prompt or response text, ever.
- `system_logs` records a card create, rename and delete with the acting user.
