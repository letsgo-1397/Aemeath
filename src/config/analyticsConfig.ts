import type { AnalyticsConfig } from "../types/analyticsConfig";

export const analyticsConfig: AnalyticsConfig = {
	// Add your own analytics IDs and URLs here when you deploy the site.
	googleAnalyticsId: "",
	microsoftClarityId: "",
	umamiAnalytics: {
		websiteId: "e3daea44-9204-4a63-9996-4cb3c5243c8a",
		scriptUrl: "https://cloud.umami.is/script.js",
		hostUrl: "",
		shareId: "fle392gP3Cd2U70I",
		shareApiBase: "https://cloud.umami.is/analytics/us",
		historicalStats: {
			visitors: 0,
			pageviews: 0,
		},
		showPageViews: true,
		showSiteStats: true,
		replaysScriptUrl: "",
		trackOutboundLinks: true,
		collectWebVitals: false,
		replays: {
			enabled: false,
			sampleRate: 0,
			maskLevel: "strict",
			maxDuration: 0,
			blockSelector: "",
		},
	},
	la51Analytics: {
		Id: "",
		sdkUrl: "",
		ck: "",
		autoTrack: false,
		hashMode: false,
		screenRecord: false,
	},
};