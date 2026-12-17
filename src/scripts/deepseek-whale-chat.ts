import "katex/dist/katex.min.css";

type WhaleMood = "idle" | "thinking" | "happy" | "refuse";

interface ChatMessage {
	role: "user" | "assistant";
	content: string;
	refused?: boolean;
}

interface QuotaInfo {
	used: number;
	limit: number;
	remaining: number;
	day: string;
	unlimited: boolean;
}

interface StatusResponse {
	ok: boolean;
	loggedIn: boolean;
	limit?: number;
	user?: {
		id: string;
		displayName: string;
		avatar: string;
		isAdmin: boolean;
	};
	quota?: QuotaInfo;
}

const API_BASE = "/ai-chat";
const WALINE_URL = "/waline";
const WALINE_STORAGE_KEY = "WALINE_USER";
const CHAT_HISTORY_KEY = "MATHRANK_WHALE_CHAT_V1";
const REFUSE_TAG = "[MOOD:REFUSE]";

let katexModulePromise: Promise<typeof import("katex")> | null = null;
function loadKatex() {
	if (!katexModulePromise) {
		katexModulePromise = import("katex");
	}
	return katexModulePromise;
}

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function renderInlineMarkdown(
	raw: string,
	katex: typeof import("katex").default | null,
): string {
	const placeholders: string[] = [];
	const pushPlaceholder = (html: string) => {
		const idx = placeholders.length;
		placeholders.push(html);
		return `\u0000PH${idx}\u0000`;
	};

	// Extract inline code first so math/formatting inside code isn't touched
	let work = raw.replace(/`([^`\n]+)`/g, (_m, code: string) =>
		pushPlaceholder(`<code class="whale-inline-code">${escapeHtml(code)}</code>`),
	);

	// Extract display math $$...$$ if present inline
	work = work.replace(/\$\$([\s\S]+?)\$\$/g, (_m, tex: string) => {
		const clean = tex.trim();
		if (katex) {
			try {
				return pushPlaceholder(
					`<div class="whale-math-block">${katex.renderToString(clean, {
						displayMode: true,
						throwOnError: false,
						strict: false,
					})}</div>`,
				);
			} catch {
				// fallback below
			}
		}
		return pushPlaceholder(`<div class="whale-math-block">$$${escapeHtml(clean)}$$</div>`);
	});

	// Extract inline math $...$
	work = work.replace(/(^|[^\\])\$([^\n$]+?)\$/g, (_m, pre: string, tex: string) => {
		const clean = tex.trim();
		if (!clean) return _m;
		if (katex) {
			try {
				return (
					pre +
					pushPlaceholder(
						`<span class="whale-math-inline">${katex.renderToString(clean, {
							displayMode: false,
							throwOnError: false,
							strict: false,
						})}</span>`,
					)
				);
			} catch {
				// fallback below
			}
		}
		return pre + pushPlaceholder(`<span class="whale-math-inline">$${escapeHtml(clean)}$</span>`);
	});

	// Also support \( ... \) and \[ ... \] just in case the model emits them
	work = work.replace(/\\\[([\s\S]+?)\\\]/g, (_m, tex: string) => {
		const clean = tex.trim();
		if (katex) {
			try {
				return pushPlaceholder(
					`<div class="whale-math-block">${katex.renderToString(clean, {
						displayMode: true,
						throwOnError: false,
						strict: false,
					})}</div>`,
				);
			} catch {
				// fallback
			}
		}
		return pushPlaceholder(`<div class="whale-math-block">${escapeHtml(clean)}</div>`);
	});

	work = work.replace(/\\\(([^\n]+?)\\\)/g, (_m, tex: string) => {
		const clean = tex.trim();
		if (katex) {
			try {
				return pushPlaceholder(
					`<span class="whale-math-inline">${katex.renderToString(clean, {
						displayMode: false,
						throwOnError: false,
						strict: false,
					})}</span>`,
				);
			} catch {
				// fallback
			}
		}
		return pushPlaceholder(`<span class="whale-math-inline">${escapeHtml(clean)}</span>`);
	});

	let html = escapeHtml(work);
	html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
	html = html.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
	html = html.replace(/\n/g, "<br />");

	return html.replace(/\u0000PH(\d+)\u0000/g, (_m, idx: string) => placeholders[Number(idx)] ?? "");
}

function renderMessageMarkdown(
	content: string,
	katex: typeof import("katex").default | null,
): string {
	const text = content.replace(/\r\n/g, "\n").trim();
	if (!text) return "";

	// Split out fenced code blocks first
	const parts = text.split(/(```[\s\S]*?```)/g);
	const out: string[] = [];

	for (const part of parts) {
		if (!part) continue;
		if (part.startsWith("```") && part.endsWith("```")) {
			const inner = part.slice(3, -3);
			const firstNewline = inner.indexOf("\n");
			const code = firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
			out.push(`<pre class="whale-code-block"><code>${escapeHtml(code.trimEnd())}</code></pre>`);
			continue;
		}

		// Split by blank lines into paragraphs / lists / headings
		const blocks = part.split(/\n{2,}/);
		for (const rawBlock of blocks) {
			const block = rawBlock.trim();
			if (!block) continue;

			// Pure display math block
			if (
				(block.startsWith("$$") && block.endsWith("$$") && block.length > 4) ||
				(block.startsWith("\\[") && block.endsWith("\\]") && block.length > 4)
			) {
				out.push(renderInlineMarkdown(block, katex));
				continue;
			}

			// Headings
			const hMatch = block.match(/^(#{1,4})\s+(.+)$/);
			if (hMatch && !block.includes("\n")) {
				out.push(`<div class="whale-heading">${renderInlineMarkdown(hMatch[2], katex)}</div>`);
				continue;
			}

			// Bullet or ordered list
			const lines = block.split("\n");
			if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
				const items = lines
					.map((l) => `<li>${renderInlineMarkdown(l.replace(/^\s*[-*•]\s+/, ""), katex)}</li>`)
					.join("");
				out.push(`<ul class="whale-list">${items}</ul>`);
				continue;
			}
			if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
				const items = lines
					.map((l) => `<li>${renderInlineMarkdown(l.replace(/^\s*\d+[.)]\s+/, ""), katex)}</li>`)
					.join("");
				out.push(`<ol class="whale-list whale-list-ol">${items}</ol>`);
				continue;
			}

			out.push(`<p class="whale-p">${renderInlineMarkdown(block, katex)}</p>`);
		}
	}

	return out.join("");
}

function readWalineToken(): string | null {
	for (const store of [window.localStorage, window.sessionStorage]) {
		try {
			const raw = store.getItem(WALINE_STORAGE_KEY);
			if (!raw || raw === "null" || raw === "{}") continue;
			const parsed = JSON.parse(raw);
			if (parsed && typeof parsed.token === "string" && parsed.token.trim()) {
				return parsed.token.trim();
			}
		} catch {
			// ignore malformed storage
		}
	}
	return null;
}

function saveWalineUser(userData: Record<string, unknown>) {
	try {
		window.localStorage.setItem(WALINE_STORAGE_KEY, JSON.stringify(userData));
	} catch {
		// ignore quota errors
	}
}

function isMobileBrowser(): boolean {
	return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

function openWalineLoginPopup(): Promise<Record<string, unknown> | null> {
	const loginBase = `${WALINE_URL}/ui/login`;
	if (isMobileBrowser()) {
		const redirect = encodeURIComponent(window.location.href);
		window.location.href = `${loginBase}?lng=zh-CN&redirect=${redirect}`;
		return new Promise(() => {});
	}

	const width = 960;
	const height = 620;
	const left = Math.max(0, Math.round((window.innerWidth - width) / 2 + window.screenX));
	const top = Math.max(0, Math.round((window.innerHeight - height) / 2 + window.screenY));
	const popup = window.open(
		`${loginBase}?lng=zh-CN`,
		"waline_login_popup",
		`width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`,
	);

	if (!popup) {
		window.location.href = "/guestbook/";
		return Promise.resolve(null);
	}

	try {
		popup.postMessage({ type: "TOKEN", data: null }, "*");
	} catch {
		// ignore cross-window timing
	}

	return new Promise((resolve) => {
		let finished = false;
		const cleanup = () => {
			if (finished) return;
			finished = true;
			window.removeEventListener("message", onMessage);
			window.clearInterval(closedTimer);
		};

		const onMessage = (event: MessageEvent) => {
			const payload = event.data;
			if (!payload || typeof payload !== "object") return;
			if (payload.type === "userInfo" && payload.data && typeof payload.data.token === "string") {
				saveWalineUser(payload.data as Record<string, unknown>);
				try {
					popup.close();
				} catch {
					// ignore
				}
				cleanup();
				resolve(payload.data as Record<string, unknown>);
			}
		};

		const closedTimer = window.setInterval(() => {
			if (popup.closed) {
				cleanup();
				resolve(null);
			}
		}, 500);

		window.addEventListener("message", onMessage);
	});
}

async function consumeRedirectTokenIfAny(): Promise<void> {
	const params = new URLSearchParams(window.location.search);
	const token = params.get("token");
	if (!token) return;
	try {
		const resp = await fetch(`${WALINE_URL}/api/token`, {
			headers: { Authorization: `Bearer ${token}` },
		});
		const json = await resp.json();
		if (!json?.errno && json?.data?.objectId) {
			saveWalineUser({ ...json.data, token });
		}
	} catch {
		// ignore
	} finally {
		const nextUrl = new URL(window.location.href);
		nextUrl.searchParams.delete("token");
		window.history.replaceState(
			null,
			"",
			nextUrl.pathname + (nextUrl.searchParams.toString() ? `?${nextUrl.searchParams.toString()}` : "") + nextUrl.hash,
		);
	}
}

export function initDeepSeekWhaleChat(): void {
	const root = document.getElementById("whale-chat-root");
	if (!root || root.dataset.initialized === "true") return;
	root.dataset.initialized = "true";

	const fab = root.querySelector<HTMLButtonElement>("[data-whale-fab]");
	const panel = root.querySelector<HTMLElement>("[data-whale-panel]");
	const closeBtn = root.querySelector<HTMLButtonElement>("[data-whale-close]");
	const clearBtn = root.querySelector<HTMLButtonElement>("[data-whale-clear]");
	const loginView = root.querySelector<HTMLElement>("[data-whale-login-view]");
	const chatView = root.querySelector<HTMLElement>("[data-whale-chat-view]");
	const loginBtn = root.querySelector<HTMLButtonElement>("[data-whale-login-btn]");
	const quotaEl = root.querySelector<HTMLElement>("[data-whale-quota]");
	const userNameEl = root.querySelector<HTMLElement>("[data-whale-user-name]");
	const messagesEl = root.querySelector<HTMLElement>("[data-whale-messages]");
	const startersEl = root.querySelector<HTMLElement>("[data-whale-starters]");
	const formEl = root.querySelector<HTMLFormElement>("[data-whale-form]");
	const inputEl = root.querySelector<HTMLTextAreaElement>("[data-whale-input]");
	const sendBtn = root.querySelector<HTMLButtonElement>("[data-whale-send]");
	const stopBtn = root.querySelector<HTMLButtonElement>("[data-whale-stop]");
	const statusBanner = root.querySelector<HTMLElement>("[data-whale-error]");
	const moodLabelEl = root.querySelector<HTMLElement>("[data-whale-mood-label]");
	const mascotImgs = root.querySelectorAll<HTMLImageElement>("[data-whale-img]");

	if (!fab || !panel || !messagesEl || !formEl || !inputEl || !sendBtn || !stopBtn) return;

	let isOpen = false;
	let isStreaming = false;
	let moodResetTimer: number | null = null;
	let abortController: AbortController | null = null;
	let katexInstance: typeof import("katex").default | null = null;
	let authState: StatusResponse = { ok: true, loggedIn: false, limit: 20 };

	const moodLabels: Record<WhaleMood, string> = {
		idle: "在线待命 · 只聊数学",
		thinking: "大肥鱼正在演算中…",
		happy: "解出来啦！",
		refuse: "礼貌婉拒 · 仅限数学题哦",
	};

	function applyMascotVisual(mood: WhaleMood) {
		root!.dataset.mood = mood;
		if (moodLabelEl) moodLabelEl.textContent = moodLabels[mood];
		const targetSrc = `/assets/whale/${mood}.gif`;
		mascotImgs.forEach((img) => {
			if (img.getAttribute("src") !== targetSrc) {
				img.setAttribute("src", targetSrc);
			}
			img.hidden = false;
		});
		root!.dataset.customSprite = "true";
	}

	function setMood(mood: WhaleMood, autoResetMs?: number) {
		if (moodResetTimer !== null) {
			window.clearTimeout(moodResetTimer);
			moodResetTimer = null;
		}
		applyMascotVisual(mood);
		if (autoResetMs && autoResetMs > 0) {
			moodResetTimer = window.setTimeout(() => {
				if (!isStreaming) {
					applyMascotVisual("idle");
				}
			}, autoResetMs);
		}
	}

	let spritesPreloaded = false;
	function preloadMoodSprites() {
		if (spritesPreloaded) return;
		spritesPreloaded = true;
		const moods: WhaleMood[] = ["thinking", "happy", "refuse"];
		moods.forEach((mood) => {
			const img = new Image();
			img.src = `/assets/whale/${mood}.gif`;
		});
	}

	let history: ChatMessage[] = [];
	try {
		const saved = window.sessionStorage.getItem(CHAT_HISTORY_KEY);
		if (saved) {
			const parsed = JSON.parse(saved);
			if (Array.isArray(parsed)) {
				history = parsed
					.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
					.slice(-20);
			}
		}
	} catch {
		history = [];
	}

	function persistHistory() {
		try {
			window.sessionStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(history.slice(-20)));
		} catch {
			// ignore
		}
	}

	function showError(msg: string | null) {
		if (!statusBanner) return;
		if (!msg) {
			statusBanner.hidden = true;
			statusBanner.textContent = "";
		} else {
			statusBanner.hidden = false;
			statusBanner.textContent = msg;
		}
	}

	function updateQuotaUI(quota?: QuotaInfo, user?: StatusResponse["user"]) {
		if (userNameEl) {
			userNameEl.textContent = user?.displayName ? `${user.displayName}` : "";
		}
		if (!quotaEl) return;
		if (!authState.loggedIn || !quota) {
			quotaEl.textContent = "登录后每日可聊 20 次";
			return;
		}
		if (quota.unlimited) {
			quotaEl.textContent = "博主 · 不限次";
		} else {
			quotaEl.textContent = `今日剩余 ${quota.remaining}/${quota.limit} 次`;
		}
	}

	function renderMessages() {
		messagesEl!.innerHTML = "";

		if (history.length === 0) {
			if (startersEl) startersEl.hidden = false;
			const welcome = document.createElement("div");
			welcome.className = "whale-msg whale-msg-assistant";
			welcome.innerHTML = `<div class="whale-bubble">${renderMessageMarkdown(
				"咕噜～你好呀！我是**斐·语**的专属数学小助手**大肥鱼（鲸鲸）**。\n\n无论是中小学数学、微积分、线性代数、概率统计还是竞赛证明，都可以丢给我一起算哦！*（注：我只回答数学问题，其他闲聊或敏感话题会礼貌婉拒～）*",
				katexInstance,
			)}</div>`;
			messagesEl!.appendChild(welcome);
			return;
		}

		if (startersEl) startersEl.hidden = true;

		for (const msg of history) {
			const row = document.createElement("div");
			row.className = `whale-msg whale-msg-${msg.role}${msg.refused ? " is-refused" : ""}`;
			const bubble = document.createElement("div");
			bubble.className = "whale-bubble";
			if (msg.role === "user") {
				bubble.textContent = msg.content;
			} else {
				bubble.innerHTML = renderMessageMarkdown(msg.content, katexInstance);
			}
			row.appendChild(bubble);
			messagesEl!.appendChild(row);
		}
		messagesEl!.scrollTop = messagesEl!.scrollHeight;
	}

	function syncAuthViews() {
		if (loginView && chatView) {
			loginView.hidden = authState.loggedIn;
			chatView.hidden = !authState.loggedIn;
		}
		updateQuotaUI(authState.quota, authState.user);
	}

	async function refreshAuthStatus() {
		const token = readWalineToken();
		if (!token) {
			authState = { ok: true, loggedIn: false, limit: 20 };
			syncAuthViews();
			return;
		}
		try {
			const resp = await fetch(`${API_BASE}/api/status`, {
				headers: { Authorization: `Bearer ${token}` },
				cache: "no-store",
			});
			const data = (await resp.json()) as StatusResponse;
			authState = data && data.ok ? data : { ok: true, loggedIn: false, limit: 20 };
		} catch {
			// keep current view without throwing
		}
		syncAuthViews();
	}

	function setStreamingUI(active: boolean) {
		isStreaming = active;
		sendBtn!.hidden = active;
		stopBtn!.hidden = !active;
		inputEl!.disabled = active;
		if (!active) {
			inputEl!.focus();
		}
	}

	async function sendPrompt(rawText: string) {
		const content = rawText.trim();
		if (!content || isStreaming) return;
		const token = readWalineToken();
		if (!token) {
			authState = { ok: true, loggedIn: false, limit: 20 };
			syncAuthViews();
			return;
		}

		showError(null);
		if (!katexInstance) {
			try {
				katexInstance = (await loadKatex()).default;
			} catch {
				katexInstance = null;
			}
		}

		history.push({ role: "user", content });
		persistHistory();
		inputEl!.value = "";
		autoResizeInput();
		renderMessages();

		// Add placeholder assistant message
		const assistantRow = document.createElement("div");
		assistantRow.className = "whale-msg whale-msg-assistant";
		const bubble = document.createElement("div");
		bubble.className = "whale-bubble";
		bubble.innerHTML = `<span class="whale-typing"><span></span><span></span><span></span></span>`;
		assistantRow.appendChild(bubble);
		messagesEl!.appendChild(assistantRow);
		messagesEl!.scrollTop = messagesEl!.scrollHeight;

		setStreamingUI(true);
		setMood("thinking");
		abortController = new AbortController();

		let rawAccum = "";
		let displayAccum = "";
		let isRefused = false;
		let tagResolved = false;

		const flushDisplay = () => {
			if (!tagResolved) {
				const trimmedStart = rawAccum.trimStart();
				if (trimmedStart.startsWith(REFUSE_TAG)) {
					isRefused = true;
					tagResolved = true;
					displayAccum = trimmedStart.slice(REFUSE_TAG.length).trimStart();
					assistantRow.classList.add("is-refused");
					setMood("refuse");
				} else if (
					trimmedStart.length >= REFUSE_TAG.length ||
					(trimmedStart.length > 0 && !REFUSE_TAG.startsWith(trimmedStart))
				) {
					tagResolved = true;
					displayAccum = rawAccum;
				} else {
					// Still possibly receiving prefix of [MOOD:REFUSE], wait for more chars
					return;
				}
			} else {
				const trimmedStart = rawAccum.trimStart();
				displayAccum = isRefused ? trimmedStart.slice(REFUSE_TAG.length).trimStart() : rawAccum;
			}

			if (displayAccum) {
				bubble.innerHTML = renderMessageMarkdown(displayAccum, katexInstance);
				messagesEl!.scrollTop = messagesEl!.scrollHeight;
			}
		};

		try {
			const resp = await fetch(`${API_BASE}/api/chat`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify({
					messages: history.slice(-10).map((m) => ({ role: m.role, content: m.content })),
				}),
				signal: abortController.signal,
			});

			if (!resp.ok) {
				const errJson = await resp.json().catch(() => ({}));
				if (resp.status === 401) {
					authState = { ok: true, loggedIn: false, limit: 20 };
					syncAuthViews();
				}
				if (errJson?.quota) {
					authState.quota = errJson.quota;
					updateQuotaUI(authState.quota, authState.user);
				}
				history.pop();
				persistHistory();
				assistantRow.remove();
				showError(errJson?.error || "请求失败，请稍后重试～");
				setMood("refuse", 3500);
				return;
			}

			if (!resp.body) {
				throw new Error("EMPTY_STREAM");
			}

			const reader = resp.body.getReader();
			const decoder = new TextDecoder("utf-8");
			let sseBuf = "";
			let currentEvent = "message";

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				sseBuf += decoder.decode(value, { stream: true });
				const lines = sseBuf.split("\n");
				sseBuf = lines.pop() ?? "";

				for (const rawLine of lines) {
					const line = rawLine.trimEnd();
					if (!line) {
						currentEvent = "message";
						continue;
					}
					if (line.startsWith("event:")) {
						currentEvent = line.slice(6).trim();
						continue;
					}
					if (line.startsWith("data:")) {
						const payloadStr = line.slice(5).trim();
						if (!payloadStr) continue;
						try {
							const data = JSON.parse(payloadStr);
							if (currentEvent === "meta" && data.quota) {
								authState.quota = data.quota;
								updateQuotaUI(authState.quota, authState.user);
							} else if (currentEvent === "error" && data.error) {
								showError(String(data.error));
							} else if (typeof data.content === "string") {
								rawAccum += data.content;
								flushDisplay();
							}
						} catch {
							// ignore malformed SSE chunk
						}
					}
				}
			}

			// Final flush
			if (!tagResolved) {
				tagResolved = true;
				displayAccum = rawAccum;
			}
			flushDisplay();

			const finalText = displayAccum.trim();
			if (finalText) {
				history.push({ role: "assistant", content: finalText, refused: isRefused });
				persistHistory();
				setMood(isRefused ? "refuse" : "happy", 4500);
			} else {
				assistantRow.remove();
				setMood("idle");
			}
		} catch (err) {
			if ((err as Error)?.name === "AbortError") {
				const partial = displayAccum.trim();
				if (partial) {
					history.push({ role: "assistant", content: partial, refused: isRefused });
					persistHistory();
				} else {
					assistantRow.remove();
				}
				setMood("idle");
			} else {
				history.pop();
				persistHistory();
				assistantRow.remove();
				showError("网络连接波动，大肥鱼暂时失联啦，请再试一次～");
				setMood("refuse", 3500);
			}
		} finally {
			abortController = null;
			setStreamingUI(false);
		}
	}

	function autoResizeInput() {
		inputEl!.style.height = "auto";
		inputEl!.style.height = `${Math.min(112, Math.max(40, inputEl!.scrollHeight))}px`;
	}

	function setOpen(next: boolean) {
		isOpen = next;
		panel!.hidden = !next;
		root!.dataset.open = next ? "true" : "false";
		fab!.setAttribute("aria-expanded", next ? "true" : "false");
		if (next) {
			preloadMoodSprites();
			void refreshAuthStatus();
			void loadKatex().then((m) => {
				katexInstance = m.default;
				renderMessages();
			});
			window.setTimeout(() => {
				if (authState.loggedIn) inputEl!.focus();
			}, 120);
		}
	}

	fab.addEventListener("click", () => setOpen(!isOpen));
	closeBtn?.addEventListener("click", () => setOpen(false));

	clearBtn?.addEventListener("click", () => {
		if (isStreaming) abortController?.abort();
		history = [];
		persistHistory();
		showError(null);
		setMood("idle");
		renderMessages();
	});

	loginBtn?.addEventListener("click", async () => {
		showError(null);
		const userData = await openWalineLoginPopup();
		if (userData) {
			await refreshAuthStatus();
			setMood("happy", 3000);
		} else {
			await refreshAuthStatus();
		}
	});

	stopBtn.addEventListener("click", () => {
		abortController?.abort();
	});

	formEl.addEventListener("submit", (e) => {
		e.preventDefault();
		void sendPrompt(inputEl!.value);
	});

	inputEl.addEventListener("input", autoResizeInput);
	inputEl.addEventListener("keydown", (e) => {
		if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
			e.preventDefault();
			void sendPrompt(inputEl!.value);
		}
	});

	startersEl?.addEventListener("click", (e) => {
		const btn = (e.target as Element)?.closest<HTMLButtonElement>("[data-whale-prompt]");
		if (!btn) return;
		const prompt = btn.dataset.whalePrompt || "";
		if (prompt) void sendPrompt(prompt);
	});

	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && isOpen) {
			setOpen(false);
		}
	});

	window.addEventListener("storage", (e) => {
		if (e.key === WALINE_STORAGE_KEY) {
			void refreshAuthStatus();
		}
	});

	window.addEventListener("focus", () => {
		if (isOpen) void refreshAuthStatus();
	});

	// Bootstrap
	fab.addEventListener("pointerenter", preloadMoodSprites, { once: true });
	applyMascotVisual("idle");
	void consumeRedirectTokenIfAny().then(() => refreshAuthStatus());
	renderMessages();
}

initDeepSeekWhaleChat();
