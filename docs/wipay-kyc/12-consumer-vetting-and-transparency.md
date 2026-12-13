# 12. Consumer Vetting from Public Records, with a Customer Transparency Portal

**Change (13 Dec 2026):** consumers are vetted for public fraud and crime history as well as merchants. Every customer can see what WiPay holds and what it found, dispute it, and decide whether to keep using the service. This section supersedes the consumer limits in 11.1.

## 12.1 The principle

Search wide, attach carefully. Anything found online is a **lead** until it matches the customer on at least two strong identifiers. Only confirmed, relevant findings go into the profile, the score and the customer's view. That one rule keeps a fraud record belonging to a different "Andre Campbell" off your customer's file.

## 12.2 Sources for consumers

| Source | What it finds | TT | JM | BB | How accessed |
|---|---|---|---|---|---|
| Sanctions, PEP, adverse media vendor | Sanctions, terrorism listings, financial-crime news, regional and international | ✔ | ✔ | ✔ | Vendor API (already in plan) |
| Local news archives | Fraud, scam, larceny, cybercrime arrests and convictions reported in the press | Guardian, Express, Newsday | Gleaner, Observer | Nation, Barbados Today | Licensed news API or the screening vendor's local-news add-on. ⚠ AVAILABILITY: archive coverage varies. Fallback: targeted search API (below) |
| Published court judgments | Fraud, judgment debts, civil fraud findings | Judiciary of TT judgments database | Supreme Court and Court of Appeal judgments online | Judiciary of Barbados published judgments | Search portals and APIs where offered; reviewer search otherwise. ⚠ AVAILABILITY: magistrates' court matters, where most small fraud cases are heard, are mostly **not** published. Fallback: news, plus police certificate for high tiers |
| Official Gazettes | Bankruptcy and insolvency, court orders, forfeitures, listed entities | TT Gazette | Jamaica Gazette | Official Gazette | Periodic download and indexing (public documents) |
| Regulator warnings and enforcement | Unlicensed schemes, investment fraud, banned individuals | CBTT, TTSEC, FIUTT notices | FSC, BOJ, FID notices | FSC, Central Bank notices | Periodic download and indexing |
| Targeted web search | Anything else public: scam reports, consumer complaints, news not in archives | ✔ | ✔ | ✔ | **Official search engine APIs** (Bing Web Search, Google Programmable Search) on name + town + age-relevant terms (fraud, scam, charged, court). Results are leads for a reviewer |
| Public social media pages | Posts about scams naming the person, fraud-victim groups | ✔ | ✔ | ✔ | Only pages that the search API returns, viewed by a reviewer as any member of the public would. No automated scraping of Facebook, Instagram, TikTok or X |
| Fraud data-sharing consortium | Confirmed fraud at other banks and fintechs | Build | Build | Build | WiPay-led data-sharing agreement with other institutions, under each country's data protection law. ⚠ AVAILABILITY: no regional consortium exists today **[confirm]**. Fallback: WiPay's own history only |
| Credit bureau (with consent) | Defaults, judgments, fraud markers | TransUnion | CreditInfo, CRIF | **[confirm bureau]** | Bureau API; tier 2 and merchants; consent required |
| Police certificate of character (customer-provided) | Criminal record | TTPS certificate | JCF police record | Police certificate | Requested only for high tier or after an unresolved serious lead |
| Voluntary account linking | Account age and existence (Google, Facebook, LinkedIn login) | ✔ | ✔ | ✔ | OAuth with the customer's permission; positive signal only, never negative |
| WiPay internal | Prior accounts, chargebacks, device, bank and document reuse | ✔ | ✔ | ✔ | Internal |

**Still excluded:** people-search and data-broker sites with no lawful basis; leaked or breached databases; face search or reverse image search; scraping platforms against their terms. These add little after the sources above, and each could make the whole programme unlawful.

## 12.3 Turning a lead into a finding

| Step | Rule |
|---|---|
| 1. Match | Lead must match on name (normalised, ≥ 0.92) **plus at least one** of: DOB or stated age within 1 year at publication date, ID number, exact address or community + parish, phone, email, photo **only if the customer's own photo is published with their name**, compared by a reviewer, not software |
| 2. Relevance | Category must be on the relevant list (12.4) |
| 3. Recency | Default look-back 10 years for convictions and civil fraud findings; 5 years for news of charges without outcome |
| 4. Outcome | Charge without outcome = "pending" (lower weight, reviewer follow-up); acquittal or dismissal = recorded as context, **zero** score weight; conviction or civil finding = full weight |
| 5. Legal filter | Exclude spent convictions under Jamaica's Criminal Records (Rehabilitation of Offenders) Act and any equivalent in TT and BB **[confirm]**; exclude juvenile matters; exclude records where the customer was the victim or witness |
| 6. Reviewer confirmation | A person confirms the match before it affects the score or appears in the customer's view |

