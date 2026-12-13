# 2. Data Model and Identity Graph Schema

## 2.1 Design principles

1. **Nothing is a bare value.** Every attribute is an *assertion*: a value plus who said it, what evidence supports it, when, by what method, and how confident we are. The applicant saying "my DOB is 14/03/1991" is one assertion; the ID document reading "14 MAR 1991" is a second; agreement between them raises confidence.
2. **Nodes and edges both carry evidence.** "This phone belongs to this person" is an edge with its own confidence, separate from "this phone number is a valid Digicel mobile".
3. **Append-only history.** Assertions are never overwritten; a newer assertion supersedes an older one. This gives the regulator a full record and makes refresh simple.
4. **Minimise and separate.** Raw identifiers (ID numbers, bank account numbers) are tokenised. Cross-applicant linking uses keyed hashes (HMAC) so the graph can find "same device as application X" without analysts seeing raw values.
5. **No protected attributes.** The schema has no field for race, ethnicity, religion, health, sexuality, political opinion, trade union membership or similar. Nationality is collected only because AML law requires it. Gender on an ID document is read by the vendor but not stored as a scoring feature (see 2.7).
6. **Storage.** MVP uses PostgreSQL with `node` and `edge` tables plus typed attribute tables, so we are not locked into a graph database. A graph engine (for example Neo4j or Amazon Neptune) can be added later as a read replica for link analysis.

## 2.2 The assertion envelope (used for every attribute)

```json
{
  "$id": "https://schemas.wipay.internal/kyc/assertion.json",
  "title": "Assertion",
  "type": "object",
  "required": ["assertion_id", "attribute", "value", "source", "method", "observed_at", "confidence", "status"],
  "properties": {
    "assertion_id":  { "type": "string", "pattern": "^ast_[0-9A-HJKMNP-TV-Z]{26}$", "description": "ULID" },
    "attribute":     { "type": "string", "examples": ["person.date_of_birth", "phone.line_type"] },
    "value":         { "description": "Typed per attribute; tokenised for sensitive identifiers" },
    "value_normalised": { "description": "Canonical form used for matching, e.g. E.164 phone, uppercase ASCII-folded name" },
    "source": {
      "type": "object",
      "required": ["source_type", "source_name"],
      "properties": {
        "source_type": { "enum": ["applicant_declared", "document_ocr", "document_mrz", "document_nfc_chip", "liveness_vendor", "screening_vendor", "company_registry", "phone_intel", "email_intel", "address_service", "device_intel", "bank_verification", "public_web", "applicant_provided_link", "breach_signal", "internal_wipay", "reviewer"] },
        "source_name": { "type": "string", "examples": ["applicant", "idv_vendor_primary", "companies_office_jamaica", "tt_companies_registry", "caipo_barbados", "wipay_ledger"] },
        "source_reference": { "type": "string", "description": "Vendor transaction ID, registry search receipt number, or URL" },
        "jurisdiction": { "enum": ["TT", "JM", "BB", "OTHER"] }
      }
    },
    "method":        { "enum": ["self_declared", "otp_possession", "ocr_extract", "mrz_checksum", "nfc_chip_signature", "face_match_1to1", "passive_liveness", "active_liveness", "list_screening", "registry_lookup", "carrier_lookup", "dns_whois", "geo_consistency", "micro_deposit", "manual_review", "derived_rule"] },
    "evidence_ids":  { "type": "array", "items": { "type": "string", "pattern": "^evd_" } },
    "observed_at":   { "type": "string", "format": "date-time" },
    "verified_at":   { "type": ["string", "null"], "format": "date-time" },
    "expires_at":    { "type": ["string", "null"], "format": "date-time", "description": "When this assertion must be refreshed" },
    "confidence":    { "type": "number", "minimum": 0, "maximum": 1 },
    "confidence_reason": { "type": "string", "maxLength": 200 },
    "status":        { "enum": ["unverified", "verified", "partially_verified", "conflict", "failed", "unavailable", "superseded", "withdrawn"] },
    "unavailable_reason": { "type": ["string", "null"], "examples": ["registry_offline", "no_vendor_coverage_for_document_type", "country_not_supported"] },
    "supersedes":    { "type": ["string", "null"] },
    "consent_id":    { "type": "string", "pattern": "^cns_" },
    "purpose":       { "enum": ["kyc_onboarding", "aml_monitoring", "fraud_prevention", "periodic_refresh"] }
  }
}
```

