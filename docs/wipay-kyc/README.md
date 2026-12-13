# WiPay KYC Identity Profile System — Design Pack

Status: **design only, no code yet** · Date: 13 December 2026 · Scope: Trinidad and Tobago (TT), Jamaica (JM), Barbados (BB), built so other CARICOM markets can be added

| # | Deliverable | File |
|---|---|---|
| 1 | One-page CEO explanation | this file, section 1 |
| 2 | Data model and identity graph schema | [02-data-model.md](02-data-model.md) |
| 3 | Scoring model, thresholds, bias and false-positive testing | [03-scoring-model.md](03-scoring-model.md) |
| 4 | Onboarding flow by tier, step-up triggers | [04-onboarding-flows.md](04-onboarding-flows.md) |
| 5 | Reviewer screen specification | [05-reviewer-screen.md](05-reviewer-screen.md) |
| 6 | API, webhooks, audit, access, encryption, retention, deletion | [06-api-design.md](06-api-design.md) |
| 7 | Compliance map (TT, JM, BB) | [07-compliance-map.md](07-compliance-map.md) |
| 8 | Vendor integration plan | [08-vendor-plan.md](08-vendor-plan.md) |
| 9 | 90-day MVP roadmap and synthetic test profiles | [09-roadmap-and-test-profiles.md](09-roadmap-and-test-profiles.md), [fixtures/synthetic-profiles.json](fixtures/synthetic-profiles.json) |
| 10 | Risks, failure modes, open questions | [10-risks-and-open-questions.md](10-risks-and-open-questions.md) |
| — | **Five decisions needed before building** | this file, section 2 |
| 11 | **Revised scope: input is WiPay's existing KYC database**, enriched from outside sources | [11-existing-kyc-ingestion.md](11-existing-kyc-ingestion.md) |
| 12 | **Consumer vetting from public records + customer transparency portal** | [12-consumer-vetting-and-transparency.md](12-consumer-vetting-and-transparency.md) |

> **Scope update 2, 13 Dec 2026:** consumers are vetted for public fraud and crime history too, and every customer can see and dispute their profile. Section 12 supersedes the consumer limits in 11.1.

> **Scope update, 13 Dec 2026:** the platform's primary input is WiPay's existing KYC database. Section 11 describes ingestion, enrichment and the back-book run. It takes priority over the onboarding-first sequencing in sections 4 and 9.

Convention used throughout: **⚠ AVAILABILITY** marks a check that may not exist, or may be weak, in a given country, and is always followed by a **Fallback**.

### Availability register (every check that may be missing, with its fallback)

