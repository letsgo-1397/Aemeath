import siteSettings from "../data/site-settings.json";
import type { ProfileConfig } from "../types/profileConfig";

const normalizeAssetPath = (value?: string): string => {
	if (!value) return "/assets/peppa-avatar.png";
	const normalized = value.replace(/^\/?public\//, "/");
	return normalized.startsWith("/") || /^https?:\/\//i.test(normalized)
		? normalized
		: `/${normalized}`;
};

export const profileConfig: ProfileConfig = {
	avatar: normalizeAssetPath(siteSettings.profileAvatar),
	name: siteSettings.profileName,
	bio: siteSettings.profileBio,
	links: [
		{
			name: "GitHub",
			icon: "fa7-brands:github",
			url: "https://github.com/letsgo-1397",
			showName: false,
		},
	],
};
