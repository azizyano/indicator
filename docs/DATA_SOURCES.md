# Data sources and permissions

See [machine-readable registry](../lib/data/registry.json) for the full field set and enforcement status. Integrated feeds require no API key. No provider promises unlimited requests. The worker uses an hourly minimum interval per feed and a bounded retry on transient network errors. Use only original federal numeric facts and links or agency-authored release titles. Exclude third-party text, images, logos, and commercial data feeds. No implied endorsement. See the [Board policy](https://www.federalreserve.gov/disclaimer.htm), [federal copyright exceptions](https://www.usa.gov/government-copyright) and [NIST guidance](https://www.nist.gov/nist-research-library/library-faqs). Recheck local law and terms before commercial distribution.

The default dashboard presents published observations. The six-factor simulation is available separately. All four dashboard sources were accessible without keys on December 17, 2026. The listed cache intervals are SwanClock settings. No unlimited use or service guarantee is assumed. The source status page distinguishes observations from retrieval times and the separate ingestion worker.

- [OFR data](https://www.financialresearch.gov/financial-stress-index/data/fsi.csv) provides the raw index and both contribution breakdowns. The dashboard displays the past year and the current percentile over 252 preceding observations. Check every six hours and flag gaps beyond six calendar days. The underlying third-party market inputs are excluded.
- [ECB statistics](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml) provides a 90-day history of quoted units per euro. Preserve official quotations and attribution under the [ESCB reuse policy](https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html). Check hourly and mark data older than four calendar days as delayed.
- [Federal Reserve Board releases](https://www.federalreserve.gov/feeds/press_all.xml) supply up to five dated titles and links on the Board's own domain. Check hourly and flag gaps over seven calendar days.
- Treasury uses NEW_DATE for the observation date and BC_10YEAR for the yield in percent. Check hourly. A gap over four calendar days, a missing latest value, a partial feed or an overdue cache triggers a warning. Missing observations stay absent.

|Source and official documentation|Authentication|Cadence|History|Scope|Status|
|---|---|---|---|---|---|
|[Office of Financial Research](https://www.financialresearch.gov/financial-stress-index/)|None|Two business days behind|2000 onward|OFR FSI, categories and regions|dashboard|
|[European Central Bank](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html)|None|ECB working days|90 days|EUR/USD, EUR/GBP and EUR/JPY reference rates|dashboard|
|[US Treasury](https://home.treasury.gov/treasury-daily-interest-rate-xml-feed)|None|Business days|1990 onward|2Y, 5Y, 10Y and 30Y official par rates|integrated|
|[Federal Reserve Board](https://www.federalreserve.gov/feeds/feeds.htm)|None|On release|Recent items|Official press release titles and links|integrated|
|[NIST](https://www.nist.gov/coo/nist-rss-feeds)|None|On release|Recent items|Agency news metadata, AI, cyber and quantum|integrated|
|[GDELT](https://www.gdeltproject.org/data.html)|None for public index|15 min products|Dataset dependent|International coverage, underlying publisher rights|disabled|
|[arXiv](https://info.arxiv.org/help/api/tou.html)|None for public API|Daily|1991+ by collection|Preprints, paper licenses vary|disabled|
|[Crossref](https://www.crossref.org/documentation/retrieve-metadata/rest-api/)|Public / contact email|Rolling|Deposited works|DOIs, abstracts may be restricted|disabled|
|[OpenAlex](https://developers.openalex.org/)|Key recommended|Rolling|Indexed works|Research graph|disabled|
|[CISA](https://www.cisa.gov/known-exploited-vulnerabilities-catalog)|None|On release|Catalog|Official incident metadata only|disabled|
|[GitHub](https://docs.github.com/en/rest/releases/releases)|Token optional|On release|Per repository|Release metadata, author rights|disabled|
|[OpenAI news](https://openai.com/news/)|Publisher dependent|On release|Archive|Company announcements|disabled|
|[IBM Quantum](https://www.ibm.com/quantum/blog)|Publisher dependent|On release|Archive|Company research claims|disabled|
|[IMF](https://www.imf.org/en/News/RSS)|Public feeds|On release|Feed window|International macro news|disabled|
|[FRED / ALFRED](https://fred.stlouisfed.org/docs/api/terms_of_use.html)|API key|By series|Series specific|Broad dollar, yields, financial stress, credit, VIX, Nasdaq, S&P 500 and crude oil. Check each owner|disabled|
|[LBMA](https://www.lbma.org.uk/prices-and-data)|License dependent|Daily benchmarks|Contract dependent|Gold and silver|disabled|
|[Nasdaq Data Link](https://docs.data.nasdaq.com/)|Dataset key|By dataset|Dataset dependent|Cyber and quantum stocks, technology indices|disabled|
|[CoinGecko](https://www.coingecko.com/en/api/pricing)|Demo or commercial key|Plan dependent|Plan dependent|BTC and ETH. Standard API cannot be syndicated|disabled|
|[Reddit](https://redditinc.com/policies/data-api-terms)|OAuth and approval|Rolling|API window|Unverified posts|private only|
|[X](https://docs.x.com/x-api)|Bearer and approved access|Rolling|Endpoint dependent|Unverified posts|private only|
|[Mastodon](https://docs.joinmastodon.org/methods/timelines/)|Instance access token|Rolling|Instance dependent|Authorized public timeline|private only|

For disabled or private sources no commercial, redistribution or model processing rights are assumed. Free quotas and attribution must be rechecked before activation. Access to FRED series does not convey upstream rights. CoinGecko requires explicit redistribution arrangements. An authorized social adapter may be tested privately without forwarding material to the public worker or AI. All archive timestamps reflect a later retrieval unless explicitly proven otherwise.
