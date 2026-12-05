# 05 - Business model options for a tourist-meets-local platform

Research date: 2026-12-05. Method: web search plus page fetches. Anything I could not open myself is in the "Unverified" section, not in the body. Statements marked **[Interpretation]** are my reasoning, not sourced facts.

## 1. Recommendation

**Choose B (open marketplace), curated by niche, with A-style verification, and add an E-style "pay what you want" option and a C-style paid-chat add-on later.** Do not build A. Do not make D the core.

- **Why not A:** The Uber ruling and the new EU directive both target exactly the traits A needs (platform sets the price, imposes terms, controls how work is done). Uber BV v Aslam rested on five findings, including that "it is Uber that sets the fare" and that contract terms "are imposed by Uber" [3]. The EU directive presumes employment where there are "facts indicating direction and control", and the platform must prove otherwise [2]. The member-state deadline was 2 December 2026, three days ago [2]. A also needs you to recruit and schedule staff, which a 12-hour MVP cannot show.
- **Why B:** Guides set their own prices and niches, so the platform is more clearly a marketplace and not an employer **[Interpretation]**. Airbnb's own help page shows the price benchmark: it charges a 20% fee on Experiences and 15% on Services [4].
- **Why curated niches (clubs, sports, games, local dining):** Airbnb's CEO says the 2025 relaunch worked better after focusing on one city (Paris) than launching everywhere, and he called the earlier wide launch a mistake [15]. **[Interpretation]** Your team can do the same with one city and a handful of niches.
- **Why verification on top:** Reviews alone are weak (see section 8), and the paid-companion and free-meetup models have the worst misuse risk. ID check plus payment hold is the cheapest strong trust signal.

