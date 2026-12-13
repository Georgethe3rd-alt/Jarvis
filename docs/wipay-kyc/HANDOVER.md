# Developer Handover: WiPay KYC Identity Profile Platform

Date: 13 December 2026 · Status: **design complete, no code written** · Branch: `claude/friendly-cannon-t066ug` · Folder: `docs/wipay-kyc/`

## 1. What you are building

A platform that reads WiPay's **existing KYC database** and builds an identity-graph profile for every consumer and merchant. It enriches each profile from lawful outside sources and public records, and scores it three ways: identity confidence, fraud risk and compliance risk, each with a one-line reason. It routes exceptions to human reviewers, keeps monitoring, and shows each customer their own profile through a transparency portal where they can dispute findings.

Markets: Trinidad and Tobago and Jamaica first, Barbados second.

## 2. Read in this order

| Order | File | Why |
|---|---|---|
| 1 | `README.md` | CEO summary, availability register, the five owner decisions |
| 2 | `11-existing-kyc-ingestion.md` | **Current scope**: ingestion from the WiPay DB, enrichment, back-book run |
| 3 | `12-consumer-vetting-and-transparency.md` | **Current scope**: public-record vetting, lead-to-finding rules, customer portal, 12.9 lawful substitutes |
| 4 | `02-data-model.md` | Assertion envelope, evidence, nodes, edges, Caribbean normalisation, JSON schemas |
| 5 | `03-scoring-model.md` | Scorecards, weights, thresholds, bias and false-positive testing |
| 6 | `06-api-design.md` | Endpoints, JSON, webhooks, audit, RBAC, encryption, retention, deletion |
| 7 | `05-reviewer-screen.md` | Reviewer console spec |
| 8 | `07-compliance-map.md` | Legal map for TT, JM, BB (counsel to confirm items marked **[confirm]**) |
| 9 | `08-vendor-plan.md` | Buy/build, adapters, lock-in avoidance |
| 10 | `09-roadmap-and-test-profiles.md`, `fixtures/synthetic-profiles.json` | Acceptance tests and synthetic fixtures |
| 11 | `10-risks-and-open-questions.md` | Risks and open questions |
| — | `04-onboarding-flows.md` | **Phase 2**: new-customer onboarding feeding the same pipeline |

Where documents conflict, the newer section wins: **12 > 11 > 1–10**.

## 3. Non-negotiables (enforce in code, not just policy)

1. **Every attribute is an assertion** with source, method, evidence IDs, timestamps, confidence and status. Schema validation rejects bare values.
2. **`unavailable` ≠ `failed`.** An unavailable check is removed from the identity-confidence denominator and never counts as a fraud signal.
3. **Read-only on the WiPay KYC DB.** Never write back. Push decisions out by API or webhook.
4. **No auto-reject except hard rules:** an MLRO-confirmed sanctions match, a forged document confirmed by two checks, a document belonging to an account closed for fraud, or an under-age applicant. The API refuses a reject unless it carries an `identity_failure`, `fraud_confirmed` or `legal_bar` reason code.
5. **Existing customers: shadow mode.** No automatic account restrictions from back-book runs, except MLRO sanctions actions.
6. **A web result is a lead, not a finding.** It needs a name match ≥ 0.92 **plus** one strong identifier, plus reviewer confirmation, before it touches a score or the customer portal (12.3).
7. **Relevance filter:** only fraud and financial-crime categories are stored (12.4). Acquittals score zero. Spent convictions and juvenile matters are excluded.
8. **Thin footprint is not a negative.** Email age, prepaid phone, no web presence and breach exposure can't drive a reject. Fixture P4 must auto-approve.
9. **No protected attributes.** No fields for race, religion, health, sexuality or politics. Gender from documents is kept in vendor evidence only and never used as a feature.
10. **Tipping-off guard.** Anything linked to a SAR or STR, or to an active sanctions or law-enforcement matter, is hidden from the customer portal and replaced with the generic legal message. Every suppression is audit-logged.
11. **Prohibited sources.** No code paths, adapters or config for: scraped people-search sites, leaked or breached databases, open-web face search, or scraping social platforms against their terms. The vendor register blocks any data provider without a due-diligence record (AT-12.7).
12. **Audit everything.** Hash-chained, append-only, write-once storage. That covers every read, reveal, check, score (with model and ruleset versions), decision, export and config change.

## 4. Suggested architecture

Recommended defaults; swap in WiPay's standard stack if it has one.