**Confidence semantics (fixed, so reviewers can rely on them):**

| Confidence | Meaning | Typical method |
|---|---|---|
| 0.95–1.00 | Cryptographically or authoritatively verified | NFC chip signature on e-passport; registry record match; micro-deposit confirmed |
| 0.80–0.94 | Strong independent corroboration | OCR + MRZ checksum + face match; OTP possession + carrier match |
| 0.60–0.79 | Corroborated by one weaker independent source | Address geocodes and matches IP region; business website domain matches email domain |
| 0.40–0.59 | Self-declared, plausible, not contradicted | Applicant-declared occupation |
| 0.10–0.39 | Weak or partially contradicted | Name differs from document beyond tolerance |
| 0.00–0.09 | Contradicted or failed | Face match failed; document flagged as tampered |

`status = unavailable` is distinct from `failed`. **An unavailable check must never lower identity confidence below what the remaining checks support, and must never count as a fraud signal.** This is the core thin-file and small-country protection.

## 2.3 Evidence record

Evidence is the artefact behind one or more assertions.

```json
{
  "$id": "https://schemas.wipay.internal/kyc/evidence.json",
  "title": "Evidence",
  "type": "object",
  "required": ["evidence_id", "kind", "captured_at", "source", "storage", "hash_sha256", "retention_class"],
  "properties": {
    "evidence_id": { "type": "string", "pattern": "^evd_" },
    "kind": { "enum": ["document_image_front", "document_image_back", "selfie_image", "liveness_video", "nfc_chip_dump", "vendor_response_json", "registry_extract_pdf", "registry_search_receipt", "screening_hit_record", "otp_event", "device_fingerprint", "web_snapshot", "reviewer_note", "applicant_upload", "proof_of_address"] },
    "captured_at": { "type": "string", "format": "date-time" },
    "source": { "$ref": "assertion.json#/properties/source" },
    "storage": {
      "type": "object",
      "properties": {
        "bucket": { "type": "string" },
        "object_key": { "type": "string" },
        "encryption_key_ref": { "type": "string", "description": "KMS key ARN/ID; data key is envelope-encrypted" }
      }
    },
    "hash_sha256": { "type": "string", "description": "Integrity proof; written to the audit log" },
    "mime_type": { "type": "string" },
    "retention_class": { "enum": ["aml_record", "biometric_short", "fraud_signal", "operational", "web_snapshot"] },
    "delete_after": { "type": "string", "format": "date" },
    "legal_hold": { "type": "boolean", "default": false },
    "redactions": { "type": "array", "items": { "type": "string" } }
  }
}
```

## 2.4 Node types

Every node has: `node_id`, `node_type`, `created_at`, `updated_at`, `jurisdiction`, `assertions[]` (by attribute), and `link_keys[]` (HMAC keys used for cross-applicant matching).

