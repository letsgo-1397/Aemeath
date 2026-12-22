import musicSettings from "../data/music-settings.json";
import type { MusicPlayerConfig } from "../types/musicConfig";

const normalizePlayMode = (
	mode: unknown,
): "list" | "one" | "random" => {
	if (mode === "one" || mode === "random") return mode;
	return "list";
};

const normalizeCover = (cover: unknown): string | undefined => {
	if (typeof cover !== "string") return undefined;
	const trimmed = cover.trim();
	if (!trimmed) return undefined;
	if (/^https?:\/\//.test(trimmed)) return trimmed;
	const withoutPublic = trimmed.replace(/^public\//, "");
	return withoutPublic.startsWith("/") ? withoutPublic : `/${withoutPublic}`;
};

// 音乐播放器配置（支持通过 Pages CMS 编辑 src/data/music-settings.json）
export const musicPlayerConfig: MusicPlayerConfig = {
	showInNavbar: musicSettings.showInNavbar ?? true,
	mode: "local",
	volume:
		typeof musicSettings.volume === "number" &&
		Number.isFinite(musicSettings.volume)
			? Math.min(1, Math.max(0, musicSettings.volume))
			: 0.7,
	playMode: normalizePlayMode(musicSettings.playMode),
	showLyrics: musicSettings.showLyrics ?? false,
	meting: {
		api: "https://api.i-meto.com/meting/api?server=:server&type=:type&id=:id&r=:r",
		server: "netease",
		type: "playlist",
		id: "",
		auth: "",
		fallbackApis: [
			"https://api.injahow.cn/meting/?server=:server&type=:type&id=:id",
			"https://api.moeyao.cn/meting/?server=:server&type=:type&id=:id",
		],
	},
	local: {
		playlist: (musicSettings.playlist || [])
			.filter((track) => track && track.name && track.url)
			.map((track) => ({
				name: track.name.trim(),
				artist: (track.artist || "纯音乐").trim(),
				url: track.url.trim(),
				cover: normalizeCover(track.cover),
			})),
	},
};
