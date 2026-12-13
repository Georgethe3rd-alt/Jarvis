# 3. Scoring Model

## 3.1 Three scores, kept separate on purpose

| Score | Question it answers | Scale | Direction | Owner |
|---|---|---|---|---|
| **Identity confidence (IC)** | Is this a real person or business, and is the applicant who they claim? | 0–100 | Higher is better | Onboarding product |
| **Fraud risk (FR)** | Is this application likely to cause loss or abuse (synthetic ID, mule, account takeover, bust-out merchant)? | 0–100 | Higher is worse | Fraud team |
| **Compliance risk (CR)** | What level of due diligence do our AML/CFT duties require, and is there a legal bar? | 0–100 plus band Low / Medium / High / Prohibited | Higher is worse | MLRO per country |

They are not added together. A legitimate domestic PEP can have IC 95, FR 5 and CR 80: they should be onboarded under enhanced due diligence (EDD), not rejected. Mixing the scores would hide that.

**Model approach for MVP: transparent points-based scorecard**, versioned in configuration, with every contribution logged. Reason: regulators and reviewers can read it, it works without labelled Caribbean fraud data (which WiPay does not yet have in volume), and it is easy to test for bias. From month 6, train a gradient-boosted model with monotonic constraints on the logged outcomes and use it only as a challenger until it beats the scorecard on both accuracy and the fairness tests in 3.6.

## 3.2 Identity confidence (IC)

Start at 0 and add points for evidence; cap at 100. Unavailable checks are removed from the denominator (see 3.2.2), never scored as zero.

| Signal | Points | Notes |
|---|---|---|
| Email OTP verified | 5 | |
| Phone OTP verified, mobile line | 10 | VoIP line: 3 |
| ID document authentic (template + security features pass) | 20 | |
| MRZ checksum valid (passports, ID cards with MRZ) | 5 | ⚠ some TT/JM cards lack MRZ; reallocated |
| NFC chip signature verified (e-passport) | 10 | Optional bonus; not required |
| Selfie liveness pass | 10 | |
| Face match selfie vs document ≥ vendor threshold | 15 | |
| Declared name matches document (normalised, ≥ 0.92 similarity) | 8 | |
| Declared DOB matches document | 7 | |
| Address consistent: community in region gazetteer, and region consistent with IP or device geolocation, or proof-of-address document | 5 | Landmark addresses score the same as formal ones |
| Bank account verified (micro-deposit or bank letter, name matches) | 5 | |
| Prior WiPay account in good standing with same document key | 5 | |
| Email age > 1 year or seen in other services (vendor) | 0–3 | Capped low on purpose: thin footprint must not hurt |
| **Penalties** | | |
| Name mismatch beyond tolerance, unresolved | −15 | |
| DOB mismatch (not explainable as day/month swap) | −20 | |
| Document expired | −10 | Whether recently expired documents are acceptable is open question Q7 in section 10 |
| Face match fail | −40 | Routes to review; liveness fail routes to retry first |

### 3.2.1 Merchant IC adds

| Signal | Points |
|---|---|
| Registry record found, active, name matches | 25 |
| Every declared director found on registry extract | 15 |
| Every declared beneficial owner ≥ 25% (10% for higher-risk MCCs) identified and verified as a Person | 15 |
| Trading address consistent with registry or proof of business address | 5 |
| Business email on business domain, or provided web presence consistent with name, phone and address | 5 |
| Settlement bank account in business name verified | 10 |
| Penalties: director on application not on registry (−20); registry status struck off or in default (−30); business name mismatch (−15) | |

Merchant IC = 50% business-level IC + 50% average of IC for each director/UBO, with the lowest-scoring controller shown prominently.

### 3.2.2 Handling unavailable checks

`IC = 100 × (points earned) / (points available for this country, document and tier)`

Example: a Jamaican driver's licence with no MRZ and no NFC chip has 15 fewer points available, so the denominator shrinks. A check that **failed** stays in the denominator. A check that was **unavailable** because of a vendor outage forces `manual_review` only if it is mandatory for the tier (for example, sanctions screening), never a reject.