| Node | Key attributes (each an assertion) | Link key (HMAC of normalised value) | Notes |
|---|---|---|---|
| **Person** | legal_name (given, middle, family, full_as_on_document), name_aliases, date_of_birth, nationality[], country_of_residence, occupation, source_of_funds (tier 2+), pep_status, sanctions_status | `name_dob_key` | Also used for directors and beneficial owners |
| **Business** | registered_name, trading_names[], legal_form (company, sole trader, partnership, NPO), registration_number, incorporation_date, registry_status (active, struck off, in default), registered_address, trading_address, mcc (merchant category), expected_monthly_volume, nature_of_business | `reg_no_key` | Sole traders in TT/JM often register a business name only, not a company |
| **Email** | address, otp_verified, domain, domain_age_days, mx_valid, disposable, deliverable, first_seen_online (vendor), breach_exposure (boolean + count only) | `email_key` | Breach field stores count/flag only; never credentials |
| **Phone** | e164, otp_verified, country_code (+1 868/876/246), carrier (Digicel, bmobile, Flow), line_type (mobile, landline, VoIP), prepaid_postpaid (if available), ported, sim_swap_recent (if available) | `phone_key` | ⚠ SIM-swap and tenure data often not available from Caribbean carriers |
| **Address** | raw_text, structured (line1, line2, community/district, town, parish or region, postcode), format_class (formal, landmark_based, lot_scheme, PO_box, c/o), geocode (lat, lon, precision_m), geocode_confidence, residence_type | `address_key` (normalised) | See 2.6 for Caribbean address handling |
| **IdentityDocument** | doc_type (passport, national_id, drivers_permit/licence, voter_id, TRN card), issuing_country, document_number (tokenised), expiry_date, mrz_valid, nfc_verified, tamper_signals[], template_match, face_match_score | `doc_no_key` | TT: national ID, driver's permit, passport. JM: passport, driver's licence, voter ID, NIDS card. BB: national ID (including new Trident ID), passport, driver's licence |
| **TaxIdentifier** | type (JM TRN, TT BIR number, BB TIN), value (tokenised), validated | `tax_id_key` | ⚠ online validation largely unavailable; see 2.8 |
| **Biometric** | liveness_result, liveness_vendor_score, face_match_score_vs_document, template_stored (bool), template_ref | none by default | 1:1 matching only. No 1:N search against public images. 1:N against WiPay's own prior applicants only if decision 3 approves it |
| **Device** | device_id (vendor), os, app_version, emulator, rooted_jailbroken, timezone, locale, sim_country, first_seen, accounts_seen_count | `device_key` | |
| **IPAddress** | ip (truncated /24 after 90 days), asn, isp, geo_country, geo_city, vpn/proxy/tor/hosting | `ip_key` | |
| **BankAccount** | bank (Republic, RBC, Scotiabank, First Citizens, NCB, JN Bank, CIBC Caribbean, Sagicor, credit unions), account_number (tokenised), account_holder_name, verification_method, verified | `bank_acct_key` | ⚠ no open-banking account-name lookup in TT/JM/BB; see fallbacks |
| **BusinessRegistration** | registry (TT Companies Registry, Companies Office of Jamaica, CAIPO Barbados), extract_date, directors[], secretary, shareholders[], registered_office, filings_current | `reg_no_key` | |
| **WebPresence** | url, kind (website, Facebook page, Instagram, Google Business Profile, WhatsApp Business, marketplace listing), provided_by (applicant or found_public), domain_age_days, ssl_valid, contact_details_match, business_name_match, activity_last_seen, snapshot_evidence_id | `domain_key` | Consistency checks only (see 2.7) |
| **Account** (internal) | wipay_account_id, status, tier, opened_at, closed_reason, chargeback_count, chargeback_ratio, sar_filed (restricted field, MLRO only) | `account_key` | |
| **Consent** | consent_id, version, text_hash, purposes[], channel, captured_at, ip_key, withdrawn_at | — | |

## 2.5 Edge types

```json
{
  "$id": "https://schemas.wipay.internal/kyc/edge.json",
  "title": "Edge",
  "type": "object",
  "required": ["edge_id", "edge_type", "from_node", "to_node", "confidence", "evidence_ids", "created_at", "status"],
  "properties": {
    "edge_id": { "type": "string", "pattern": "^edg_" },
    "edge_type": { "enum": [
      "HAS_EMAIL", "HAS_PHONE", "RESIDES_AT", "HOLDS_DOCUMENT", "HAS_BIOMETRIC", "HAS_TAX_ID",
      "USED_DEVICE", "SEEN_FROM_IP", "OWNS_BANK_ACCOUNT",
      "DIRECTOR_OF", "BENEFICIAL_OWNER_OF", "SHAREHOLDER_OF", "AUTHORISED_SIGNATORY_OF",
      "BUSINESS_REGISTERED_AS", "BUSINESS_TRADES_AT", "BUSINESS_HAS_WEB_PRESENCE",
      "SAME_AS_CANDIDATE", "SHARES_DEVICE_WITH", "SHARES_BANK_ACCOUNT_WITH", "SHARES_ADDRESS_WITH", "SHARES_PHONE_WITH",
      "PRIOR_ACCOUNT", "SCREENING_HIT"
    ]},
    "from_node": { "type": "string" },
    "to_node": { "type": "string" },
    "role_attributes": { "type": "object", "description": "e.g. {\"ownership_pct\": 40, \"appointed\": \"2019-06-01\"}" },
    "confidence": { "type": "number", "minimum": 0, "maximum": 1 },
    "confidence_reason": { "type": "string", "maxLength": 200 },
    "evidence_ids": { "type": "array", "items": { "type": "string" } },
    "source": { "$ref": "assertion.json#/properties/source" },
    "created_at": { "type": "string", "format": "date-time" },
    "last_confirmed_at": { "type": "string", "format": "date-time" },
    "status": { "enum": ["claimed", "verified", "conflict", "rejected_by_reviewer", "expired"] },
    "conflict": {
      "type": ["object", "null"],
      "properties": {
        "code": { "type": "string", "examples": ["DIRECTOR_NOT_ON_REGISTRY", "NAME_MISMATCH_DOCUMENT", "DOB_MISMATCH", "ADDRESS_COUNTRY_MISMATCH_IP"] },
        "severity": { "enum": ["info", "low", "medium", "high", "critical"] },
        "detail": { "type": "string" }
      }
    }
  }
}
```

