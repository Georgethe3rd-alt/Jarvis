# 8. Vendor Integration Plan

Prices are **indicative market ranges for planning only**; get written quotes, and expect volume tiers and minimum annual commitments to dominate the real cost.

## 8.1 Buy vs build

| Category | Buy or build | Shortlist to evaluate (examples, not endorsements) | Cost drivers | Caribbean coverage risks and fallback |
|---|---|---|---|---|
| **Document verification and liveness** | Buy | Onfido (Entrust), Veriff, Jumio, Sumsub, Incode, Persona; Regula or ReadID for NFC passport reading | Per verification (roughly US$1–3), liveness add-on, NFC add-on, manual-review add-on, minimum commit | ⚠ Template coverage for TT national ID and driver's permit versions, JM driver's licence, voter ID and NIDS card, BB national ID including new Trident ID. **Test each with real consented samples before signing.** Fallback: manual document review checklist; passport-first path |
| **Sanctions, PEP, adverse media** | Buy | ComplyAdvantage, LSEG World-Check, Dow Jones Risk & Compliance, LexisNexis Bridger, Sanction Scanner | Per screening, per monitored profile per year, adverse media add-on | ⚠ Domestic Caribbean PEP coverage is often thin. Fallback: WiPay-maintained domestic PEP supplement list (parliamentarians, senators, permanent secretaries, judges, state enterprise board chairs, senior police and military) from public Gazette and parliament sources, refreshed quarterly; local court-listed terrorist entities loaded from FIU publications |
| **Phone intelligence and OTP** | Buy | Twilio (Verify, Lookup), Telesign, Vonage, Prove | Per OTP (SMS to Caribbean numbers is relatively expensive), per lookup | ⚠ SIM-swap, tenure and subscriber-name match APIs generally not available from Digicel, bmobile or Flow. Fallback: mark unavailable; rely on device binding; explore direct carrier partnerships later |
| **Email risk** | Buy | SEON, Emailage (LexisNexis), Ekata | Per lookup | Works globally; weak signal; capped weighting |
| **Device and IP intelligence** | Buy | Fingerprint, SEON, Sardine, ThreatMetrix | Per event or per monthly active user | Carrier NAT: many users share mobile IPs; tune velocity rules |
| **Breach exposure** | Buy | Have I Been Pwned (commercial API, k-anonymity), or a breach signal bundled in the email-risk vendor | Subscription | Store count/flag only |
| **Address** | Build (gazetteer) + buy geocoding | Google Maps Platform geocoding, Loqate for BB postcodes | Per geocode | ⚠ Poor rooftop coverage in TT/JM. Fallback: community-in-region gazetteer, proof of address |
| **Company registry** | Build adapters + manual | TT Companies Registry online search, Companies Office of Jamaica online search, CAIPO Barbados; OpenCorporates for foreign parents | Per search fees; reviewer time | ⚠ No stable public APIs. Fallback: reviewer search with uploaded extract; applicant-provided certified documents |
| **Bank account verification** | Build | Micro-deposit through WiPay's own rails; bank letter upload | Transfer fees, ops time | ⚠ No open banking or account-name lookup in TT/JM/BB. Fallback above |
| **Credit bureau (optional, tier 2/merchant only)** | Buy, later | TransUnion (TT, JM), CreditInfo Jamaica, CRIF NM Credit | Per enquiry, regulatory registration | Only with lawful basis and explicit disclosure; never for tier 1; not a required check |
| **Identity graph, link engine, scoring, reviewer console, audit, DSR** | **Build** | — | Engineering team | This is WiPay's core asset and regulatory record |
| **Case management** | Build (MVP is thin) | Could buy later (Unit21, Hummingbird) | Seats | Keep data model ours |

## 8.2 Avoiding lock-in
1. **Adapter layer**: every vendor sits behind an internal interface (`DocumentVerifier`, `LivenessChecker`, `Screener`, `PhoneIntel`, `EmailIntel`, `DeviceIntel`). Vendor responses are stored raw as evidence *and* mapped to WiPay's assertion schema. Scoring reads only WiPay's schema.
2. **Own the evidence**: contract right to export document images, selfies and results in bulk, in open formats, within 30 days of termination, then certified deletion.
3. **Own the PEP supplement and gazetteer** so switching screening vendors does not lose local knowledge.
4. **Dual-vendor readiness**: build two adapters for screening and IDV in the first 6 months even if only one is live; run 5% of traffic through the second as a benchmark.
5. **Contract terms**: no exclusivity; 12-month terms with price caps; volume tiers that count all three countries; SLA credits; data processing terms meeting JM and BB law; audit rights; sub-processor notice; deletion API.
6. **Device ID portability**: store our own device hash alongside the vendor's device ID, so link history survives a vendor switch.

## 8.3 Orchestration vendor option
Sumsub, Persona or similar can bundle IDV, screening and device checks with a hosted flow in weeks. Faster to market, but the graph and scores would partly live in the vendor. If chosen (Decision 4), still feed every result into WiPay's own graph from day one.

## 8.4 Cost model inputs needed from you
Expected monthly applications per country and tier, approval mix, monitored-profile count, reviewer headcount and salary band, SMS volume. With these, a per-approved-customer cost can be built; the biggest levers are IDV price, how many tier 1 applicants need selfie (Decision 3), and the manual-review rate.