**Bands:** High ≥ 80 · Medium 60–79 · Low 40–59 · Very low < 40.

## 3.3 Fraud risk (FR)

Start at 0, add risk points, cap at 100.

| Signal | Points | Fairness note |
|---|---|---|
| Device seen on ≥ 3 other applications in 30 days | 25 | Shared family phones are common: 2 applications on one device = 5 only, and reviewers can mark "household" |
| Device linked to account closed for fraud | 40 | |
| Emulator, rooted or jailbroken device, or app tampering | 20 | |
| IP is TOR or known anonymising proxy | 15 | Commercial VPN alone: 5 |
| IP country differs from declared residence and from SIM country | 10 | Diaspora and travellers exist; never > 10 |
| Document number already on another WiPay profile with a different name or DOB | 50 | Strong synthetic-identity indicator |
| Same face template on another profile with a different name (only if decision 3 permits 1:N internal) | 50 | |
| Bank account shared with unrelated applicants (≥ 3) | 25 | |
| Phone number shared with ≥ 3 unrelated applicants in 90 days | 15 | |
| Velocity: ≥ 5 applications from same IP /24 in 1 hour | 15 | Exclude known carrier NAT ranges (Digicel/bmobile/Flow mobile IPs are heavily shared) |
| Email disposable domain | 15 | |
| Email very new **and** phone very new **and** document freshly issued **and** no prior footprint **and** high requested tier | 10 | Only the combination; each alone = 0 |
| Liveness: presentation attack or deepfake signal | 40 | |
| Document tamper signals | 40 | |
| Breach exposure | 0 at onboarding | Used only to require stronger login authentication |
| **Post-onboarding (refresh)**: chargeback ratio > 1% (merchant), refund abuse, rapid in-and-out flows, dormant-then-spike | 10–40 | |
| **Merchant**: website domain < 30 days and no other trading evidence | 10 | Only for card-not-present MCCs |
| **Merchant**: provided website or social page unreachable, or shows a different business | 10 | Never decisive alone |

**Bands:** Low < 30 · Medium 30–59 · High 60–79 · Critical ≥ 80.

## 3.4 Compliance risk (CR)

Follows the risk-based approach in each country's AML guidance: customer, geographic, product and channel risk.

| Factor | Points |
|---|---|
| Confirmed sanctions match (UN, OFAC, UK, EU, TT court-listed entities, JM designated entities) | **Prohibited** (hard stop, MLRO) |
| Potential sanctions match, unresolved | Hold: no account activity until cleared |
| Foreign PEP, or family/close associate of foreign PEP | 40 |
| Domestic PEP (TT, JM, BB) or international organisation PEP | 30 |
| Adverse media, relevant category (fraud, corruption, drugs, trafficking, terrorism), credible source, < 5 years | 25 |
| Residence or nationality in FATF "call for action" jurisdiction | 50 (EDD mandatory; possibly prohibited by policy) |
| FATF increased-monitoring jurisdiction | 20 |
| Requested tier 2 or merchant volume above threshold | 10–20 |
| High-risk merchant category (money services, gaming, crypto, cash-intensive, charities/NPOs, dealers in precious metals, real estate, used cars) | 20–30 |
| Complex ownership (> 2 layers, foreign holding companies, bearer-share history) | 20 |
| Source of funds not evidenced at tier 2 | 10 |
| Non-face-to-face onboarding | 5 (mitigated by liveness) |

**Bands:** Low < 30 (simplified or standard CDD) · Medium 30–59 (standard CDD) · High ≥ 60 (EDD, senior management approval for PEPs) · Prohibited.

## 3.5 Decision thresholds

