# Data sources and permissions

See [machine-readable registry](../lib/data/registry.json) for the full field set and enforcement status. Integrated feeds require no API key. No provider promises unlimited requests. The worker uses an hourly minimum interval per feed and a bounded retry on transient network errors. Use only original federal numeric facts and links or agency-authored release titles. Exclude third-party text, images, logos, and commercial data feeds. No implied endorsement. See the [Board policy](https://www.federalreserve.gov/disclaimer.htm), [federal copyright exceptions](https://www.usa.gov/government-copyright) and [NIST guidance](https://www.nist.gov/nist-research-library/library-faqs). Recheck local law and terms before commercial distribution.

The public demo keeps the synthetic index, published Treasury yields and historical study separate. The dashboard reads the Treasury daily par yield curve directly with an hourly cache. It uses NEW_DATE for the observation date and BC_10YEAR for the yield in percent. The check time is when the server retrieved the feed. Missing dates stay absent. A gap over four calendar days, a missing latest value, a partial feed or an overdue cache triggers a warning. With no usable observations the chart shows an unavailable message.

|Source and official documentation|Authentication|Cadence|History|Scope|Status|
|---|---|---|---|---|---|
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
