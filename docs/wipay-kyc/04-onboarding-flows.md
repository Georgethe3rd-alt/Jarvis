# 4. Onboarding Flow by Tier

Tier limits below are **placeholders**. Final limits must match each WiPay licence and the local simplified-due-diligence rules (Decision 1). Shown in USD equivalent; the product displays TTD, JMD or BBD.

| Tier | Who | Indicative limit | Due diligence level |
|---|---|---|---|
| **Tier 1: low value consumer** | Wallet for top-ups, bill pay, small P2P | ≤ US$500 balance, ≤ US$1,000/month | Simplified CDD where the country permits it |
| **Tier 2: high value consumer** | Higher wallet limits, cross-border, card issuance | ≤ US$10,000/month | Standard CDD plus source of funds |
| **Merchant** | Sole trader to company, card and wallet acceptance | Set by underwriting | Standard or enhanced CDD on business and controllers |

## 4.1 Common start (all tiers)

1. **Consent screen**: purposes, data categories, vendors, retention, rights. Recorded with version and hash (wording in [07-compliance-map.md](07-compliance-map.md)).
2. **Device and session signals** collected silently from this point (device ID, IP, timezone, app integrity). Disclosed in the consent text.
3. **Phone OTP** (SMS, WhatsApp fallback). ⚠ AVAILABILITY: SMS delivery to some prepaid numbers can be delayed. **Fallback:** WhatsApp OTP, then voice call OTP.
4. **Email OTP** (magic link or code).
5. **Basic details**: legal name, DOB, nationality, residential address (with format-class aware address form: free-text "landmark or directions" field, region/parish dropdown, optional postcode).

## 4.2 Tier 1: low value consumer