| Outcome | Consumer tier 1 | Consumer tier 2 | Merchant |
|---|---|---|---|
| **Auto-approve** | IC ≥ 70, FR < 30, CR < 30, no open conflicts of severity ≥ medium, screening clear | IC ≥ 80, FR < 30, CR < 60, source of funds declared | **Never** at MVP; approve requires reviewer sign-off (can be a 2-minute "fast lane" when IC ≥ 85, FR < 20, CR < 30) |
| **Manual review** | Anything else not in reject | Anything else; all CR ≥ 60 (EDD) | All |
| **Auto-reject (hard rules only)** | Confirmed sanctions match (decided by MLRO, then system enforces); document confirmed forged by vendor *and* second check; document number belongs to a closed-for-fraud account; applicant under minimum age | same | same, plus registry shows company dissolved |
| **Human reject only** | FR ≥ 80 after review; IC < 40 after step-up attempts exhausted | same | same, or unresolved director/UBO inconsistency |

Rules that keep this fair:
- No reject may cite *only* a web-presence, social-media, email-age, breach or thin-footprint signal. The decision engine enforces this: a reject requires at least one reason code from the `identity_failure`, `fraud_confirmed` or `legal_bar` families.
- Thin footprint with good core checks (document, liveness, OTP) must reach tier 1 auto-approve. This is acceptance test AT-3.4 in the roadmap.
- Every adverse action generates an applicant-facing reason in plain language and a route to provide more evidence.

## 3.6 Testing for false positives and bias

### What we measure
- **False positive rate (FPR)**: genuine applicants sent to manual review or rejected. Target: tier 1 manual-review rate ≤ 15%, reject rate for genuine applicants ≤ 1%.
- **Sanctions/PEP false hit rate**: alerts closed as false positive ÷ total alerts. Track by name structure.
- **Time to decision** by segment.
- **Disparity ratio**: for each segment, (manual review or reject rate) ÷ (rate for the best-treated segment). Alert if > 1.25; block release if > 1.5 without documented justification signed by the MLRO.

### Segments we test (no inferred protected attributes)
We do not infer ethnicity or religion from names; that would itself breach the prohibition. We test **structural** segments that act as fairness proxies and are lawful to compute:

| Dimension | Segments |
|---|---|
| Country | TT, JM, BB, and diaspora (resident abroad) |
| Name structure | 1 token, 2 tokens, 3+ tokens, hyphenated, apostrophe, contains a variant-table token, very common surname (top 50 per country), non-Latin script on secondary document |
| Address format class | formal, landmark_based, lot_scheme, district_parish, postcode, c/o |
| Document type | passport, national ID, driver's permit/licence, voter ID |
| Footprint | email age < 30 days, no web presence, prepaid phone, no bank account (unbanked) |
| Age band | 18–24, 25–39, 40–59, 60+ (older applicants struggle with liveness) |
| Device | low-end Android, iOS, web desktop |

### How we test
1. **Synthetic test corpus** (before launch): 5,000 synthetic profiles per country generated from public name-frequency lists and gazetteer communities, with known ground truth (genuine, synthetic ID, document swap, mule cluster). Includes the four named profiles in [fixtures/synthetic-profiles.json](fixtures/synthetic-profiles.json).
2. **Sanctions name-matching test**: run screening against a list of common Caribbean names (for example `Mohammed Ali`, `Ali Khan`, `Garcia`, `Brown`, `Williams`, `Campbell`, `Singh`) and measure hits per 1,000. Tune match threshold and require secondary identifiers (DOB, nationality) before an alert reaches a human.
3. **Liveness and face-match vendor test**: before signing, run the vendor on a consented internal test set covering a range of skin tones, ages and lighting typical of Caribbean phone cameras (outdoor glare, low light). Measure false rejection rate by Fitzpatrick skin-type band, recorded *only* for consenting test participants, not for applicants. Reject vendors where FRR differs by more than 1.5× between bands.
4. **Shadow mode**: for the first 4 weeks of pilot, every automated decision is also reviewed by a human; disagreements are analysed by segment.
5. **Monthly fairness report** to MLRO and Data Protection Officer: disparity ratios, overrides by reviewers, appeal outcomes.
6. **Reviewer consistency**: 5% of manual decisions double-reviewed blind; target agreement ≥ 90%.

### Calibration
Thresholds are set per country once 1,000+ live decisions exist. Until then, use the defaults above and tune only with MLRO sign-off, version-controlled, with a before-and-after disparity report.
