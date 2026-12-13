# 6. API Design

Base URL: `https://api.wipay.internal/kyc/v1` (internal service; the mobile/web onboarding app calls it through WiPay's API gateway). JSON over HTTPS, TLS 1.3, OAuth 2.0 client credentials for services, short-lived user tokens for the app. All write endpoints accept an `Idempotency-Key` header. All timestamps UTC ISO 8601.

## 6.1 Endpoints

| Method | Path | Purpose | Roles |
|---|---|---|---|
| POST | `/applicants` | Create applicant (consumer or merchant) and profile | `onboarding_app` |
| POST | `/applicants/{id}/consents` | Record consent version | `onboarding_app` |
| DELETE | `/applicants/{id}/consents/{consent_id}` | Withdraw consent | `onboarding_app`, `dpo` |
| POST | `/applicants/{id}/otp/{channel}` | Send OTP (`sms`, `whatsapp`, `voice`, `email`) | `onboarding_app` |
| POST | `/applicants/{id}/otp/{channel}/verify` | Verify OTP | `onboarding_app` |
| PATCH | `/applicants/{id}/details` | Submit declared attributes | `onboarding_app` |
| POST | `/applicants/{id}/documents` | Start document session, returns vendor SDK token | `onboarding_app` |
| POST | `/applicants/{id}/liveness` | Start liveness session | `onboarding_app` |
| POST | `/applicants/{id}/business` | Merchant business, directors, UBOs, web presence | `onboarding_app` |
| POST | `/applicants/{id}/evidence` | Upload extra evidence (proof of address, extract) | `onboarding_app`, `reviewer` |
| POST | `/applicants/{id}/checks:run` | Run or re-run checks (async) | system, `reviewer` |
| GET | `/profiles/{profile_id}` | Full profile graph (masked by role) | `reviewer`, `analyst`, `mlro` |
| GET | `/profiles/{profile_id}/scores` | Scores and reasons | `reviewer`, `onboarding_app` (band only) |
| GET | `/profiles/{profile_id}/links` | Cross-applicant links | `investigator`, `mlro` |
| POST | `/profiles/{profile_id}/decisions` | Record reviewer or system decision | `reviewer`, `mlro` |
| POST | `/profiles/{profile_id}/refresh` | Trigger refresh | system, `analyst` |
| GET | `/profiles/{profile_id}/audit` | Audit trail | `auditor`, `mlro`, `dpo` |
| POST | `/data-subject-requests` | Access, rectification, erasure, objection | `dpo` |
| GET | `/data-subject-requests/{id}` | Status and export | `dpo` |
| POST | `/webhooks/subscriptions` | Register webhook endpoint | `platform_admin` |
| POST | `/vendor-callbacks/{vendor}` | Inbound vendor webhooks (signature-verified) | vendor |

## 6.2 Examples

### Create a consumer applicant

`POST /applicants`
```json
{
  "subject_type": "consumer",
  "jurisdiction": "JM",
  "tier_requested": 1,
  "channel": "android_app",
  "session": {
    "device_token": "fp_9c2e…",
    "ip": "190.93.12.44",
    "app_version": "5.12.0",
    "locale": "en-JM",
    "timezone": "America/Jamaica"
  },
  "consent": {
    "consent_version": "JM-KYC-2026-11",
    "text_sha256": "4b7f0c…",
    "purposes": ["kyc_onboarding", "aml_monitoring", "fraud_prevention"],
    "accepted_at": "2026-12-13T15:01:20Z"
  }
}
```
`201 Created`
```json
{
  "applicant_id": "apl_01JF3A0K8X2R5M7Q9T1VW3YZ4B",
  "profile_id": "prf_01JF3A0K93H6N8P0S2UXZ5C7DE",
  "consent_id": "cns_01JF3A0K9AB2C4D6E8F0G2H4J6",
  "next_steps": ["otp_phone", "otp_email", "details", "document", "liveness"],
  "status": "in_progress"
}
```

### Submit details

`PATCH /applicants/apl_01JF3A0K…/details`
```json
{
  "legal_name": { "given": "Andre", "middle": "Omar", "family": "Campbell" },
  "date_of_birth": "1988-07-02",
  "nationality": ["JM"],
  "residential_address": {
    "raw_text": "Lot 112, Phase 2, Greater Portmore",
    "town": "Portmore",
    "parish": "St. Catherine",
    "country": "JM",
    "postcode": null,
    "directions": "Near the community centre"
  },
  "occupation": "Electrician",
  "tax_identifier": { "type": "JM_TRN", "value": "123-456-789" }
}
```
`202 Accepted` → `{ "status": "details_received", "address_format_class": "lot_scheme" }`

### Merchant business

`POST /applicants/{id}/business`
```json
{
  "legal_form": "private_company",
  "registered_name": "Blue Basin Provisions Limited",
  "trading_names": ["Blue Basin Market"],
  "registration_number": "C-SYN-2019-0471",
  "registry": "TT_COMPANIES_REGISTRY",
  "trading_address": { "raw_text": "14 Eastern Main Road", "town": "Tunapuna", "region": "Tunapuna/Piarco", "country": "TT" },
  "mcc": "5411",
  "expected_monthly_volume": { "amount": 250000, "currency": "TTD" },
  "directors": [
    { "given": "Marcus", "family": "Ollivierre", "dob": "1979-05-21", "nationality": ["TT"], "email": "marcus@example.com" },
    { "given": "Priya", "family": "Seepersad", "dob": "1984-11-02", "nationality": ["TT"], "email": "priya@example.com" }
  ],
  "beneficial_owners": [
    { "given": "Marcus", "family": "Ollivierre", "ownership_pct": 60 },
    { "given": "Priya", "family": "Seepersad", "ownership_pct": 40 }
  ],
  "web_presence": [
    { "url": "https://bluebasin.example.com", "kind": "website" },
    { "url": "https://instagram.com/bluebasin.example", "kind": "instagram" }
  ]
}
```

### Get scores

`GET /profiles/prf_01JF3A…/scores`
```json
{
  "profile_id": "prf_01JF3A0K93H6N8P0S2UXZ5C7DE",
  "computed_at": "2026-12-13T15:07:44Z",
  "model_version": "kyc-score-1.0.0",
  "ruleset_version": "JM-2026.12.1",
  "identity_confidence": {
    "value": 91, "band": "high",
    "reason": "JM driver's licence authentic, selfie matches, declared name and DOB agree",
    "contributions": [
      { "signal": "document_authentic", "points": 20, "evidence_ids": ["evd_a1"] },
      { "signal": "face_match", "points": 15, "evidence_ids": ["evd_a3"] },
      { "signal": "mrz_valid", "points": null, "status": "unavailable", "note": "No MRZ on this document type; removed from denominator" }
    ]
  },
  "fraud_risk": { "value": 8, "band": "low", "reason": "No shared device, phone or document with other applicants" },
  "compliance_risk": { "value": 10, "band": "low", "reason": "No screening matches; tier 1; domestic resident" },
  "recommended_action": "approve",
  "decision_mode": "auto"
}
```

### Record a decision

`POST /profiles/{id}/decisions`
```json
{
  "decision": "approve_with_conditions",
  "tier_granted": 1,
  "conditions": [{ "type": "evidence_due", "evidence": "proof_of_address", "due_in_days": 30 }],
  "reason_codes": ["NAME_VARIANCE_EXPLAINED_MARRIAGE"],
  "note": "Marriage certificate uploaded; name on licence predates marriage.",
  "reviewer_id": "usr_rev_0192",
  "overrides_recommendation": true
}
```

### Errors
```json
{ "error": { "code": "CHECK_UNAVAILABLE", "message": "Companies Registry search unavailable; case held for manual review", "retryable": true, "check": "registry_lookup", "jurisdiction": "TT" } }
```

## 6.3 Webhooks (outbound)

Signed with HMAC-SHA256 (`X-WiPay-Signature: t=…,v1=…`), retried with exponential backoff for 24 hours, delivered at least once (consumers must dedupe on `event_id`).

| Event | When |
|---|---|
| `profile.decision.made` | Approve, reject, conditions |
| `profile.step_up.required` | Applicant must do something |
| `profile.review.assigned` | Case enters a queue |
| `monitoring.sanctions.potential_match` | Daily list delta screening hit |
| `monitoring.pep.status_changed` | |
| `monitoring.adverse_media.new` | |
| `monitoring.registry.change` | Director or status change on merchant |
| `monitoring.link.detected` | New shared device/bank/document with a flagged profile |
| `monitoring.document.expiring` | 60 days before expiry |
| `profile.refresh.due` | |
| `dsr.completed` | Data subject request completed |

```json
{
  "event_id": "evt_01JF3C2M…",
  "type": "monitoring.sanctions.potential_match",
  "created_at": "2026-12-14T06:00:12Z",
  "profile_id": "prf_01JF3A0K93H6N8P0S2UXZ5C7DE",
  "jurisdiction": "JM",
  "data": {
    "list": "UN_CONSOLIDATED",
    "list_entry_ref": "QDi.xxx",
    "match_strength": 0.87,
    "matched_on": ["name"],
    "secondary_identifiers": { "dob": "mismatch", "nationality": "unknown" },
    "action_required": "analyst_review",
    "account_restriction_applied": "none"
  }
}
```
Webhook payloads never contain raw personal data beyond IDs; consumers fetch details with an authorised call.

## 6.4 Audit log

Append-only, hash-chained (each record contains the SHA-256 of the previous), written to write-once storage (object lock), mirrored daily to a separate account.

```json
{
  "audit_id": "aud_01JF3B…",
  "prev_hash": "9f1c…",
  "at": "2026-12-13T15:09:02Z",
  "actor": { "type": "user", "id": "usr_rev_0192", "role": "reviewer", "ip": "10.2.4.18" },
  "action": "field.reveal",
  "target": { "profile_id": "prf_01JF3A…", "field": "IdentityDocument.document_number" },
  "reason": "compare_with_uploaded_certificate",
  "result": "allowed",
  "hash": "a83d…"
}
```
Logged actions: every read of a profile, every reveal, every check request and vendor response hash, every score computation with versions, every decision and override, every export, every role change, every DSR action, every config/threshold change.

## 6.5 Role-based access

| Role | Can see | Cannot |
|---|---|---|
| `onboarding_app` | Own applicant's status, next steps, score bands | Other applicants, raw scores, screening details |
| `reviewer` | Masked profile, evidence images for assigned cases, reveal with reason | Linked profiles' details, SAR data, config |
| `merchant_underwriter` | As reviewer for merchant cases | Consumer cases not linked to merchant |
| `analyst` | Screening hits, EDD files | Change thresholds |
| `investigator` | Cross-profile links | Decide cases alone |
| `mlro` (per country) | Everything for their jurisdiction, SAR/STR flags | Other jurisdictions unless granted |
| `dpo` | DSR workflow, consent records, audit | Decide cases |
| `auditor` | Read-only audit and decisions | Reveal raw identifiers |
| `platform_admin` | Infrastructure, webhook config | Personal data (break-glass only, two-person, logged) |

Attribute-based rules on top: jurisdiction scoping (a JM reviewer cannot open TT cases unless assigned) and case assignment.

## 6.6 Encryption and key management
- In transit: TLS 1.3, mTLS between internal services and to vendors that support it.
- At rest: storage encryption plus **field-level envelope encryption** for name, DOB, address, document number, tax ID, bank account, selfie and document images; one data key per profile, wrapped by a KMS key per jurisdiction (supports crypto-shredding on deletion).
- **Tokenisation** for document numbers, tax IDs and bank account numbers; the token vault is a separate service.
- **Link keys**: HMAC-SHA256 with a secret pepper held in KMS, over normalised values; rotate annually with dual-key overlap.
- Vendor API keys in a secrets manager, rotated every 90 days.
- Biometric templates (if stored, Decision 3) in a separate encrypted store with its own key and access path.

## 6.7 Retention (proposed defaults; confirm with counsel)

| Data | Retention | Basis |
|---|---|---|
| CDD records: identity data, document copies, verification results, decisions | 7 years after relationship ends or last transaction (covers JM 7, TT 6, BB 5 minimums with one policy; can be set per country) | AML record-keeping duty |
| Transaction records | 7 years after transaction | AML |
| Selfie images and liveness video | 90 days after decision, then keep only the vendor result and scores | Data minimisation; biometrics are sensitive |
| Face template (if stored) | Life of relationship plus 90 days | Decision 3 |
| Rejected or abandoned applications | Abandoned with no checks run: 30 days. Rejected or reviewed: 5 years (fraud prevention and AML defence), minimised | Legitimate interest / legal obligation; confirm per country |
| Device and IP signals | 2 years; IP truncated to /24 after 90 days | Fraud prevention |
| Web snapshots | 1 year after merchant decision unless part of CDD record | |
| Audit logs | 7 years | |
| Suspicious activity report data | Per FIU requirements, restricted | Legal obligation |

## 6.8 Deletion and other rights on request
1. DPO receives request via `/data-subject-requests` (from app, email or branch). Identity of requester verified.
2. System computes per-field outcome: **erase** (no legal basis to keep, e.g. abandoned application, marketing data, selfie past 90 days), **restrict** (AML record still required: data locked from all use except legal obligations, shown to staff as "Retained for legal obligation until 2033-06-30"), or **refuse with reason** (active investigation or legal hold; never mention a SAR, to avoid tipping off).
3. Erasure = delete objects, delete link keys, destroy per-profile data key (crypto-shred), keep a tombstone with no personal data in the audit log.
4. Vendors notified to delete via their API; confirmations stored.
5. Response within statutory deadline (30 days in JM unless extended; confirm TT and BB timelines).
6. Access requests produce a machine-readable export plus human-readable summary of the profile, sources and decisions. Fraud and screening logic details may be summarised rather than disclosed where disclosure would prejudice crime prevention.
