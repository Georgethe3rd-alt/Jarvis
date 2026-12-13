# 11. Revised Scope: Build Profiles from WiPay's Existing KYC Database

**Change (13 Dec 2026):** the main input is WiPay's existing KYC database, not a new onboarding flow. The platform reads each customer's existing KYC record, turns it into an identity graph profile, enriches it from outside sources, scores it and sends exceptions to reviewers. The onboarding flow in section 4 becomes phase 2, or a feed of new records into the same pipeline.

## 11.1 What "search the internet" can and cannot mean

| Subject | Allowed enrichment (lawful, within platform terms) | Not allowed |
|---|---|---|
| **Merchants and businesses** | Web search through official search APIs (for example Bing Web Search, Google Programmable Search) on business name + town + country; the business's website (domain age, SSL, contact details, refund policy); Google Business Profile and maps listings through official APIs; business pages on Facebook and Instagram viewed through official APIs or by a reviewer; marketplace listings; news; company registries; sanctions, PEP and adverse media screening of the business and its controllers | Scraping social platforms against their terms; collecting data about customers or staff of the business |
| **Directors and beneficial owners** | Sanctions, PEP and adverse media screening; registry appointments; business news | Personal social media |
| **Individual consumers** | Sanctions, PEP and adverse media screening (the vendor searches news and official lists: this is the lawful "internet search" for people); email and phone intelligence; breach exposure count; document expiry; internal links across WiPay's own data | Searching personal social media; people-search sites; data brokers; reverse image or face search; open-ended name searches on Google |

**Why consumers are limited.** This isn't over-caution. There are three concrete reasons:
1. **Purpose limitation.** The data was collected to open and run accounts. Using it to build wider internet profiles of private individuals is a new purpose. Under Jamaica's DPA 2020 and Barbados' DPA 2019 that needs its own lawful basis and notice, and probably a data protection impact assessment. Regulators would struggle to accept it for a low-value wallet customer.
2. **Wrong-person risk.** Searching "Andre Campbell, Kingston" returns hundreds of people. Without a verified anchor, the system would attach someone else's posts, arrests or news to our customer and then act on it. Screening vendors handle this with date-of-birth and nationality matching. Open web search can't.
3. **Your own prohibitions.** You ruled out scraping in breach of terms, facial recognition on public photos and inferring protected traits. Social media profiles of individuals are exactly where that goes wrong.

Most of the real value for consumers comes from **WiPay's own database**. Running link analysis across the whole existing customer base finds shared devices, bank accounts, documents and phones. That is where mule rings and synthetic identities show up.

## 11.2 Architecture

```
WiPay KYC DB (read replica or nightly export, read-only)
        │  change data capture (new and updated records)
        ▼
Ingestion mapper ──► Data quality checks ──► Assertions (source_type = internal_wipay_kyc)
        │                                          │
        ▼                                          ▼
Document/selfie object store ─────────────► Identity graph (nodes, edges, link keys)
                                                   │
                     ┌─────────────────────────────┼───────────────────────────────┐
                     ▼                             ▼                               ▼
          Screening enrichment          Merchant web enrichment         Internal link engine
   (sanctions, PEP, adverse media)  (search API, website, registry,  (device, bank, document,
   email/phone intel                 business listings, snapshots)     phone, address reuse)
                     └─────────────────────────────┼───────────────────────────────┘
                                                   ▼
                                  Scores (IC, FR, CR) + one-line reasons
                                                   ▼
                    Exception queue (reviewer screen, section 5) · Webhooks · Monitoring
```

- **Read-only.** The platform never writes back to the KYC database. Decisions go back to core systems by API or webhook, and a person acts on them.
- **Shadow first.** On existing customers the platform recommends; it doesn't restrict accounts automatically. The one exception is a confirmed sanctions match, and that is an MLRO action.

## 11.3 Mapping existing records into the graph

The key question for each field is **how WiPay originally verified it**. That sets the confidence.

