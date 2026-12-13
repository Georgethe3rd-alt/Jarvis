# 10. Risks, Failure Modes and Open Questions

## 10.1 Risks and failure modes

| # | Risk / failure mode | Impact | Mitigation |
|---|---|---|---|
| R1 | IDV vendor lacks templates for current TT, JM or BB document versions | High manual-review rate, poor customer experience | Test real consented samples in Sprint 0; passport-first path; manual review checklist; contract clause to add templates within 60 days |
| R2 | Liveness and face match perform worse on darker skin tones, older users, low-end phones, outdoor light | Unfair rejection; reputational and regulatory risk | Vendor bias test before signing (3.6); retry and video-call fallback; never reject on liveness alone |
| R3 | Sanctions screening floods reviewers with false positives on common names | Backlog, missed real hits | Secondary-identifier discounting; tuned thresholds; per-name-structure monitoring |
| R4 | Domestic PEP coverage gaps | Missed PEPs, regulatory finding | WiPay PEP supplement list; PEP self-declaration question |
| R5 | Company registries offline, slow or outdated | Merchant onboarding delays, false director conflicts | Manual-upload path; accept board resolutions and notices of change; never reject on registry unavailability |
| R6 | Thin-footprint applicants penalised by stacking weak signals | Financial exclusion of the elderly, rural and unbanked | Weak signals capped and only scored in combination; P4 acceptance test; monthly disparity report |
| R7 | Carrier NAT makes many users share IPs | False velocity alerts | Exclude carrier ASN ranges from IP velocity |
| R8 | Shared family devices | False mule alerts | Household rule; reviewer "household" tag |
| R9 | Synthetic identities with genuine faces and real-looking documents | Losses | Document number and face cross-links, post-onboarding behaviour monitoring, tier limits |
| R10 | Deepfake and injection attacks on liveness | Account takeover, fraud | Vendor with injection-attack detection, app attestation (Play Integrity, App Attest), periodic red-team |
| R11 | Insider misuse of reviewer access | Privacy breach | Masking, reveal reasons, watermarking, access reviews, anomaly alerts on reveals |
| R12 | Data breach of central identity store | Severe harm, 72 h JM notification | Field-level encryption, tokenisation, crypto-shredding, minimal biometric retention, incident runbook |
| R13 | Tipping off through applicant messaging | Criminal offence | Generic adverse messages; SAR flags MLRO-only |
| R14 | Vendor lock-in or price rises | Cost | Adapter layer, owned evidence, dual-vendor readiness |
| R15 | Cross-border transfer non-compliance | Regulatory | DPAs, transfer assessments, disclosure, Decision 5 |
| R16 | TT DPA proclamation changes mid-build | Rework | Design to the full Act from day one |
| R17 | Scorecard drift as fraud patterns change | Rising losses or false positives | Monthly performance review; challenger model from month 6 |
| R18 | Reviewers over-trust the score | Rubber-stamping | Show evidence before score on conflicts; blind double-review sample; override analytics |
| R19 | Web presence review drifts into personal profiling | Breach of prohibitions | Allowed-fields whitelist in schema; reviewer training; no scraping tools provided |

## 10.2 Open questions for you before any code is written

1. **Licences:** which WiPay entity holds which authorisation in TT, JM and BB, and what limits and CDD tiers does each licence allow?
2. **Supervisor:** for AML in each country, is WiPay supervised by the central bank, the FIU, or both?
3. **Existing customers:** how many, at what KYC standard, and do we need a remediation programme to bring them into the graph?
4. **Volumes:** expected monthly applications by country, tier and merchant type for year 1.
5. **Current vendors:** any existing contracts (IDV, screening, SMS) we must use or exit?
6. **Historical fraud data:** can we label past fraud, chargebacks and SARs (MLRO-only access) to calibrate thresholds?
7. **Expired documents:** does any country's guidance or your policy accept recently expired documents, or documents without expiry (some voter IDs)?
8. **Non-residents and diaspora:** are diaspora customers in scope at launch, and with what limits?
9. **Minors:** minimum age per product (18? 16 with guardian?)
10. **Merchant types:** any prohibited or restricted categories beyond card-scheme rules (for example, gaming, crypto, money services, cash-intensive)?
11. **Sole traders:** must they have a registered business name, or can individuals accept payments as merchants?
12. **Language:** English only, or also Spanish (for example, Venezuelan residents in TT) and French/Kwéyòl for future Eastern Caribbean markets?
13. **Agent network:** is there a physical location or agent network for in-person verification as the non-biometric fallback?
14. **Credit bureau:** do you want bureau data at all? It adds coverage but also regulatory and fairness obligations.
15. **Reviewer team:** in-house or outsourced, which country, what hours (SLA coverage)?
16. **Data residency:** any bank partner, card scheme or regulator requirement on where data is hosted?
17. **Appeals:** who handles applicant appeals and what is the service standard?
18. **Board approval:** who approves the CDD policy changes and the risk appetite statement this design implements?
