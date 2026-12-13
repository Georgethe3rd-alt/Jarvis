# 7. Compliance Map: Trinidad and Tobago, Jamaica, Barbados

> This is an engineering map of obligations to design controls, not legal advice. Statute names are given so counsel can confirm the current section numbers, amendments, proclamation status and regulator guidance before build. Items marked **[confirm]** are those I'm least sure are current.

## 7.1 Laws and regulators at a glance

| | Trinidad and Tobago | Jamaica | Barbados |
|---|---|---|---|
| **Data protection law** | Data Protection Act, 2011 (Chap. 22:04). **Only partly proclaimed**; the private-sector general privacy principles may not yet be enforceable **[confirm]**. Design to the full Act anyway: it is the stated direction and partners expect it | Data Protection Act, 2020. Fully in force since 1 December 2023. Information Commissioner (Office of the Information Commissioner) | Data Protection Act, 2019. In force since 2021. Data Protection Commissioner |
| **Key data protection duties** | Privacy principles: accountability, identified purposes, consent, limited collection, limited use/disclosure/retention, accuracy, safeguards, openness, individual access, challenging compliance. Sensitive personal information has extra protection. Cross-border transfer only to jurisdictions with comparable safeguards | Registration of controllers with the Information Commissioner; Data Protection Officer for controllers processing sensitive data or at scale; eight data protection standards; DPIA expected for high-risk processing; breach notification to the Commissioner within 72 hours; access request response within 30 days; rights regarding automated decision-making; sensitive personal data (includes biometric and genetic data) needs a specific condition; transfers outside JM need adequate protection | GDPR-style: lawful bases, data protection principles, data subject rights including objection to automated decisions, DPO for certain controllers, breach notification, transfer restrictions, sensitive data (includes biometric) needs specific conditions |
| **AML/CFT statutes** | Proceeds of Crime Act (Chap. 11:27); Financial Obligations Regulations, 2010 (as amended); Anti-Terrorism Act (Chap. 12:07); Financial Intelligence Unit of TT Act (Chap. 72:01); Economic Sanctions Orders | Proceeds of Crime Act, 2007; POCA (Money Laundering Prevention) Regulations, 2007; Terrorism Prevention Act, 2005 and Regulations; UN Security Council Resolutions Implementation Act, 2013 | Money Laundering and Financing of Terrorism (Prevention and Control) Act, 2011 (as amended) **[confirm current version]**; Anti-Terrorism Act; related regulations and guidelines |
| **Financial intelligence unit** | FIUTT | Financial Investigations Division (FID), Designated Authority | Financial Intelligence Unit / Anti-Money Laundering Authority |
| **Prudential / payments regulator** | Central Bank of Trinidad and Tobago: e-money issuer and payment service provider framework (E-Money Issuer Order, 2020 and CBTT guidance) **[confirm WiPay's exact authorisation]**; CBTT AML/CFT Guideline | Bank of Jamaica: Payment Clearing and Settlement Act, 2010; Guidelines for Electronic Retail Payment Services, including tiered KYC for e-money **[confirm current edition]**; BOJ AML/CFT guidance notes | Central Bank of Barbados: payment service provider and e-money framework, regulatory sandbox **[confirm]**; AML/CFT guideline for licensees |
| **CDD record retention (minimum)** | 6 years | 7 years | 5 years |
| **Suspicious transaction reporting** | STR/SAR to FIUTT, promptly (statutory deadline) | STR to FID within statutory period; threshold reporting for cash where applicable | STR to FIU |
| **Local sanctions lists** | High Court orders listing entities under the Anti-Terrorism Act (consolidated list published by FIUTT); UN lists | Designated entities under Terrorism Prevention Act; UN lists | Listed entities under Anti-Terrorism Act; UN lists |

Regional overlay: CFATF membership, FATF Recommendations 10 (CDD), 12 (PEPs), 15 (new technologies), 16 (wire transfers) and 24/25 (beneficial ownership). Correspondent banks will also expect OFAC, UK and EU screening even where not legally required locally.

## 7.2 Central Bank expectations translated into controls

| Expectation | Control in this design |
|---|---|
| Risk-based approach, documented risk assessment | CR score with documented factors; annual enterprise risk assessment references score distributions |
| Simplified CDD only for genuinely low-risk, limited products | Tier 1 limits enforced in ledger; automatic step-up at 80% of limit |
| Non-face-to-face onboarding mitigations | Liveness plus face match; document authenticity; first-transaction controls |
| Identify and verify beneficial owners | Merchant UBO flow, each UBO verified as a Person; declaration fallback where registers are not public |
| PEPs: senior management approval, source of wealth/funds, enhanced monitoring | CR band High; four-eyes approval; source-of-funds evidence; annual refresh |
| Ongoing monitoring and periodic refresh | Daily screening deltas; event triggers; refresh cycle by risk band |
| Record keeping, reconstructable decisions | Assertion model, evidence hashes, versioned rules, audit hash chain |
| Outsourcing and third-party risk | Vendor due diligence, data processing agreements, exit plans (section 8) |
| Technology and cyber risk | Encryption, RBAC, pen tests, incident response |
| Model risk | Scorecard versioning, validation, bias report, MLRO sign-off |
| Fair treatment of customers | Thin-file protection, explained adverse outcomes, appeal route |

## 7.3 Lawful basis by processing activity

| Activity | Lawful basis (design position) | Notes |
|---|---|---|
| Identity verification, sanctions/PEP screening, record-keeping | Legal obligation (AML/CFT statutes) | Consent recorded too, as TT DPA is consent-centred, but processing does not depend on it; withdrawing consent means we cannot open or keep the account |
| Biometric liveness and face match | Explicit consent plus legal obligation for non-face-to-face CDD | Sensitive data in JM and BB; offer an alternative (in-person or video verification with an agent) for applicants who decline biometrics |
| Device, IP and fraud signals | Legitimate interest / fraud prevention; disclosed in notice | Legitimate interest assessment documented |
| Email/phone intelligence, breach count | Legitimate interest (fraud prevention) | Hashed lookups only |
| Merchant web presence review | Legitimate interest; data mostly about businesses | Limit to pages provided or plainly public business listings |
| Internal links across applicants | Legal obligation and legitimate interest | Masked in UI |
| Automated decisions | Only approvals and hard-rule rejects are automated; all other adverse decisions involve a human | Supports rights on automated decision-making in JM and BB |

## 7.4 Consent and notice wording (draft for counsel)

Shown before data collection, in plain English, with a "Read the full privacy notice" link. Versioned per country.

> **Before we open your WiPay account**
>
> To protect you and meet the law in [Trinidad and Tobago / Jamaica / Barbados], we need to confirm who you are.
>
> **What we will collect:** your name, date of birth, nationality, address, phone number and email; a photo of your ID; a selfie video to check you are a real person and that you match your ID; and information about the device and connection you are using now. For businesses, we will also collect company registration details, directors, owners, and the website or social pages you give us.
>
> **What we will do with it:** check your ID with our identity verification provider; check your name against sanctions and politically exposed persons lists; check that your phone and email are real; check your business with the Companies Registry; and look for signs of fraud, including whether your device or details have been used in other applications. We use this only to open and protect your account, prevent fraud and meet anti-money-laundering law. We do not sell it, and we do not use it for marketing without asking you separately.
>
> **What we will not do:** we will not look at your personal social media, use facial recognition to find you online, or use information about your race, religion, health, sexuality or political views.
>
> **Who sees it:** trained WiPay staff, and providers who work for us under contract: [list categories and countries where data is processed].
>
> **How long we keep it:** the law requires us to keep identity records for up to [7] years after your account closes. Your selfie video is deleted [90] days after we decide on your application.
>
> **Your choices:** you can ask to see, correct or delete your information, or ask a person to review any decision. If you prefer not to use a selfie, you can verify by [video call / at an agent location]. Contact our Data Protection Officer at [address].
>
> ☐ I agree to WiPay checking my identity as described above. **[Required]**
> ☐ I agree to the selfie and face check. If I do not agree, I will verify another way. **[Required for the selfie route]**

## 7.5 Purpose limitation and data minimisation table

| Data item | Tier 1 | Tier 2 | Merchant | Purpose | Not used for |
|---|---|---|---|---|---|
| Name, DOB, nationality, address | ✔ | ✔ | ✔ (controllers) | CDD | Marketing segmentation |
| ID document image | ✔ | ✔ | ✔ | CDD, authenticity | Any other purpose |
| Selfie / liveness | Decision 3 | ✔ | ✔ (signatory) | Non-face-to-face CDD | Identification against public images |
| Occupation, source of funds | — | ✔ | ✔ | Risk assessment | Credit decisions |
| Tax ID (TRN, BIR, TIN) | JM if required | ✔ | ✔ | CDD, tax reporting where required | — |
| Device and IP | ✔ | ✔ | ✔ | Fraud prevention | Advertising |
| Breach count | ✔ | ✔ | ✔ | Login security | Onboarding reject |
| Web/social presence | — | — | ✔ | Business existence and consistency | Personal profiling |
| Gender on document | Vendor evidence only | same | same | Document authenticity | Scoring |

## 7.6 Cross-border transfers
Most vendors will process in the US or EU. Each requires a data processing agreement, transfer assessment under JM and BB law, and disclosure in the notice. Prefer vendors offering regional or US processing with contractual safeguards, and deletion APIs. Decision 5 covers hosting location.

## 7.7 Governance artefacts required before go-live
1. DPIA per country (mandatory in practice for JM and BB given biometrics and automated decisions).
2. Registration with Jamaica's Information Commissioner, DPO named; Barbados registration/notification as required **[confirm]**.
3. Legitimate interest assessments for fraud signals and merchant web review.
4. AML/CFT CDD procedures updated with this flow, approved by board or delegated committee; regulator notification if your licence conditions require it for material changes to onboarding.
5. Model governance document for the scorecard.
6. Vendor due diligence files.
7. Breach response runbook with the 72-hour JM clock.
8. Reviewer training records.