Cross-applicant edges (`SHARES_*`, `SAME_AS_CANDIDATE`) are created by the link engine when two applicants share a link key. They are visible to the reviewer as "this device was also used by 3 other applicants" with masked details; opening the other profile requires the `investigator` role and is logged.

## 2.6 Caribbean normalisation rules (matching is where bias hides)

**Names**
- Store `full_as_on_document` exactly; matching uses a normalised form: Unicode NFKD, strip diacritics, uppercase, collapse whitespace, treat hyphen, apostrophe and space as equivalent (`D'Abreau` = `DABREAU` = `D ABREAU`; `Fitz-Henley` = `FITZ HENLEY`).
- Token-set matching, not position: many applicants order names differently across documents (`Ramdass Ravi Kumar` vs `Ravi Kumar Ramdass`).
- Transliteration-variant tables for common Caribbean spellings: `Mohammed/Mohamed/Muhammad/Mohammad`, `Ramdass/Ramdas`, `Persad/Prashad/Pershad`, `Maharaj/Maraj`, `Chin/Chen`, `Hosein/Hossein/Hussein`, `Lewis/Louis`. Tables are applied symmetrically to all names and never used to infer origin.
- Accept missing middle names and initials; accept known married-name changes when supported by a document (marriage certificate upload path in manual review).
- Mononyms and single-token surnames supported.

**Dates of birth**: always store ISO 8601. Parse DD/MM/YYYY as the Caribbean default; flag only if day ≤ 12 and the document and declared values match when swapped (likely format error, not fraud).

**Phones**: all three markets are NANP `+1`. TT `868`, JM `876` and `658`, BB `246`. Normalise to E.164. Do not treat prepaid as negative: most Caribbean mobiles are prepaid.

**Addresses**: format classes, all equally valid:

| Class | Example (synthetic) | Handling |
|---|---|---|
| `formal` | 12 Alexandra Street, St. Clair, Port of Spain, TT | Structured parse |
| `landmark_based` | LP 45, Calvary Hill, Arima, TT (LP = light pole) | Keep landmark text; geocode to community centroid |
| `lot_scheme` | Lot 112, Phase 2, Greater Portmore, St. Catherine, JM | Parse lot/phase; geocode to scheme |
| `district_parish` | Content District, Mocho P.A., Clarendon, JM | Postal agency (P.A.) accepted; parish required |
| `postcode` | 21 Rockley Gardens, Christ Church, BB15139 | Barbados postcode validated where present |
| `c/o` / `po_box` | c/o Mrs. Joseph, Morne Diablo, Penal, TT | Allowed for residence only with a step-up proof of address |

⚠ AVAILABILITY: commercial address-verification APIs have poor or no rooftop coverage for TT and JM; Jamaica postcodes exist but are rarely used. **Fallback:** WiPay-maintained gazetteer of communities, towns, parishes and regions (TT regional corporations, JM parishes, BB parishes) seeded from public sources; validate *community-in-region* consistency rather than street existence; accept utility bill (T&TEC, WASA, JPS, NWC, Barbados Light & Power), bank statement, or a letter from a Justice of the Peace as proof of address when required.

