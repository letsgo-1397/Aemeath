import siteSettings from "../data/site-settings.json";
import type { ProfileConfig } from "../types/profileConfig";

export const profileConfig: ProfileConfig = {
	avatar: siteSettings.profileAvatar || "/assets/peppa-avatar.png",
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
