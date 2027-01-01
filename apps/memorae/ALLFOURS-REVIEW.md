# Separate deployment review: All Fours forwarding

**Owner approved rollout on 2027-01-01. Live configuration and normal-message checks remain deployment gates.** Meta's callback URL and phone-number override must remain unchanged.

The current handler parses one incoming message and can accept unverified payloads when the app secret is missing or an exception occurs. This change fails closed, acknowledges authenticated callbacks immediately, forwards the exact original bytes and signature in the background, and sends ordinary messages through the existing Jarvis handler. Mixed payloads and bare STOP continue to reach Jarvis appropriately. An empty forwarding URL preserves the old parser's routing behavior; signature validation remains mandatory.

Configuration after approval:

- Verify the deployed source matches this repository before applying the patch.
- Confirm a working `whatsapp_app_secret` database setting or `WHATSAPP_APP_SECRET` environment secret before rollout. Missing configuration now rejects callbacks with 503; malformed signatures return 403.
- Preserve the existing webhook verification token. The unsafe hard-coded fallback is removed.
- Set `WHATSAPP_API_VERSION=v27.0`. The repository's hard-coded v19.0 is expired. Exercise normal Jarvis send/read/media paths on the owner's phone before enabling forwarding.
- Set `ALLFOURS_FORWARD_URL=https://all-fours-social-tt.awayne33.chatgpt.site/webhooks/whatsapp` only when the game is configured. Empty disables forwarding.
- Optionally set `ALLFOURS_JOB_SECRET` to the game's `WHATSAPP_JOB_SECRET` in server secrets to run queued work every thirty seconds. Keep the game's public alert opt-in disabled until HELP/JOIN/STOP and the runner pass live checks.

The forwarding request has a five-second timeout, one initial attempt plus three retries for network, 429 and 5xx failures, and no redirects. A game outage is isolated from normal Jarvis replies. Forwarding is memory-backed; a process restart or outage lasting past the retry window can lose an event. Duplicates are accepted and deduplicated by All Fours. Before enabling public alerts, monitor forwarding failures and review whether the production deployment needs a durable retry queue.

`npm test` passes nine tests using the existing parser and mock transports. Tests cover missing/bad signatures, unchanged disabled routing, mixed messages, STOP routing, raw bytes, timeout/retries, immediate acknowledgment while the game endpoint is unavailable, and the optional authenticated job runner. Syntax checks also pass. Full live WhatsApp behavior is not yet verified; no message has been sent as part of these tests.

For a deployment whose working files differ from GitHub, do not replace the app directory or its package files. `ops/adapt-allfours.cjs` exports guarded source transformations for the existing `src/index.js` and `src/whatsapp.js`. Stage their output alongside `src/allfours-forward.js`, verify current file hashes against the backup, and review before installation. The adapter rejects unexpected anchors and already-modified files. It preserves the existing message-processing body, including cluster deduplication, queue integration and developer routes; a deployment with `isPrimary` runs the optional job runner only in that worker. Dependencies and database adapters are untouched. All nine tests and syntax checks passed against an isolated staged copy of the live source.

Confirm the actual process manager rather than assuming the documented systemd unit is active. Back up the actual active database as well as any legacy SQLite file, the environment, code and relevant process configuration. Keep forwarding empty for the initial rollout and use only the owner's own account for the normal-message check before activation.

Rollback: empty `ALLFOURS_FORWARD_URL` and `ALLFOURS_JOB_SECRET`, and set the game's `WHATSAPP_INBOUND_READY=false`. Keep the mandatory signature verification fix. Do not alter Meta's callback.