| Layer | Recommendation |
|---|---|
| Store | PostgreSQL: `node`, `edge`, `assertion`, `evidence`, `audit` tables; object storage with object lock for evidence. Add a graph engine later as a read replica only |
| Ingestion | Change data capture or nightly export from the WiPay KYC DB → mapping config (JSON, 11.3) → normaliser → assertion writer |
| Enrichment | Queue-based workers, one per adapter: `Screener`, `NewsSearch`, `WebSearch`, `CourtJudgments`, `GazetteIndex`, `RegulatorNotices`, `EmailIntel`, `PhoneIntel`, `DeviceIntel`, `RegistryLookup`, `LicensedDataProvider`, `FaceDedup` |
| Link engine | HMAC-SHA256 link keys (KMS-held pepper) over normalised device, phone, document, bank, address and face-template IDs |
| Scoring | Versioned scorecard config (section 3 plus 12.5); output contributions and a one-line reason |
| Decision engine | Hard-rule guard, thresholds, step-up logic |
| Apps | Reviewer console (section 5 plus Leads tab); customer portal "My WiPay Profile" (12.6) |
| Security | TLS 1.3, mTLS internally, per-profile data keys wrapped by per-jurisdiction KMS keys, tokenised IDs, SSO + MFA, RBAC + jurisdiction scoping |

## 5. Consolidated build plan (supersedes the sprint tables in 09, 11.7 and 12.8)

| Sprint | Days | Build | Must pass |
|---|---|---|---|
| 0 | before start | Owner decisions (README §2); DB access; vendor sandboxes; DPIA started; counsel review of `[confirm]` items | — |
| 1 | 1–14 | Schemas and tables, audit chain, KMS encryption, RBAC, read-only DB connector, mapping config, **data quality report** | AT-1.1 to 1.4 |
| 2 | 15–28 | Normalisation library (Caribbean names, dates, addresses), gazetteer, link engine across the full base, Gazette and regulator indexing, news and search-API adapters | AT-2.1 to 2.4 |
| 3 | 29–42 | Screening re-run, scorecard v1, decision engine guard, lead-to-finding matcher and relevance filter | AT-3.1 to 3.5, AT-12.1, 12.2, 12.5 |
| 4 | 43–56 | Reviewer console with profile map, conflicts in red, score breakdown, screening tab, Leads tab | AT-4.1 to 4.4 |
| 5 | 57–70 | Merchant enrichment (registry, website, listings); customer portal v1 (view, dispute, download) | AT-5.1 to 5.3, AT-12.3, 12.4 |
| 6 | 71–84 | Monitoring webhooks, refresh scheduler, data subject requests and retention, internal face de-duplication, licensed-provider gate, pen test, bias report | AT-6.1 to 6.5, AT-12.6, 12.7 |
| Pilot | 85–90 | Shadow run on the TT back book; customer notice; go/no-go with MLRO and DPO | Checklist in 07 §7.7 |
| Phase 2 | after | New-customer onboarding flow (section 4) feeding the same pipeline | — |

## 6. Test data

`fixtures/synthetic-profiles.json` holds 8 synthetic profiles with expected outcomes:
- **P1** clean applicant
- **P2** synthetic identity
- **P3** merchant with inconsistent directors
- **P4** thin footprint, must approve
- **R1–R4**: domestic PEP, common-name sanctions false positive, household shared device, diaspora applicant

Treat the `expected` blocks as executable assertions in CI. Add more fixtures for section 12, for example a wrong-person news match and an acquittal, when building Sprint 3.

All fixture data is invented: fictional `555-01xx` phone numbers and `example.com` emails. Never use real customer data in tests or lower environments.

## 7. Blocked until answered

**Owner decisions** (README §2):
1. Markets and licence limits
2. Automation level
3. Biometrics, including internal face de-duplication
4. Vendor strategy and budget
5. Hosting, DPO and MLRO

**Inputs needed for section 11:**
6. DB access method, engine and table list
7. Whether verification method and date are recorded per customer
8. Customer counts by country

**Legal:**
9. Counsel sign-off on `[confirm]` items in `07-compliance-map.md`, rehabilitation-of-offenders rules in TT and BB, and the legitimate interest assessment for consumer public-record vetting.

## 8. Contacts and ownership (to fill in)

| Role | Name |
|---|---|
| Product owner | |
| Tech lead | |
| MLRO (TT / JM / BB) | |
| Data Protection Officer | |
| Security lead | |