| Check | TT | JM | BB | Fallback |
|---|---|---|---|---|
| Government database verification of ID numbers | ✕ no public API | ✕ (NIDS verification not open to fintechs) **[confirm]** | ✕ **[confirm]** | Document authenticity + liveness + face match; NFC chip on e-passports |
| IDV vendor template for local documents | Partial (older ID cards, driver's permit versions) | Partial (voter ID, NIDS card) | Partial (new Trident ID) | Manual document review checklist; passport-first path |
| MRZ / NFC chip | Passports only | Passports only | Passports, some ID cards | Points removed from denominator, not penalised |
| Tax ID validation (BIR / TRN / TIN) | ✕ | ✕ online | ✕ | Format/check-digit validation; compare with TRN card or document image |
| Address rooftop verification | ✕ weak | ✕ weak (postcodes rarely used) | Partial (postcodes) | Community-in-region gazetteer; proof of address (utility bill, bank statement, JP letter) |
| SIM-swap, line tenure, subscriber name match | ✕ | ✕ | ✕ | Mark unavailable; device binding; OTP possession |
| Open banking / account-name lookup | ✕ | ✕ | ✕ | Micro-deposit; bank letter |
| Company registry API | Online search, no stable API | Paid online search | Online search | Reviewer search with uploaded extract; certified documents from applicant |
| Public beneficial ownership register | ✕ | ✕ | ✕ | Signed UBO declaration plus share register |
| Domestic PEP data from vendors | Thin | Thin | Thin | WiPay PEP supplement list from Gazette and parliament sources; self-declaration |
| Any vendor during outage | — | — | — | `status=unavailable`; case held or reviewed, **never** auto-rejected |

---

## 1. The system on one page (for the Chief Executive)

**What it is.** Every person or business that signs up to WiPay gets a living *identity profile*. Think of it as a map. In the middle is the applicant. Around them are the things they told us: their name, date of birth, email, phone, home address, ID card, the phone or laptop they signed up on, their bank account and, for merchants, their company registration, directors, owners, website and social pages. Each line on the map carries three facts: **where the evidence came from, when we checked it, and how sure we are.**

**What it does.**
1. **Collects** only what the customer's tier needs, with consent recorded word for word.
2. **Verifies** each item against a lawful source: an ID-document and liveness provider, a sanctions and politically exposed persons (PEP) screening provider, the Companies Registry in Port of Spain, Kingston or Bridgetown, phone and email checks, and WiPay's own history.
3. **Connects the dots.** If the same device was used for four other applications this week, or a director's name on the application does not match the Companies Office of Jamaica record, the map shows it.
4. **Scores** the applicant three ways, each with a one-line reason:
   - **Identity confidence:** are they who they say they are?
   - **Fraud risk:** are they likely to abuse us or our merchants?
   - **Compliance risk:** what do our anti-money-laundering duties require?
5. **Routes** the case: clean applicants are approved in minutes, unclear ones go to a trained reviewer who sees the map with conflicts highlighted in red, and only a human can reject on anything other than a hard rule such as a confirmed sanctions match or a forged document.
6. **Keeps watching.** Sanctions lists change, merchants change directors, devices get reused. The profile refreshes on a schedule and on events, and alerts compliance.

**Why it matters to WiPay.**
- **Growth:** most good customers pass in under five minutes with no paperwork, including people with no credit history and a hand-drawn address like "LP 45, Calvary Hill, Arima".
- **Losses:** synthetic identities, mule accounts and shell merchants are caught by links between applications, not by any one check.
- **Regulators:** the Central Bank of Trinidad and Tobago, Bank of Jamaica and Central Bank of Barbados expect risk-based customer due diligence, ongoing monitoring and records you can explain. Every decision here has an audit trail and a plain-English reason.
- **Trust:** we do not scrape social media, buy leaked data, use face recognition on public photos, or guess anyone's race, religion, health or politics. Social media can raise a question; it can never reject anyone on its own.

**What it is not.** It is not a credit score, not a surveillance tool, and not an automatic rejection machine. Thin digital footprint is not a fraud signal. Many honest Caribbean customers have a prepaid Digicel or bmobile line, a Gmail address made last month and no website. The design protects them explicitly and is tested for it.

**Cost shape.** Mostly per-check vendor fees (ID verification is the largest, roughly one to three US dollars per verification at indicative market rates; to be confirmed by quotes), plus a small build team. We build the graph, scoring, reviewer screen and audit trail ourselves, because that is our competitive asset and our regulatory record. We buy commodity checks and keep the right to switch vendors.

**90-day outcome.** A working MVP in Trinidad and Tobago and Jamaica covering consumer tiers 1 and 2 and merchants, with a reviewer console, monitoring alerts and a bias test report signed off by Compliance before the first live customer.

---

## 2. The five decisions I need from you before building

1. **Launch markets and licence perimeter.** Confirm MVP is TT and Jamaica only, with Barbados in phase 2, and confirm for each country which WiPay entity is licensed or registered, by whom (CBTT, Bank of Jamaica, Central Bank of Barbados, or FIU registration only), and the transaction limits each licence allows. Tier limits in this pack are placeholders until you confirm.
2. **Risk appetite and automation level.** Approve the default thresholds in [03-scoring-model.md](03-scoring-model.md) and decide whether the system may **auto-approve** tier 1 consumers and **auto-reject** only on hard rules (confirmed sanctions match, confirmed forged document, confirmed duplicate of a closed-for-fraud account), with every other adverse outcome going to a human. My recommendation is yes to both.
3. **Biometrics policy.** Decide whether selfie and liveness are required from tier 1 or only from tier 2, whether WiPay stores the face template or only the vendor's pass or fail result, and the retention period for selfie images. This sets your highest data protection exposure, especially under Jamaica's Data Protection Act.
4. **Vendor strategy and budget.** Choose between one orchestration vendor that bundles ID verification, screening and device checks (faster, more lock-in) and best-of-breed vendors behind our own adapter layer (slower by about two sprints, cheaper at scale, portable). I recommend the adapter layer with one primary vendor per category. Approve a monthly vendor budget ceiling for the pilot.
5. **Data residency and the data protection officer.** Decide where personal data is hosted (cloud region, and whether any regulator or bank partner requires in-country or in-region storage), who is named Data Protection Officer for Jamaica (required for registration with the Information Commissioner) and Barbados, and who owns the Money Laundering Reporting Officer (MLRO) sign-off on scoring rules in each country.