## 2.7 What the web-presence and breach nodes may contain

**WebPresence** stores only: URL, who provided it, whether name, phone, email and address on the page are consistent with the application, last visible activity date, domain age and SSL, and a snapshot for evidence. It does **not** store followers, friends, comments, photos of people, likes, political or religious content, or any inferred attribute. Collection is limited to pages the applicant provided or plainly public business listings, fetched within each platform's terms (official APIs, or a human reviewer viewing the public page). No automated scraping of Facebook, Instagram, TikTok or LinkedIn.

**Breach signal** stores only `{ "breach_exposed": true, "breach_count": 3, "earliest_breach_year": 2019, "provider": "...", "lookup": "hashed_email_k_anonymity" }`. Breach exposure is used as a *weak* fraud indicator for account-takeover risk (for example, to require stronger login authentication), and is explicitly **not** a negative identity signal, because older genuine emails are more likely to appear in breaches.

**Gender** read from a document is held only in the vendor response evidence (needed for document authenticity checks) and is excluded from all scoring features.

## 2.8 Profile document (read model returned to reviewers and the API)

```json
{
  "profile_id": "prf_01JF2Q7S6V3D8K4N9W0XBC5TYM",
  "subject_type": "consumer",
  "jurisdiction": "TT",
  "tier_requested": 2,
  "tier_granted": null,
  "status": "manual_review",
  "created_at": "2026-12-13T14:02:11Z",
  "last_refreshed_at": "2026-12-13T14:06:40Z",
  "next_refresh_due": "2027-12-13",
  "nodes": [
    {
      "node_id": "nod_person_01",
      "node_type": "Person",
      "attributes": {
        "legal_name": {
          "value": "Kezia Ann Baptiste",
          "status": "verified",
          "confidence": 0.92,
          "confidence_reason": "Matches TT national ID OCR and MRZ; face match 0.97",
          "sources": ["applicant_declared", "document_ocr"],
          "verified_at": "2026-12-13T14:04:02Z",
          "evidence_ids": ["evd_01", "evd_02"]
        },
        "date_of_birth": {
          "value": "1991-03-14",
          "status": "verified",
          "confidence": 0.93,
          "confidence_reason": "Declared DOB equals document DOB",
          "sources": ["applicant_declared", "document_ocr"],
          "verified_at": "2026-12-13T14:04:02Z",
          "evidence_ids": ["evd_01"]
        }
      }
    },
    {
      "node_id": "nod_phone_01",
      "node_type": "Phone",
      "attributes": {
        "e164": { "value": "+18685550142", "status": "verified", "confidence": 0.9, "confidence_reason": "OTP confirmed; mobile line on a TT carrier" },
        "line_type": { "value": "mobile", "status": "verified", "confidence": 0.85 },
        "sim_swap_recent": { "value": null, "status": "unavailable", "unavailable_reason": "carrier_api_not_available_TT", "confidence": 0 }
      }
    }
  ],
  "edges": [
    {
      "edge_id": "edg_01",
      "edge_type": "HAS_PHONE",
      "from_node": "nod_person_01",
      "to_node": "nod_phone_01",
      "confidence": 0.9,
      "confidence_reason": "OTP possession at onboarding",
      "status": "verified",
      "evidence_ids": ["evd_otp_01"]
    }
  ],
  "scores": {
    "identity_confidence": { "value": 88, "band": "high", "reason": "Document, selfie and OTP checks agree; address not independently verified" },
    "fraud_risk": { "value": 22, "band": "low", "reason": "New device and email, no links to other applicants" },
    "compliance_risk": { "value": 41, "band": "medium", "reason": "Tier 2 volume requested; source of funds declared as salary, not yet evidenced" }
  },
  "conflicts": [],
  "recommended_action": "approve_with_condition",
  "recommended_action_reason": "Request payslip or bank statement within 30 days for tier 2 limit",
  "model_version": "kyc-score-1.0.0",
  "ruleset_version": "TT-2026.12.1"
}
```
