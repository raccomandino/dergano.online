/* ==========================================================================
   enhancements.js — progressive enhancement layer.
   Plain JavaScript, no dependencies. Works with or without the original
   Dergano.* scripts and never throws if they are missing.
   ========================================================================== */
(function () {
	'use strict';

	var doc = document.documentElement;
	var body = document.body;
	var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
	var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

	/* ---------- 1. Loader safety net ----------
	   If the original loader stalls (slow asset, blocked script), never leave
	   visitors behind a black screen. */
	function releaseLoader() {
		if (!body.classList.contains('loading')) return;
		body.classList.remove('loading');
		var loader = $('.loader');
		if (loader) {
			loader.style.transition = 'opacity .6s';
			loader.style.opacity = '0';
			setTimeout(function () { loader.style.display = 'none'; }, 650);
		}
	}
	window.addEventListener('load', function () { setTimeout(releaseLoader, 4000); });
	setTimeout(releaseLoader, 9000);

	/* ---------- 2. Section navigation ----------
	   Real #hash links (work without JS, shareable, crawlable) that hand off to
	   the original Navigation.scrollTo animation when it exists. */
	function scrollToTarget(selector) {
		if (window.Navigation && typeof window.Navigation.scrollTo === 'function') {
			try { window.Navigation.scrollTo(selector); return; } catch (e) { /* fall through */ }
		}
		var el = $(selector);
		if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
	}

	$$('a[data-target]').forEach(function (link) {
		var label = link.getAttribute('aria-label');
		if (label && link.closest('.navigation')) link.setAttribute('data-label', label);
		link.addEventListener('click', function (e) {
			e.preventDefault();
			scrollToTarget(link.getAttribute('data-target'));
			var hash = link.getAttribute('href');
			if (hash && hash.charAt(0) === '#' && history.replaceState) history.replaceState(null, '', hash);
		});
	});

	/* ---------- 3. Active-section tracking (dot nav + aria-current) ---------- */
	var navLinks = $$('.navigation a[data-target]');
	var sections = navLinks.map(function (a) { return $(a.getAttribute('data-target')); });

	function setActive(index) {
		navLinks.forEach(function (a, i) {
			var on = i === index;
			a.classList.toggle('active', on);
			if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
		});
	}

	if ('IntersectionObserver' in window) {
		var sectionIO = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				if (entry.isIntersecting) setActive(sections.indexOf(entry.target));
			});
		}, { rootMargin: '-45% 0px -50% 0px' });
		sections.forEach(function (s) { if (s) sectionIO.observe(s); });
	}

	/* ---------- 4. Keyboard section jumping (J / K, like many reading sites) ---------- */
	document.addEventListener('keydown', function (e) {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		var tag = (e.target.tagName || '').toLowerCase();
		if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
		if (e.key !== 'j' && e.key !== 'k') return;
		var current = navLinks.findIndex(function (a) { return a.classList.contains('active'); });
		var next = Math.min(navLinks.length - 1, Math.max(0, current + (e.key === 'j' ? 1 : -1)));
		if (next !== current && sections[next]) {
			scrollToTarget(navLinks[next].getAttribute('data-target'));
			setActive(next);
		}
	});

	/* ---------- 5. Scroll progress bar + back-to-top (one rAF-throttled listener) ---------- */
	var bar = $('.scroll-progress span');
	var toTop = $('.back-to-top');
	var ticking = false;

	function onScroll() {
		var max = doc.scrollHeight - window.innerHeight;
		var y = window.pageYOffset || doc.scrollTop;
		if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
		if (toTop) {
			var show = y > window.innerHeight * 0.8;
			toTop.hidden = false;
			toTop.classList.toggle('is-visible', show);
			toTop.tabIndex = show ? 0 : -1;
		}
		ticking = false;
	}
	window.addEventListener('scroll', function () {
		if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
	}, { passive: true });
	window.addEventListener('resize', onScroll, { passive: true });
	onScroll();

	if (toTop) toTop.addEventListener('click', function () {
		scrollToTarget('.hero');
		setActive(0);
		var skip = $('.skip-link');
		if (skip) skip.focus({ preventScroll: true });
	});

	/* ---------- 6. Reveal-on-scroll with staggered siblings ---------- */
	var revealEls = $$('[data-reveal]');
	revealEls.forEach(function (el) {
		var siblings = $$(':scope > [data-reveal]', el.parentNode);
		var i = siblings.indexOf(el);
		if (i > 0) el.style.setProperty('--reveal-delay', (i * 0.12).toFixed(2) + 's');
	});

	if (reduceMotion || !('IntersectionObserver' in window)) {
		revealEls.forEach(function (el) { el.classList.add('is-revealed'); });
	} else {
		var revealIO = new IntersectionObserver(function (entries, obs) {
			entries.forEach(function (entry) {
				if (entry.isIntersecting) { entry.target.classList.add('is-revealed'); obs.unobserve(entry.target); }
			});
		}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
		revealEls.forEach(function (el) { revealIO.observe(el); });
	}

	/* ---------- 7. Smart videos: play only when visible, honour reduced motion & data saver ---------- */
	var saveData = navigator.connection && navigator.connection.saveData;
	var videos = $$('video.smart-video');
	videos.forEach(function (v) {
		v.muted = true; // required for autoplay on iOS
		if (reduceMotion || saveData) { v.removeAttribute('autoplay'); v.pause(); }
	});
	if (!reduceMotion && !saveData && 'IntersectionObserver' in window) {
		var videoIO = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				var v = entry.target;
				if (entry.isIntersecting) {
					if (v.preload === 'none') v.preload = 'auto';
					var p = v.play(); if (p && p.catch) p.catch(function () { });
				} else {
					v.pause();
				}
			});
		}, { threshold: 0.15 });
		videos.forEach(function (v) { videoIO.observe(v); });
	}
	document.addEventListener('visibilitychange', function () {
		if (document.hidden) videos.forEach(function (v) { v.pause(); });
	});

	/* ---------- 8. Project ON planet: pointer-driven tilt (desktop only) ---------- */
	var grail = $('.grail');
	var planet = $('.grail .planet');
	var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
	if (grail && planet && finePointer && !reduceMotion) {
		var raf = null;
		grail.addEventListener('pointermove', function (e) {
			if (raf) return;
			raf = requestAnimationFrame(function () {
				var r = grail.getBoundingClientRect();
				var x = (e.clientX - r.left) / r.width - 0.5;
				var y = (e.clientY - r.top) / r.height - 0.5;
				planet.style.transform = 'perspective(900px) rotateY(' + (x * 14).toFixed(2) +
					'deg) rotateX(' + (-y * 14).toFixed(2) + 'deg) translate3d(' + (x * 18).toFixed(1) + 'px,' + (y * 18).toFixed(1) + 'px,0)';
				raf = null;
			});
		});
		grail.addEventListener('pointerleave', function () { planet.style.transform = ''; });
	}

	/* ---------- 9. Section counters animate in (00001 → 00006 style) ---------- */
	if (!reduceMotion && 'IntersectionObserver' in window) {
		var numberIO = new IntersectionObserver(function (entries, obs) {
			entries.forEach(function (entry) {
				if (!entry.isIntersecting) return;
				obs.unobserve(entry.target);
				var el = entry.target, final = el.textContent.trim(), n = parseInt(final, 10) || 0, step = 0;
				var timer = setInterval(function () {
					step++;
					var rand = step < 8 ? Math.floor(Math.random() * 99999) : n;
					el.textContent = String(rand).padStart(final.length, '0');
					if (step >= 8) clearInterval(timer);
				}, 45);
			});
		}, { threshold: 0.6 });
		$$('#viewport .number').forEach(function (el) { numberIO.observe(el); });
	}

	/* ---------- 10. Small touches ---------- */
	$$('.js-year').forEach(function (el) { el.textContent = new Date().getFullYear(); });

	// Track CV downloads & outbound social clicks in GA4 if gtag is present
	function track(name, params) { if (typeof window.gtag === 'function') window.gtag('event', name, params); }
	var cv = $('.cv a');
	if (cv) cv.addEventListener('click', function () { track('file_download', { file_name: 'Curriculum_Vitae_Francesco_Dergano.pdf' }); });
	$$('.social-icons a').forEach(function (a) {
		a.addEventListener('click', function () { track('click', { link_url: a.href, outbound: true }); });
	});

})();
