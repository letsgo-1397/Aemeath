export {};

(() => {
	const introWindow = window;
	if (introWindow.__homePortfolioIntroBound) return;
	introWindow.__homePortfolioIntroBound = true;

	let wasHome = false;
	let finishTimer = 0;
	let activeTimer = 0;
	let playbackToken = 0;
	let navbarRevealAnimation = null;
	const introSessionKey = "rainzt.home-portfolio-intro-seen.v1";
	const intro = document.getElementById("home-portfolio-intro");
	const introEnabledStorageKey =
		intro?.getAttribute("data-enabled-storage-key") ||
		"rainzt.home-portfolio-intro-enabled.v1";

	const readLocalStorage = (key) => {
		try {
			return window.localStorage.getItem(key);
		} catch {
			return null;
		}
	};

	const isIntroEnabled = () =>
		document.documentElement.dataset.siteTheme !== "pure" &&
		readLocalStorage(introEnabledStorageKey) !== "0";

	const hasSeenIntro = () => {
		if (introWindow.__homePortfolioIntroSeen === true) return true;
		try {
			return window.sessionStorage.getItem(introSessionKey) === "1";
		} catch {
			return false;
		}
	};

	const markIntroSeen = () => {
		introWindow.__homePortfolioIntroSeen = true;
		try {
			window.sessionStorage.setItem(introSessionKey, "1");
		} catch {
			// Ignore restricted storage environments.
		}
	};

	const isHomePath = () => {
		const pathname = window.location.pathname.replace(/\/+$/, "") || "/";
		return pathname === "/";
	};

	const clearTimers = () => {
		if (activeTimer) window.clearTimeout(activeTimer);
		if (finishTimer) window.clearTimeout(finishTimer);
		activeTimer = 0;
		finishTimer = 0;
	};

	const cancelNavbarReveal = (navbar) => {
		if (navbarRevealAnimation) {
			const animation = navbarRevealAnimation;
			navbarRevealAnimation = null;
			animation.cancel();
		}
		navbar?.classList.remove("home-intro-navbar-revealing");
		navbar?.style.removeProperty("will-change");
	};

	const revealNavbar = (navbar) => {
		navbar.classList.add("home-intro-navbar-revealing");
		navbar.style.setProperty("will-change", "transform, opacity");

		const animation = navbar.animate(
			[
				{ opacity: 0, transform: "translate3d(0, -100%, 0)" },
				{ opacity: 1, transform: "translate3d(0, 0, 0)" },
			],
			{
				duration: 520,
				easing: "cubic-bezier(0.22, 1, 0.36, 1)",
				fill: "both",
			},
		);

		navbarRevealAnimation = animation;
		const cleanup = () => {
			if (navbarRevealAnimation !== animation) return;
			navbarRevealAnimation = null;
			navbar.classList.remove(
				"home-intro-navbar-reset",
				"home-intro-navbar-revealing",
			);
			navbar.style.removeProperty("will-change");
		};
		animation.onfinish = cleanup;
		animation.oncancel = cleanup;
	};

	const setDocumentLock = (locked) => {
		const navbar = document.getElementById("top-row");
		if (locked) {
			cancelNavbarReveal(navbar);
			navbar?.classList.remove("home-intro-navbar-reset");
			document.documentElement.classList.add("home-portfolio-intro-active");
			document.body.classList.add("home-portfolio-intro-active");
			return;
		}

		const wasLocked = document.documentElement.classList.contains(
			"home-portfolio-intro-active",
		);
		cancelNavbarReveal(navbar);
		navbar?.classList.add("home-intro-navbar-reset");
		document.documentElement.classList.remove("home-portfolio-intro-active");
		document.body.classList.remove("home-portfolio-intro-active");
		navbar?.classList.remove("home-intro-navbar-boot");
		if (!navbar) return;

		if (wasLocked) {
			revealNavbar(navbar);
			return;
		}

		void navbar.offsetWidth;
		window.requestAnimationFrame(() =>
			navbar.classList.remove("home-intro-navbar-reset"),
		);
	};

	const notifyIntroComplete = (introElement) => {
		introWindow.dispatchEvent(
			new CustomEvent("home-portfolio-intro-complete", {
				detail: { intro: introElement },
			}),
		);
	};

	const waitForHeroReady = () => {
		const heroImg = document.querySelector("#wallpaper-wrapper img");
		const imgReady =
			heroImg instanceof HTMLImageElement && !heroImg.complete
				? new Promise((resolve) => {
						const done = () => resolve();
						heroImg.addEventListener("load", done, { once: true });
						heroImg.addEventListener("error", done, { once: true });
					})
				: Promise.resolve();
		const minDelay = new Promise((resolve) => window.setTimeout(resolve, 480));
		const maxDelay = new Promise((resolve) => window.setTimeout(resolve, 950));
		return Promise.race([Promise.all([imgReady, minDelay]), maxDelay]);
	};

	const resetIntro = (introElement) => {
		playbackToken += 1;
		clearTimers();
		introElement.classList.remove(
			"home-portfolio-intro--boot",
			"is-preparing",
			"is-playing",
			"is-finishing",
		);
		introElement.classList.add("is-complete");
		introElement.setAttribute("aria-hidden", "true");
		setDocumentLock(false);
	};

	const finishIntro = (introElement, token) => {
		if (token !== playbackToken) return;
		introElement.classList.remove("is-playing", "home-portfolio-intro--boot");
		introElement.classList.add("is-finishing");
		setDocumentLock(false);
		notifyIntroComplete(introElement);
		finishTimer = window.setTimeout(() => {
			if (token !== playbackToken) return;
			introElement.classList.remove("is-preparing", "is-finishing");
			introElement.classList.add("is-complete");
			introElement.setAttribute("aria-hidden", "true");
		}, 380);
	};

	const playIntro = async (
		introElement,
		{ force = false, markSeen = true } = {},
	) => {
		clearTimers();
		if (!isIntroEnabled() || (!force && hasSeenIntro())) {
			resetIntro(introElement);
			notifyIntroComplete(introElement);
			return;
		}

		if (markSeen) markIntroSeen();
		const token = ++playbackToken;
		introElement.setAttribute("aria-hidden", "false");
		introElement.classList.remove(
			"home-portfolio-intro--boot",
			"is-complete",
			"is-preparing",
			"is-finishing",
		);
		introElement.classList.add("is-playing");
		setDocumentLock(true);

		await waitForHeroReady();
		if (token !== playbackToken || !isHomePath()) return;
		finishIntro(introElement, token);
	};

	const previewIntro = (introElement) => {
		if (!isIntroEnabled() || !isHomePath()) return;
		wasHome = true;
		resetIntro(introElement);
		void playIntro(introElement, { force: true, markSeen: false });
	};

	const syncIntro = () => {
		const introElement = document.getElementById("home-portfolio-intro");
		if (!introElement) return;
		const onHome = isHomePath();
		if (!isIntroEnabled()) {
			resetIntro(introElement);
			notifyIntroComplete(introElement);
			wasHome = onHome;
			return;
		}
		if (onHome && !wasHome) {
			if (hasSeenIntro()) {
				resetIntro(introElement);
				notifyIntroComplete(introElement);
			} else {
				void playIntro(introElement);
			}
		} else if (!onHome && wasHome) {
			resetIntro(introElement);
		}
		wasHome = onHome;
	};

	const scheduleSync = () => window.requestAnimationFrame(syncIntro);

	document.addEventListener("astro:page-load", scheduleSync);
	document.addEventListener("swup:contentReplaced", scheduleSync);
	document.addEventListener("swup:content:replace", scheduleSync);
	document.addEventListener("swup:page:view", scheduleSync);
	window.addEventListener("pageshow", scheduleSync);
	window.addEventListener("home-portfolio-intro-settings-change", (event) => {
		const introElement = document.getElementById("home-portfolio-intro");
		if (!introElement) return;
		const detail = event instanceof CustomEvent ? event.detail : undefined;
		if (!isIntroEnabled()) {
			resetIntro(introElement);
			notifyIntroComplete(introElement);
			return;
		}
		if (detail?.preview && isHomePath()) {
			previewIntro(introElement);
			return;
		}
		if (detail?.enabled === true && isHomePath()) {
			try {
				window.sessionStorage.removeItem(introSessionKey);
			} catch {
				// Ignore restricted storage environments.
			}
			introWindow.__homePortfolioIntroSeen = false;
			wasHome = false;
			syncIntro();
		}
	});

	const bindSwupHooks = () => {
		if (!window.swup?.hooks) return;
		window.swup.hooks.on("content:replace", scheduleSync);
		window.swup.hooks.on("page:view", scheduleSync);
	};

	bindSwupHooks();
	window.setTimeout(bindSwupHooks, 500);
	scheduleSync();
})();