**Money flow (one paragraph).** The tourist pays the full price by card at booking through Stripe. The platform holds the money until the experience is confirmed as done, or for a fixed window after it. It then pays the local their price minus a commission (suggested 15-20%, anchored on Airbnb's 15%/20% [4]). Stripe takes card fees from the platform's side (1.5% + EUR 0.25 for standard EEA cards [1]), and Stripe Connect adds EUR 2 per monthly active payee plus 0.25% + EUR 0.10 per payout [27]. If the guide fails to show up, the tourist is refunded, as in Airbnb's policy, where a host cancellation means "automatically receive a full refund" [5]. Optional later revenue: paid pre-trip chat, featured placement, a tips jar on free walks.

## 2. Model A - "Uber-style" managed guides

- **How it works:** The platform employs or contracts guides, sets fixed prices, assigns guides to bookings.
- **Examples and numbers:** Uber is the template. Uber deducted 20% from fares in the case and set the fares itself [3]. I found no guide marketplace running this model at scale **[Interpretation]**.
- **What happened:** The UK Supreme Court (19 Feb 2021) held the drivers were "workers", not independent contractors, and said time logged in and available counts as working time [3]. The EU directive (2024/2831) adds a rebuttable presumption of employment (Art. 5), to be applied in administrative and judicial proceedings; it does not automatically apply to tax, criminal or social security proceedings [2]. By 1 Dec 2026 only Italy, Slovakia and Estonia of 27 states had adopted the required laws [24]. **[Interpretation]** Expect many states, possibly Spain, to legislate during 2027; I did not find Spain's status.
- **Risks:** Highest legal risk, highest cost, needs guides before demand exists, and does not fit a hackathon.
- **Verdict:** Reject. Borrow only the quality tools (ID check, rating thresholds), without setting prices or assigning work.

## 3. Model B - open marketplace (recommended)

- **How it works:** Locals list their own experiences and prices. Platform takes a commission and handles payment, reviews and disputes.
- **Examples and numbers:**
  - Airbnb: 20% service fee on Experiences, 15% on Services (minimum USD 6) [4]. Guests must report issues within 72 hours; hosts who cancel mean a full guest refund [5].
  - Viator (Tripadvisor): the Experiences *segment* had 2025 revenue of USD 924.4M; the filing says this segment includes both Viator and Tripadvisor points of sale, so it is not Viator alone [13]. The USD 4.7B gross booking value (USD 4.2B in 2024) was read on a filing mirror but **not found on re-check in the SEC copy** (2026-12-05), so treat it and the derived ~20% (revenue / GBV, our own arithmetic, not a company take rate) as unverified **[Interpretation]**. Supply: more than 425,000 bookable experiences from 70,000 operators [14].
  - GetYourGuide: USD 194M raised in 2023 (USD 85M equity plus USD 109M credit line) at a USD 2B valuation, with about 75,000 experiences from 16,000 providers listed [11]. Its commission rate is not in what I could open (see Unverified).
  - Withlocals: help centre says "Each booking has its own commission rate" [9]. The guest service fee includes 21% Dutch VAT [10].
  - Airbnb relaunch (May 2025): 60,000 host applications processed by Aug 2025, Services rated 4.93/5 vs 4.8 for stays, and the CFO said the USD 200M Airbnb is *allocating* to experiences and services in 2025 will go to field operations and supply rather than programmatic marketing (a plan, not money already spent) [16]. The 60,000 applications cover Experiences and Services together [16].
- **What happened:** Airbnb's earlier Experiences had "several false starts" [15]. Vayable (early peer-to-peer tours) shut in Nov 2019 after nearly a decade [17]. Airbnb's supply grew nearly 80% year over year in Q2 2026 [15].
- **Risks:** Chicken-and-egg (section 7), guide licensing (section 9), quality variance.
- **Verdict:** Best fit. Revenue scales with bookings, legal risk is moderate, and a demo is feasible: listing, booking, payment hold, review.

## 4. Model C - pay-by-the-hour "local friend"

- **How it works:** Tourist books a local's time (a conversation, a walk, a nightlife companion) by the hour.
- **Examples and numbers:** Rent a Local Friend matches travellers with local friends; its home page lists no fees or prices [29]. Rates for RentAFriend (US) appear only in secondary sources (see Unverified).
- **What happened:** I found no reliable growth or failure data for these services.
- **Risks:** Highest misuse risk (dating or escort use, safety of lone guides); payment processors and app stores can restrict adult-adjacent services **[Interpretation, not checked]**. Hourly pricing also invites off-platform deals.
- **Verdict:** Do not use as the core. A **paid 30-minute video or chat call before the trip** is a safer variant, since it has no physical meeting.

## 5. Model D - free social matching

- **How it works:** Free matching for meetups; revenue from premium features, ads or partners.
- **Examples and numbers:**
  - Tourlina (women travellers): free app, "Premium" mentioned without a price, manual verification of every new user, only verified users can chat [28]. These are company claims.
  - Couchsurfing: introduced a paid membership in 2020; the community reaction was strongly negative; the nonprofit Couchers started in response. Details come from secondary sources only (see Unverified).
- **Risks:** Weak revenue, hard to turn free users into payers, and the Couchsurfing episode shows backlash when a free community is paywalled.
- **Verdict:** Use as a growth feature (free "meet a local" threads) **[Interpretation]**, not as the revenue model.

## 6. Model E - tip-based free tours

- **How it works:** Tourists book a free tour and tip at the end. The guide pays the platform.
- **Examples and numbers:** GuruWalk has two guide plans. Hobby is free with no commission, but limited to 20 free bookings per month, 1 tour, 5 travellers per event. PRO is a prepaid euro balance, charged per attendee, with the rate varying by destination, language and demand and not listed publicly. PRO needs at least 15 reviews and a 4.80 score [7]. Cancellations and no-shows do not use up PRO balance [7].
- **Risks:** Revenue depends on guides, and the platform cannot hold payments, so there is little leverage over trust. No-shows are possible because nothing is paid in advance (independent review, see Unverified). Spain and Serbia licensing still applies to guides.
- **Verdict:** Good as an add-on for walking tours, but not for an MVP that must show a payment flow.

## 7. Chicken-and-egg and liquidity

- Academic framing: Rochet and Tirole's two-sided market work calls this the problem of getting "both sides on board" (snippet only, see Unverified).
- Practice: Airbnb moved to a one-city focus (Paris) and now plans to take that playbook to New York and elsewhere [15]. It also began selling to locals, not just tourists, though the article gives no booking data to verify the claim [15]. Accor's locals-focused service was shut down because hotel managers did not engage [15].
- GuruWalk lowers the entry barrier for guides with a free plan [7].
- **[Interpretation]** For the demo: pick one city and 3-4 niches, seed 10-20 hosts by hand (your own network), and show supply on a map. A tourist should see real listings immediately.

## 8. Trust and safety

- **Payment hold and refunds:** Airbnb's refund policy gives guests 72 hours to report an issue and refunds in full if the host cancels [5].
- **Verification:** Tourlina manually checks new users and blocks chat for unverified ones (company claim, no independent evidence) [28]. GuruWalk gates its PRO plan on 15 reviews and a 4.80 score [7].
- **Reviews, evidence:** An Airbnb randomized experiment found coupons for first reviews produced more reviews that were more negative, i.e. selection bias, and no gain in revenue [25]. **[Interpretation]** Voluntary ratings are skewed, so combine them with ID check and payment hold. I could not open the "Every stay is above average" paper (Unverified).
- **Insurance:** I found no verified insurance figures for these platforms.

## 9. Legal and regulatory

- **Platform work (A only):** see section 2 [2][3][24]. Serbia is not an EU member, so the directive does not bind it directly **[Interpretation, from general knowledge]**.
- **Catalonia:** Ley 13/2002 art. 65 says guiding is "de libre prestación" (free to provide), except inside monuments declared bien cultural de interés nacional and museums in the Catalan museum registry; there, a Generalitat habilitation is needed, and guides from other regions or EU states can work temporarily after a prior declaration [19]. The Generalitat page lists five procedures available "en cualquier momento", including a declaration for temporary work [20]. **[Interpretation]** Walks in public streets look unrestricted; entering Sagrada Familia-type sites with a group is the risk. Check Decreto 43/2020 with a lawyer.
- **Valencian Community:** Ley 15/2018 art. 75 defines the official guide profession as one requiring accreditation, with the requirements set by regulation [21]. Art. 76 lets guides established in other regions work freely [21]. I could not open the penalty articles or the current decree text.
- **Serbia:** The Law on Tourism (Sl. glasnik 17/2019, as shown on Paragraf) says a tourist guide must be a Serbian citizen with a passed licence exam (art. 89), must carry a valid legitimacija (ID card) while working (art. 91), and the Ministry keeps a register (art. 95). EU/EEA exam-holders are also treated as guides (art. 90) [22]. Staff guiding inside their own venue are not "tourist guides" (art. 93) [22]. Fines were not in the text I could read. A 2021 news piece says the licence is "neophodna" (necessary) [23]. **[Interpretation]** An open marketplace in Serbia should either restrict "guided tour" listings to licensed guides or limit hosts to non-guiding experiences (clubs, game nights, dining) and say so in the terms. Ask a Serbian lawyer; this is not legal advice.
- **Companionship and meetups:** I found no primary-source data on how platforms police dating or escort misuse. Terms for RentAFriend could not be opened. Treat as a gap.

## 10. Comparison

| Model | Revenue potential | Legal risk | Trust/safety risk | Liquidity difficulty | Fit for 12-hour MVP |
|---|---|---|---|---|---|
| A managed | Medium (platform keeps 20%+ as Uber did [3]) | Very high [2][3] | Medium | Very high (needs staff) | Poor |
| B open marketplace | High (15-20% [4]; ~20% effective at Viator [13], interpretation) | Medium (guide licensing [19][22]) | Medium | High, but reducible by one city and niches [15] | Good |
| C hourly companion | Low to medium | High (misuse) | Very high | Medium | Fair, risky |
| D free matching | Low | Medium | High | High | Fair |
| E tip-based | Low to medium (per-attendee fees, rate not public [7]) | Medium | Medium | Medium | Fair as add-on |

Ratings are my judgement **[Interpretation]**, backed by the cited facts where shown.

## 11. Inputs for the first-year financial estimate

| Input | Value | Source / status |
|---|---|---|
| Commission rate | 15-20% | Airbnb Experiences 20%, Services 15% [4]; choice of range is an **assumption** |
| Effective take rate at a large operator | about 20% (USD 924M / USD 4.7B), **unverified** | Our arithmetic from [13]; GBV not confirmed in the SEC copy; not a company-stated rate. Use Airbnb's stated 20% Experiences fee [4] as the sourced anchor instead |
| Card fee, standard EEA | 1.5% + EUR 0.25 | [1] |
| Card fee, UK / international | 2.5% + EUR 0.25 / 3.15% + EUR 0.25; +2% if currency conversion | [1] |
| Stripe Connect | EUR 2 per monthly active account; 0.25% + EUR 0.10 per payout | [27] |
| Average booking value | EUR 60 | **Assumption.** A snippet gives USD 66 for Airbnb Experiences (Unverified) |
| Net per EUR 60 booking at 20% | EUR 12.00 - 1.15 (card) - 0.22 (payout on EUR 48) = about EUR 10.63 | Arithmetic on [1][27] and the assumptions above |
| Fixed account fee | EUR 2 x active hosts x 12 months | [27]; host count is an **assumption** |
| Illustrative year 1 (one city) | 600 bookings, 40 active hosts: about EUR 6,380 - EUR 960 = about EUR 5,400 contribution | **Assumption-based illustration**, not a forecast |
| Customer acquisition cost | Not sourced | **Assumption needed.** Only vendor blogs found (Unverified). Airbnb spends on field operations rather than programmatic marketing [16] |
| Guide fee alternative (E) | Prepaid per-attendee; rate not public | [7] |

## 12. Unverified / secondary only

Not opened as primary pages, or only seen in search snippets. Do not use as facts without checking.
- **GetYourGuide commission 20-30%** by country, and "10-30%" for OTAs generally: from a search result summarising GetYourGuide's own pages. The page returned 403, so I could not open it.
- **Withlocals:** 32% platform share on its "Originals" and a 10% guest service fee (search snippet of help pages); older review sites say 20% / 30%. Only "each booking has its own commission rate" [9] is verified.
- **ToursByLocals commission:** blogs say 20-25% or 25%; the official FAQ page I opened did not state it.
- **GuruWalk:** average tip EUR 10-20 per traveller and "tips go entirely to guide" (search snippet of GuruWalk pages); no-show risk and low guide income (independent review, snippet).
- **Couchsurfing:** May 2020 paywall; about USD 2/month or USD 15/year; USD 60 one-time verification fee; Couchers founded in 2020 in response (Wikipedia and blog snippets). Hangouts launched June 2016 (snippet).
- **RentAFriend:** USD 24.95/month or USD 69.95/year, friends charging USD 10-50/hour (a 2019 article snippet; uservoice page returned 410).
- **Airbnb:** average experience price USD 66 (Afar snippet); almost a quarter of new experience guests later book a stay or service (Q1 2026, snippet); "6x" growth in Paris is Chesky's own claim [15].
- **Viator:** the Tripadvisor figures are from a 10-K mirror site [13], not SEC EDGAR itself. Opened pages did not state a commission rate.
- **Academic:** Fradkin, Grewal and Holtz, "Reciprocity and Unveiling in Two-Sided Reputation Systems" (Marketing Science, DOI 10.1287/mksc.2021.1311) and Zervas, Proserpio and Byers (Marketing Letters 2021, "every stay is above average"): listed in search results; PDFs could not be read. Rochet-Tirole "get both sides on board" and Stummer et al. 2018 "Platform Launch Strategies" (I opened only the catalogue entry, no abstract [26]): the single-city claim is a snippet.
- **Serbian guide fines and the Valencian penalties and decree text:** not read.
- **CAC benchmarks** (buyer CAC under USD 30, travel CAC USD 50-800): vendor and blog sources, unclear provenance. Not used.
- **Spain's transposition of the Platform Work Directive:** not found.
- **Sector failures** (Gidsy shut by GetYourGuide 2013, Heygo closed 2023): titles only in search results.

## 13. References

All accessed 2026-12-05. Numbers 6, 8, 12 and 18 are intentionally unused. "Verified" means I opened the page and read the cited passage.

1. https://stripe.com/en-es/pricing - company. Verified: fetched, fee table read.
2. https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32024L2831 - law (Directive (EU) 2024/2831). Verified: fetched, Art. 5 and Art. 29 (deadline 2 Dec 2026) read.
3. https://supremecourt.uk/uploads/uksc_2019_0029_press_summary_573bbeb959.pdf - official (UK Supreme Court press summary, [2021] UKSC 5, 19 Feb 2021). Verified: PDF text extracted locally; 20% deduction and five findings read.
4. https://www.airbnb.com/help/article/1857 - company. Verified: fetched; 20% (Experiences), 15% with USD 6 minimum (Services).
5. https://www.airbnb.com/help/article/2278 - company. Verified: fetched; 72-hour window, full refund on host cancellation.
7. https://support.guruwalk.com/portal/en/kb/articles/plans-on-guruwalk-hobby-and-pro-how-do-they-work - company. Verified: fetched.
9. https://helpcenter.withlocals.com/en/articles/633891 - company. Verified: fetched; commission varies per booking.
10. https://helpcenter.withlocals.com/en/?q=%2Fhc%2Fen-us%2Farticles%2F21090287441436-Fees - company. Verified: fetched; fee includes 21% Dutch VAT.
11. https://techcrunch.com/2023/05/31/getyourguide-books-194m-at-a-2b-valuation-with-travel-experiences-back-in-business - news. Verified: fetched.
13. https://www.boardroomalpha.com/sec/trip-10-k-2026-02-13-0001193125-26-051281 - filing mirror (Tripadvisor 10-K for FY2025, filed 2026-02-13). Verified: fetched on mirror. Re-checked against the SEC copy 2026-12-05: Experiences segment revenue USD 924.4M confirmed (segment includes Viator and Tripadvisor points of sale); GBV figure not found there.
14. Same as [13], first page of the filing: 425,000 bookable experiences from 70,000 operators. Verified: fetched.
15. https://skift.com/2026/09/27/brian-cheskys-contrarian-approach-to-airbnb-experiences-weve-now-started-to-crack-locals/ - news. Verified: fetched.
16. https://skift.com/2025/08/06/airbnb-announces-first-financials-since-services-launch/ - news. Verified: fetched.
17. https://arival.travel/vayable-shutters-operations/ - news. Verified: fetched.
19. https://www.boe.es/eli/es-ct/l/2002/06/21/13/con/20230317 - law (Ley 13/2002 Cataluña, consolidated, informative version). Verified: fetched, art. 65 read (version of 17/03/2023; BOE lists a newer consolidated version of 13/07/2026 that was not read, so check it before relying on this).
20. https://web.gencat.cat/es/seu-electronica/tramitacio/1847-habilitacio-com-a-guia-de-turisme-de-catalunya-- - official (Generalitat de Catalunya). Verified: fetched; list of procedures only, no requirements.
21. https://www.boe.es/eli/es-vc/l/2018/06/07/15/con - law (Ley 15/2018 Comunitat Valenciana). Verified: fetched, art. 75-76 read.
22. https://www.paragraf.rs/propisi/zakon_o_turizmu.html - law (Zakon o turizmu, Sl. glasnik RS 17/2019) via commercial legal database. Verified: fetched, art. 89-96 read; amendments not checked.
23. https://n1info.rs/biznis/udruzenje-turistickih-vodica-zakon-na-razlicite-nacine-regulise-status-vodica/ - news (19 Feb 2021). Verified: fetched.
24. https://www.hrw.org/news/2026/12/01/eu-delays-on-gig-worker-rights-leave-millions-without-protection - news/NGO (1 Dec 2026). Verified: fetched; three states.
25. https://arxiv.org/abs/2112.09783 - working paper (Fradkin and Holtz, "More Reviews May Not Help"). Verified: abstract fetched; peer-review status not checked.
26. https://ideas.repec.org/a/spr/binfse/v60y2018i2d10.1007_s12599-018-0520-x.html - peer-reviewed catalogue entry (Stummer, Kundisch, Decker 2018). Verified: entry fetched, no abstract.
27. https://stripe.com/en-at/connect/pricing - company. Verified: fetched.
28. https://www.tourlina.com/ - company. Verified: fetched; claims not independently checked.
29. https://rentalocalfriend.com/ - company. Verified: fetched; no fees or safety rules listed.
