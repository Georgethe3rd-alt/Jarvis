# 5. Reviewer Screen Specification

## 5.1 Users
- **Onboarding reviewer**: tier 1 and 2 consumer cases.
- **Merchant underwriter**: merchant cases.
- **Compliance analyst**: screening hits, EDD, PEPs.
- **MLRO** (per country): final say on sanctions, PEP approval, suspicious activity reporting.
- **Investigator**: cross-profile link analysis (can open linked profiles).

## 5.2 Layout (desktop, 1440 px minimum)

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ HEADER: Case KYC-TT-2026-004812 · Consumer · Tier 2 requested · TT · SLA 3h 12m left │
│ [IC 64 Medium] [FR 47 Medium] [CR 35 Medium]   Recommended: Manual review          │
│ "Name on licence differs from declared name; device seen on 2 other applications"   │
├───────────────────────────────┬──────────────────────────────────────────────────────┤
│ LEFT 60%: PROFILE MAP          │ RIGHT 40%: EVIDENCE PANEL (selected node/edge)      │
│                                │                                                      │
│        (Email)───(Phone)       │ Edge: Person ── HOLDS_DOCUMENT ── TT Driver's Permit │
│           \       /            │ Status: CONFLICT (red)                               │
│           [PERSON]────(Device)═══(2 other applicants)                                 │
│          /   |    \            │ Declared: "Shania Marie Ramlogan"                    │
│   (Address) (ID doc)(Selfie)   │ On document: "Shania Ramlogan-Ali"                   │
│              ║ red             │ Similarity 0.81 (threshold 0.92)                     │
│                                │ Source: idv_vendor_primary · ref 7f3a…  · 14:04 AST  │
│ Legend: green verified,        │ Evidence: [front image] [back image] [vendor JSON]   │
│ grey unverified/unavailable,   │ Likely explanation offered by system: married name   │
│ amber partial, RED conflict    │ Actions: [Request marriage cert] [Accept with note]  │
│                                │          [Mark as conflict confirmed]                │
├───────────────────────────────┴──────────────────────────────────────────────────────┤
│ BOTTOM TABS: Score breakdown | Checks timeline | Screening hits | Links | Notes | Audit│
├──────────────────────────────────────────────────────────────────────────────────────┤
│ DECISION BAR: [Approve] [Approve with conditions ▼] [Request info ▼] [Escalate to MLRO]│
│               [Reject ▼ reason code required]   Notes (required for override)        │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

## 5.3 Profile map rules
- Nodes are icons with labels; masked values by default (`+1 868 ***-0142`, `k****@gmail.com`, ID `****4417`). "Reveal" is per-field, needs a reason chosen from a list, and is logged.
- **Edge colour**: green (verified, confidence ≥ 0.8), amber (0.4–0.79 or partially verified), grey dashed (claimed or unavailable), **red solid (conflict)**. Red edges also pulse once on load and are listed in a "Conflicts (n)" chip in the header.
- **Node badge**: confidence percentage and a small ⚠ if any check was unavailable, with tooltip "Not checked: no carrier SIM-swap data in TT. Not counted against applicant."
- **Cross-applicant links** are shown as a collapsed cluster node ("2 other applicants") with masked summaries: application date, status, country, shared element. Expanding requires investigator role.
- For merchants the map has the Business at the centre, with Registry, Directors, UBOs, Trading address, Web presence and Settlement account as nodes; each director/UBO opens their own person sub-map.

## 5.4 Score breakdown tab
For each score: the total, the band, the **one-line reason** (generated from the top contributing factors, maximum 140 characters), and a table of every contributing signal with points, source and evidence link. Unavailable checks are listed separately as "Not counted".

Example one-line reasons:
- IC 64: "Document authentic and selfie matches, but declared name differs from document."
- FR 47: "Device used for 2 other applications this week; IP and SIM country consistent."
- CR 35: "Tier 2 requested; source of funds declared as self-employed, not yet evidenced."

## 5.5 Screening hits tab
Side-by-side: applicant data vs list entry (name, DOB, nationality, list, listing date, source URL). Reviewer chooses *True match*, *False positive* (reason: DOB differs, nationality differs, deceased, other) or *Escalate*. A true sanctions match can only be confirmed by the MLRO, and triggers a freeze workflow and reporting checklist (FIUTT, FID Jamaica, FIU Barbados as applicable). **Do not tip off**: the applicant-facing message is generic.

## 5.6 Decision rules in the UI
- Reject requires a reason code from `identity_failure`, `fraud_confirmed` or `legal_bar`. The button is disabled if the only adverse items are web-presence, footprint or breach signals, with an inline explanation.
- Overriding the recommended action requires a note of at least 30 characters.
- Approve with conditions: lower tier, lower limit, evidence due within N days, enhanced monitoring.
- Four-eyes approval required for: PEP onboarding (senior management), merchant in high-risk MCC, any approval where FR ≥ 60.

## 5.7 Queue and SLAs
Queue filters by country, tier, SLA, CR band, conflict type. Defaults: tier 1 SLA 4 business hours, tier 2 1 business day, merchant 2 business days. Cases auto-assign by skill and language. Reviewer productivity and override rates are visible to team leads.

## 5.8 Accessibility and security
WCAG 2.2 AA, colour never the only signal (red edges are also solid with a ✕ marker). Screen watermarked with reviewer ID; copy and print disabled on evidence images; session timeout 15 minutes; access only from managed devices via SSO with MFA.