| Step | Check | Pass | If unavailable |
|---|---|---|---|
| 1 | Phone OTP, carrier and line type | Mobile, OTP confirmed | Line-type lookup down: proceed, mark unavailable |
| 2 | Email OTP, disposable check | Not disposable | Proceed |
| 3 | ID document capture (one of: passport, national ID, driver's permit/licence, voter ID) | Authentic, data extracted | ⚠ vendor lacks template for document version (for example new Barbados Trident ID, older TT ID card): **Fallback** manual document review by trained reviewer with security-feature checklist |
| 4 | Selfie with passive liveness *(Decision 3: may move to tier 2 only)* | Liveness pass, face match | Retry twice, then active liveness, then video call with reviewer |
| 5 | Sanctions screening (mandatory) | No potential match | Vendor down: account created in `pending` with no transactions until screening completes |
| 6 | PEP screening (light) | No match or declared PEP → move to tier 2 flow | Same as above |
| 7 | Internal links (device, document key, phone) | No adverse links | — |
| 8 | Score and decide | Auto-approve per 3.5 | — |

Target: 80%+ of genuine tier 1 applicants approved in under 5 minutes.

## 4.3 Tier 2: high value consumer

Everything in tier 1, plus:

| Step | Check |
|---|---|
| 1 | Selfie, liveness and face match mandatory (active liveness if passive score marginal) |
| 2 | Occupation, employer, source of funds, expected monthly activity, purpose of account |
| 3 | Proof of address if address not consistent, or format class is `c/o` or `po_box` (utility bill, bank statement, JP letter, < 3 months old) |
| 4 | Tax identifier: JM TRN (common and expected in Jamaica), TT BIR number, BB TIN. ⚠ AVAILABILITY: no public real-time validation API. **Fallback:** format and check-digit validation where a published algorithm exists, otherwise capture and verify against TRN card or document image in review |
| 5 | Full PEP and adverse media screening, plus ongoing monitoring enrolment |
| 6 | Bank account link: micro-deposit or bank-issued letter, account name compared to legal name |
| 7 | Source-of-funds evidence (payslip, job letter, bank statement) if requested volume > tier 2 evidence threshold or CR ≥ 30 |

## 4.4 Merchant

| Step | Check | ⚠ Availability and fallback |
|---|---|---|
| 1 | Business type: sole trader, company, partnership, NPO | — |
| 2 | Registry lookup by registration number and name | TT Companies Registry: online search available but no stable public API. **Fallback:** reviewer runs search and uploads extract, or applicant uploads certified certificate of incorporation and latest annual return. JM Companies Office of Jamaica: paid online search. BB CAIPO: online search. All: registry downtime → `unavailable`, case held in review, never auto-rejected |
| 3 | Directors and secretary: compare declared list with registry extract | Registry extract may be out of date if annual returns not filed; reviewer can accept board resolution plus notice of change of directors |
| 4 | Beneficial owners ≥ 25% (10% for high-risk MCC): each goes through tier 2 person checks | ⚠ beneficial ownership registers are not public in TT, JM or BB. **Fallback:** applicant declaration signed by a director, plus shareholder register or share certificates |
| 5 | Authorised signatory: person completing onboarding must be a director or provide a board resolution | — |
| 6 | Trading address and business proof (utility bill, lease, photo of premises with geotag from the app) | Market vendors and home-based businesses: geotagged photo plus declaration accepted |
| 7 | Web and social presence the applicant provides: website, Facebook/Instagram business page, Google Business Profile, WhatsApp Business catalogue | Many genuine Caribbean SMEs trade only on Instagram or WhatsApp. **No web presence is not a negative signal for card-present or low-volume merchants** |
| 8 | Domain age, SSL, refund policy and terms pages (card-not-present only, scheme requirement) | — |
| 9 | MCC classification and prohibited-business check | — |
| 10 | Settlement account in business name, verified | Sole trader may settle to personal account in their own name |
| 11 | Sanctions, PEP and adverse media on business and all controllers | — |
| 12 | Underwriting: expected volume, average ticket, delivery timeframe, chargeback exposure | — |
| 13 | Reviewer decision (always human at MVP) | — |

## 4.5 Step-up triggers

| Trigger | Step-up action |
|---|---|
| IC 40–69 at tier 1 | Retake document photo, add second document, or active liveness |
| Name or DOB mismatch | Ask for explanation and second document (for example birth certificate, marriage certificate, deed poll) |
| Liveness fail twice | Live video verification with reviewer (scheduled, 5 minutes) |
| Address unverifiable or `c/o` | Proof of address |
| Device shared with ≥ 3 applicants | Reviewer call; household confirmation accepted with evidence |
| Potential sanctions or PEP match | Collect DOB/nationality evidence to discount; MLRO review |
| Requested tier upgrade or cumulative volume reaching 80% of tier limit | Tier 2 checks |
| New device plus phone number change plus password reset within 24 hours | Re-run liveness against stored result before payouts |
| Merchant: chargebacks > 1% for 2 consecutive months, sudden volume increase > 3× trailing average, change of directors, change of settlement account | Re-underwrite, refresh registry extract, re-screen new controllers |
| Periodic refresh due (Low CR: 3 years, Medium: 2 years, High/PEP: 1 year) | Re-screen, re-confirm details, request new document if expired |
| Adverse media alert from monitoring | Analyst review; customer contact if material |

## 4.6 Flow diagram (consumer)

```
Consent ─► Phone OTP ─► Email OTP ─► Basic details ─► ID doc ─► Selfie/liveness
                                                                     │
           ┌─────────────────────────────────────────────────────────┘
           ▼
   Screening + internal link check ─► Score (IC, FR, CR)
           │
   ┌───────┼──────────────────────────────┬──────────────────────┐
   ▼       ▼                              ▼                      ▼
Approve  Step-up (retake, 2nd doc,     Manual review         Hard-rule reject
tier 1   proof of address, video)      (reviewer console)    (MLRO-confirmed
           │                              │                   sanctions, forged doc)
           └──► re-score ─────────────────┘
```