| Existing data | Becomes | Confidence if verification evidence exists | If not |
|---|---|---|---|
| Name, DOB, nationality | Person assertions | 0.85 (verified against document at onboarding, with document on file) | 0.50 (declared) |
| ID document image + number | IdentityDocument node + evidence | Re-run document authenticity check on stored image (optional, cost) | Flag "document not on file" for remediation |
| Selfie (if stored) | Biometric node | Vendor result kept; no new face processing without consent review | — |
| Address + proof of address | Address node | 0.75 with proof of address < 3 years old | 0.50 |
| Phone, email | Phone, Email nodes | 0.80 if OTP verified at onboarding | 0.50; re-verify at next login |
| Devices and IPs from login logs | Device, IPAddress nodes | Observed | — |
| Linked bank accounts | BankAccount node | 0.90 if settlement has succeeded | 0.50 |
| Merchant registration, directors, UBOs | Business, BusinessRegistration, Person nodes | Per document on file | — |
| Transactions, chargebacks, SAR flags | Account node (SAR flags MLRO-only) | Observed | — |

Mapping is config, not code, so a schema change in the WiPay database doesn't need a release:

```json
{
  "mapping_version": "wipay-kyc-db-1.0",
  "source_table": "kyc_customers",
  "subject_key": "customer_id",
  "fields": [
    { "column": "first_name", "attribute": "person.legal_name.given", "normaliser": "name" },
    { "column": "last_name", "attribute": "person.legal_name.family", "normaliser": "name" },
    { "column": "dob", "attribute": "person.date_of_birth", "normaliser": "date_ddmmyyyy" },
    { "column": "id_number", "attribute": "identity_document.document_number", "tokenise": true },
    { "column": "id_type", "attribute": "identity_document.doc_type", "value_map": { "NID": "national_id", "DP": "drivers_permit", "PP": "passport" } },
    { "column": "phone", "attribute": "phone.e164", "normaliser": "nanp_e164" },
    { "column": "kyc_verified_at", "attribute": "_meta.original_verification_at" },
    { "column": "kyc_method", "attribute": "_meta.original_verification_method" }
  ],
  "confidence_rules": [
    { "if": "_meta.original_verification_method == 'idv_vendor'", "then": 0.85 },
    { "else": 0.5 }
  ]
}
```

## 11.4 Data quality report (first deliverable)

Before any scoring, run a profile of the existing base: share of records with a document on file, expired documents, missing DOB, duplicate document numbers, duplicate phones and bank accounts, unverified emails, address format classes, and records last refreshed more than 3 years ago. This report tells you the size of the remediation job, and it often finds fraud on its own.

## 11.5 Back-book run plan

1. Load everything; build link keys; run internal link analysis (cheap, highest value).
2. Re-screen every customer and controller against sanctions and PEP lists (required anyway for ongoing monitoring).
3. Merchant web enrichment, highest-volume and highest-risk merchants first.
4. Email and phone intelligence for consumers, rate-limited to budget.
5. Score everyone; send only exceptions to reviewers. Expect a large first queue, so size the reviewer team from the data quality report.
6. Then switch to monitoring mode: daily screening deltas, change capture on the KYC database, and periodic refresh by risk band.

## 11.6 Privacy steps before enrichment starts
- Update the privacy notice and tell existing customers about the enrichment (screening, fraud checks, merchant web review). In-app notice plus email.
- DPIA covering the back-book run, especially in Jamaica.
- Legitimate interest assessment for consumer email and phone intelligence and for merchant web enrichment.
- Confirm cross-border transfer terms for every vendor that receives existing customer data.

## 11.7 Roadmap changes (replaces sprints 1–2 focus)

| Sprint | Change |
|---|---|
| 1 | Read-only DB connector, mapping config, data quality report, graph load |
| 2 | Internal link engine across the full base; first link-analysis findings to the MLRO |
| 3 | Screening re-run and scoring v1 on existing customers (shadow) |
| 4 | Reviewer console on the exception queue |
| 5 | Merchant web enrichment (search API, website, registry, listings) |
| 6 | Monitoring mode, change capture, rights handling, bias report |
| Phase 2 | New-customer onboarding flow (section 4) feeding the same pipeline |

## 11.8 What I need from you for this version
1. **Database access:** read replica, nightly export, or API? Which database engine, and what tables hold KYC, documents, devices and transactions?
2. **Verification metadata:** does the database record *how* each customer was verified (vendor, date, document image on file)? This decides confidence for the whole back book.
3. **Volume:** number of consumers and merchants per country. This sets screening and enrichment cost.
4. **Scope of consumer enrichment:** confirm consumers get screening, email/phone intelligence and internal links only, with open-web search limited to merchants and their controllers' screening.
