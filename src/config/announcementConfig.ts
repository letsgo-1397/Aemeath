import type { AnnouncementConfig } from "../types/announcementConfig";

export const announcementConfig: AnnouncementConfig = {
	title: "欢迎来到 MathRank",
	content: "这里是记录数学思考、开发实践与日常灵感的个人空间，欢迎常来看看！",
	closable: true,
	links: [
		{ enable: true, text: "关于本站", url: "/about/", external: false },
		{ enable: true, text: "MathRank v2", url: "https://mathrank.top/v2/", external: true },
	],
};