Every finding is stored as an assertion (section 2) with source URL, snapshot, match identifiers used, reviewer ID and confidence.

## 12.4 What counts as relevant

| Relevant (scored) | Not relevant (never stored) |
|---|---|
| Fraud, larceny by trick, obtaining by false pretences, forgery, identity theft, cybercrime, scams, money laundering, terrorist financing, sanctions, corruption and bribery, drug trafficking, human trafficking, tax evasion, chargeback or refund abuse, money-mule activity, unlicensed financial schemes, judgment debts from fraud | Political activity, protests, religion, sexuality, health, union activity, family court, minor traffic offences, unrelated civil disputes, opinions and posts, appearance, associates who are not party to the matter |

"Deviant" in the system means **relevant to financial crime and fraud risk**, nothing wider. A wider definition is where you'd get discrimination and defamation complaints.

## 12.5 Scoring changes

| Finding | Score | Points |
|---|---|---|
| Confirmed conviction or civil finding for fraud or financial crime, < 10 years | FR | +40, mandatory review |
| Confirmed pending charge for fraud or financial crime | FR | +20, review |
| Confirmed regulator ban or unlicensed-scheme warning naming the person | CR | +40 |
| Confirmed consortium fraud marker | FR | +50 |
| Unconfirmed lead | none | 0 (reviewer task only) |
| Voluntary account linking with old accounts | IC | +3 |

A confirmed finding sends the case to a person; it doesn't reject on its own. Someone convicted of a minor fraud 8 years ago may still get a tier 1 wallet with lower limits and monitoring.

## 12.6 Customer transparency portal ("My WiPay Profile")

Same place customers already see their KYC information.

**What they see**
- Every item WiPay holds: name, DOB, address, ID, phone, email, devices, linked bank accounts. Each shows where it came from, when, and what it is used for.
- Every **confirmed** public finding: plain-English summary, source and link, date, and how it affects their account.
- Their account standing in plain words ("Standard", "Limited: more information needed", "Under review") and what they can do about it.
- Sources checked with no result ("We checked sanctions lists, published court judgments and news: nothing found").

**What they can do**
- **Dispute** any item or finding, with uploads (court order, acquittal, proof of mistaken identity). Reviewer answers within 15 business days; the finding is marked "disputed" meanwhile.
- **Correct** their details.
- **Download** a copy (also satisfies access requests under JM and BB law).
- **Close their account.** The portal must explain that WiPay must still keep identity and transaction records for the legal retention period after closing.
- **Withdraw optional consents** (credit bureau, linked accounts).

**What the portal must not show** (required by law, not by choice)
- Anything linked to a suspicious transaction report or an active sanctions or law-enforcement matter. Showing it is tipping off, a criminal offence in all three countries. The portal shows a generic message: "Some checks cannot be shown for legal reasons. You can ask our Data Protection Officer to review your file."
- Unconfirmed leads.
- Scoring rule details that would teach fraudsters to beat the system; customers get the reason, not the weights.
- Other people's data, for example a shared device linked to another customer. Show "This device is linked to another WiPay account" without details.

**Why the portal matters legally:** transparency and a dispute route are what make broad vetting defensible under the Jamaica and Barbados Data Protection Acts. They also catch wrong-person matches early.

## 12.7 The "like Facebook" point: consent versus legal basis

Showing customers their profile is good practice. "Accept it or leave" is not valid **consent** under Jamaica's and Barbados' laws, because consent must be freely given. So:
- Rely on **legal obligation** (AML screening) and **legitimate interest** (fraud prevention) for the core vetting, backed by a written legitimate interest assessment and the DPIA.
- Use **consent** only for optional extras: credit bureau, linked social accounts.
- Tell existing customers before the first back-book run (in-app and email), with the portal live on the same day.

## 12.8 Delivery changes

| Sprint | Addition |
|---|---|
| 2 | Gazette and regulator-notice indexing; news archive and search API adapters |
| 3 | Lead-to-finding matcher (12.3) and relevance classifier with reviewer confirmation |
| 4 | Reviewer "Leads" tab: lead, source snapshot, identifiers matched, confirm or discard |
| 5 | Customer portal v1 (view, dispute, download) |
| 6 | Dispute workflow SLA, fairness test on findings by segment, customer notice campaign |

New acceptance tests:
- **AT-12.1:** A news article about a different "Andre Campbell" with a different age is never attached to the customer.
- **AT-12.2:** A news report of an acquittal adds zero to any score.
- **AT-12.3:** A customer with a SAR flag sees only the generic legal message, and the audit log shows the suppression.
- **AT-12.4:** A disputed finding is marked "disputed" in the portal and the reviewer queue within 1 minute.
- **AT-12.5:** No finding in a non-relevant category is stored.
