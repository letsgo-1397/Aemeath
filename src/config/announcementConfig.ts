import siteSettings from "../data/site-settings.json";
import type { AnnouncementConfig } from "../types/announcementConfig";

export const announcementConfig: AnnouncementConfig = {
	title: siteSettings.announcementTitle,
	content: siteSettings.announcementContent,
	closable: true,
	links: [
		{ enable: true, text: "关于本站", url: "/about/", external: false },
		{ enable: true, text: "MathRank v2", url: "https://mathrank.top/v2/", external: true },
	],
};
