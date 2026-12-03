/** Common third-party trackers (analytics, ads, session recording, social pixels). Matched by domain suffix. */
export const TRACKERS: Record<string, string> = {
  "google-analytics.com": "Google Analytics",
  "googletagmanager.com": "Google Tag Manager",
  "doubleclick.net": "Google Ads (DoubleClick)",
  "googlesyndication.com": "Google AdSense",
  "googleadservices.com": "Google Ads",
  "facebook.net": "Meta Pixel",
  "connect.facebook.net": "Meta Pixel",
  "hotjar.com": "Hotjar (session recording)",
  "clarity.ms": "Microsoft Clarity (session recording)",
  "fullstory.com": "FullStory (session recording)",
  "mouseflow.com": "Mouseflow (session recording)",
  "segment.com": "Segment",
  "segment.io": "Segment",
  "mixpanel.com": "Mixpanel",
  "amplitude.com": "Amplitude",
  "heap.io": "Heap",
  "hubspot.com": "HubSpot",
  "hs-scripts.com": "HubSpot",
  "hs-analytics.net": "HubSpot",
  "intercom.io": "Intercom",
  "tiktok.com": "TikTok Pixel",
  "analytics.tiktok.com": "TikTok Pixel",
  "snap.licdn.com": "LinkedIn Insight",
  "ads-twitter.com": "X (Twitter) Ads",
  "static.ads-twitter.com": "X (Twitter) Ads",
  "bat.bing.com": "Microsoft Ads",
  "criteo.com": "Criteo",
  "criteo.net": "Criteo",
  "taboola.com": "Taboola",
  "outbrain.com": "Outbrain",
  "adnxs.com": "Xandr",
  "scorecardresearch.com": "Comscore",
  "quantserve.com": "Quantcast",
  "newrelic.com": "New Relic",
  "nr-data.net": "New Relic",
  "sentry.io": "Sentry (error reports)",
  "yandex.ru": "Yandex Metrica",
  "mc.yandex.ru": "Yandex Metrica",
};

export function trackerName(host: string): string | null {
  const h = host.toLowerCase();
  for (const [domain, name] of Object.entries(TRACKERS)) {
    if (h === domain || h.endsWith(`.${domain}`)) return name;
  }
  return null;
}

/** Unique tracker names among a list of hosts. */
export function findTrackers(hosts: string[]): string[] {
  return [...new Set(hosts.map(trackerName).filter((n): n is string => n !== null))].sort();
}
