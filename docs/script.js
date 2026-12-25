// iPhone Safari only shows :active press states (day / row squeezes) when the page listens for touches
document.addEventListener("touchstart", () => {}, { passive: true });

// photos fade in once loaded (CSS hides them only when this script runs, so they never stay hidden without it)
document.documentElement.classList.add("js");
const markLoaded = (img) => img.classList.add("is-loaded");
document.querySelectorAll(".card img").forEach((img) => {
    if (img.complete && img.naturalWidth) markLoaded(img);
    else { img.addEventListener("load", () => markLoaded(img), { once: true }); img.addEventListener("error", () => markLoaded(img), { once: true }); }
});

/* ============================================================
   script.js (site base)
   ============================================================ */
/* ============================================================
   MOTION SWITCH (one place for the whole site)
   true  = every visitor gets the full animations, on Windows, Edge and Mac alike.
           (Windows PCs with "Animation effects" switched off report "reduce motion",
            and would otherwise get a calm, animation-free version of the site.)
   false = follow the visitor's system "reduce motion" setting.
   ============================================================ */
const ALWAYS_ANIMATE = true;

const toggleBtn = document.getElementById("themeToggle");
const navLinks = document.querySelectorAll(".nav-link");
const sections = document.querySelectorAll(".section");
const identityBadge = document.getElementById("identityBadge");
const settingsRows = document.querySelectorAll(".settings-row");

// theme switch: the whole page cross-fades between light and dark instead of snapping
toggleBtn.addEventListener("click", () => {
    const flip = () => document.body.classList.toggle("dark");
    if (document.startViewTransition) {
        const t = document.startViewTransition(flip);
        t.ready.catch(() => {}); t.finished.catch(() => {});   // if a browser skips the fade, the theme still flips -- no error
        window.__themeVT = t;                                  // the moon waits for this, so its spin starts when the fade does
        t.finished.finally(() => { if (window.__themeVT === t) window.__themeVT = null; });
        return;
    }
    // browsers without view transitions (e.g. Firefox): fade colours, borders and shadows for a moment
    document.documentElement.classList.add("theme-fade");
    flip();
    clearTimeout(toggleBtn._fade);
    toggleBtn._fade = setTimeout(() => document.documentElement.classList.remove("theme-fade"), 800);
});

// phones/tablets: the flipped card grows to exactly fit the stats, so the inner padding is even on all four sides
const measureFlip = () => {
    const card = identityBadge?.querySelector(".badge-card"), back = identityBadge?.querySelector(".badge-back"), tags = back?.querySelector(".player-tags");
    if (!tags || !matchMedia("(max-width: 980px)").matches) return;
    const prev = tags.style.height;
    tags.style.height = "auto";
    const cs = getComputedStyle(back);
    const h = Math.ceil(tags.getBoundingClientRect().height + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom));
    tags.style.height = prev;
    card.style.setProperty("--flip-h", `${h}px`);
};
let flipRT = 0;
addEventListener("resize", () => { clearTimeout(flipRT); flipRT = setTimeout(measureFlip, 120); });
document.fonts?.ready.then(measureFlip);

// card flip: quick start, turns ~8 degrees past, settles back -- the same overshoot-and-settle as the page entrances and glides
let flipAnim = null, flipBlur = [];
const flipFrames = (a0, a1, lift, quick) => {
    const d = a1 - a0, r = (a) => `${lift}rotateY(${a}deg)`;
    return [
        { transform: r(a0), offset: 0, easing: quick ? "cubic-bezier(.15,.55,.3,1)" : "cubic-bezier(.45,.2,.25,1)" },   // edge-on at ~150ms; a mid-flip turnaround leaves at speed
        { transform: r(a0 + d * 1.028), offset: 0.55, easing: "cubic-bezier(.45,0,.55,1)" },   // small overshoot (~5 degrees)
        { transform: r(a0 + d * 0.996), offset: 0.8, easing: "ease-in-out" },
        { transform: r(a1), offset: 1 },
    ];
};
identityBadge?.addEventListener("click", () => {
    measureFlip();
    const card = identityBadge.querySelector(".badge-card");
    const h0 = card.getBoundingClientRect().height;
    // tapped again mid-turn: read the angle it's at right now and head straight for the other side from there --
    // responds on the very next frame (playing the old turn backwards started slow and felt laggy)
    let from = null;
    if (flipAnim && flipAnim.playState === "running") {
        const m = new DOMMatrix(getComputedStyle(card).transform);
        from = Math.atan2(-m.m13, m.m11) * 180 / Math.PI;
        if (from < -90) from += 360;
        flipAnim.cancel(); flipBlur.forEach((b) => b.cancel());
    }
    const isFlipped = identityBadge.classList.toggle("is-flipped");
    identityBadge.setAttribute("aria-pressed", String(isFlipped));
    if (window.Motion?.calm?.()) return;
    const lift = "";   // the hover lift is a separate `translate` in CSS, so the flip never has to bake it in
    identityBadge.classList.add("is-turning");
    const a0 = from ?? (isFlipped ? 0 : 180), a1 = isFlipped ? 180 : 0;
    // phones/tablets: a quicker, calm turn with no wobble and no blur (blur + springs are heavy on phone GPUs)
    const calmFlip = !!window.Motion?.soft?.();
    const full = calmFlip ? 560 : 780;
    const dur = from === null ? full : Math.round(full * 0.33 + full * 0.67 * Math.min(1, Math.abs(a1 - a0) / 180));   // shorter way left = quicker
    flipAnim = calmFlip
        ? card.animate([{ transform: `${lift}rotateY(${a0}deg)` }, { transform: `${lift}rotateY(${a1}deg)` }], { duration: dur, easing: from === null ? "cubic-bezier(.45,.05,.25,1)" : "cubic-bezier(.2,.6,.3,1)" })
        : card.animate(flipFrames(a0, a1, lift, from !== null), { duration: dur, easing: "linear" });
    const done = flipAnim;
    flipAnim.onfinish = () => { if (flipAnim === done) identityBadge.classList.remove("is-turning"); };
    // light motion blur: builds with speed, peaks edge-on (~150ms), gone well before it settles
    flipBlur = calmFlip ? [] : [...identityBadge.querySelectorAll(".badge-face")].map((f) => f.animate(
        [{ filter: "blur(0px)" }, { filter: "blur(1.6px)", offset: 0.19 }, { filter: "blur(0px)", offset: 0.45 }, { filter: "blur(0px)" }],
        { duration: dur, easing: "linear" }));
    // phones/tablets: the card changes height (front is short, stats are tall). Do it around the edge-on moment, while the
    // card is thin, instead of up front -- otherwise the front visibly stretches before it even starts turning
    const h1 = card.getBoundingClientRect().height;
    if (Math.abs(h1 - h0) > 1) flipBlur.push(card.animate(
        [{ height: `${h0}px`, offset: 0 }, { height: `${h0}px`, offset: 0.14, easing: "cubic-bezier(.45,0,.4,1)" }, { height: `${h1}px`, offset: 0.4 }, { height: `${h1}px`, offset: 1 }],
        { duration: dur, easing: "linear" }));
});

const syncThemeToggleLayout = () => {
    if (!toggleBtn) {
        return;
    }

    toggleBtn.style.removeProperty("--theme-toggle-size");
    toggleBtn.style.removeProperty("--theme-toggle-icon-size");
    toggleBtn.style.removeProperty("--theme-toggle-bottom");
    toggleBtn.style.removeProperty("--theme-toggle-left");
    toggleBtn.style.removeProperty("--theme-toggle-right");

    if (window.matchMedia("(max-width: 640px)").matches) {
        return;
    }

    const firstNavLink = navLinks[0];
    const lastNavLink = navLinks[navLinks.length - 1];

    if (!firstNavLink || !lastNavLink) {
        return;
    }

    const desiredGap = 16;
    const defaultSize = 56;
    const minSize = 42;
    const defaultBottom = 24;
    const minBottom = 12;
    const alignedLeft = Math.round(firstNavLink.getBoundingClientRect().left);
    const lastNavRect = lastNavLink.getBoundingClientRect();
    const viewportHeight = window.innerHeight;

    let size = defaultSize;
    let bottom = defaultBottom;

    const getToggleTop = () => viewportHeight - bottom - size;

    while (getToggleTop() < lastNavRect.bottom + desiredGap && size > minSize) {
        size -= 2;
    }

    while (getToggleTop() < lastNavRect.bottom + desiredGap && bottom > minBottom) {
        bottom -= 2;
    }

    if (size !== defaultSize || bottom !== defaultBottom || window.matchMedia("(max-width: 980px)").matches) {
        const iconSize = Math.round(size * 0.46);
        toggleBtn.style.setProperty("--theme-toggle-size", `${size}px`);
        toggleBtn.style.setProperty("--theme-toggle-icon-size", `${iconSize}px`);
        toggleBtn.style.setProperty("--theme-toggle-bottom", `${bottom}px`);
        toggleBtn.style.setProperty("--theme-toggle-left", "auto");
        toggleBtn.style.setProperty("--theme-toggle-right", "24px");
        return;
    }

    toggleBtn.style.setProperty("--theme-toggle-left", `${alignedLeft}px`);
};

syncThemeToggleLayout();
window.addEventListener("resize", syncThemeToggleLayout);
window.addEventListener("load", syncThemeToggleLayout);

// The menu items are real links (/, /settings/, /gear/), so YouTube deep links and middle-click keep working.
// A normal click switches the page in place (with the glide + entrance animations) and updates the address bar.
const pageTitles = { about: "About Me · Wave", settings: "My Game Settings · Wave", gear: "My Gear · Wave" };
navLinks.forEach((link) => { if (link.tagName === "A") link.href = new URL(link.getAttribute("href"), location.href).href; });
let navFromHistory = false;

navLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
        if (link.tagName === "A" && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) {
            event.stopImmediatePropagation();   // new tab / new window: let the browser handle it, no in-page switch
            return;
        }
        event.preventDefault();
        const targetSection = link.dataset.section;

        navLinks.forEach((item) => { item.classList.remove("active"); item.removeAttribute("aria-current"); });
        link.classList.add("active");
        link.setAttribute("aria-current", "page");
        if (pageTitles[targetSection]) document.title = pageTitles[targetSection];
        if (link.tagName === "A" && !navFromHistory && link.href !== location.href) {
            try { history.pushState({ section: targetSection }, "", link.href); } catch (_e) { /* preview frames may refuse */ }
        }
        switchPage(targetSection);
    });
});

// page switch: the current page fades + drifts down a touch, then the next page plays its entrance.
// A tap during the fade-out jumps straight to the newest choice (no queue of half-played pages).
let pageOut = null;
function switchPage(target) {
    const next = document.querySelector(`.section[data-section="${target}"]`);
    const cur = document.querySelector(".section.active");
    let from = 1;
    if (pageOut) { from = parseFloat(getComputedStyle(pageOut.effect.target).opacity) || 0; pageOut.cancel(); pageOut = null; }
    const show = () => {
        // start the new page at its top: never land in the empty space below a short page.
        // Desktop: the very top. Phones/tablets (menu sits above the content): just high enough that the menu shows.
        const stacked = matchMedia("(max-width: 980px)").matches;
        const navEl = document.querySelector(".nav");
        const top = stacked && navEl ? Math.max(0, navEl.getBoundingClientRect().top + scrollY - 12) : 0;
        if (scrollY > top) window.scrollTo({ top, behavior: "instant" });
        sections.forEach((section) => section.classList.remove("active"));
        next?.classList.add("active");
        if (target === "about") window.Motion?.timelineRelayout?.();   // the timeline measured itself while hidden
        document.dispatchEvent(new CustomEvent("wave:page", { detail: target }));
    };
    if (!cur || cur === next || window.Motion?.calm?.()) { show(); return; }
    const out = cur.animate([{ opacity: from, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(10px)" }],
        { duration: Math.round(150 * from), easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" });
    pageOut = out;
    out.onfinish = () => { if (pageOut !== out) return; pageOut = null; show(); out.cancel(); };
}

// back / forward buttons: show the page that matches the address
window.addEventListener("popstate", () => {
    const path = location.pathname;
    const section = /\/settings\/?$/.test(path) ? "settings" : /\/gear\/?$/.test(path) ? "gear" : "about";
    const link = Array.from(navLinks).find((l) => l.dataset.section === section);
    if (!link || link.classList.contains("active")) return;
    navFromHistory = true;
    link.click();
    navFromHistory = false;
});

settingsRows.forEach((row) => {
    const value = row.querySelector("strong");
    const label = row.querySelector("span");
    const text = value?.textContent?.trim();

    if (!value || !text) {
        return;
    }

    row.setAttribute("tabindex", "0");
    row.setAttribute("role", "button");
    row.setAttribute("aria-label", `Copy ${label?.textContent?.trim() ?? "setting"} value ${text}`);

    const copyValue = async () => {
        try {
            await navigator.clipboard.writeText(text);
            row.classList.add("is-copied");
            window.setTimeout(() => {
                row.classList.remove("is-copied");
            }, 1200);
        } catch (_error) {
            const selection = window.getSelection();
            const range = document.createRange();
            range.selectNodeContents(value);
            selection?.removeAllRanges();
            selection?.addRange(range);
        }
    };

    row.addEventListener("click", copyValue);
    row.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            copyValue();
        }
    });
});

// Social strip highlight: a glass droplet that glides to the icon under the cursor.
//  - switches icons once the cursor passes the halfway point between two icons
//  - squeezes slightly while travelling (stretched long, pressed flat)
//  - lands with a small inertial bounce (After Effects style:
//    arrival velocity * amp * sin(freq * t) / e^(decay * t))
// Transform-only; the frame loop stops as soon as everything has settled.
document.querySelectorAll(".socials").forEach((strip) => {
    const links = Array.from(strip.querySelectorAll("a"));
    const glass = document.createElement("span");
    glass.className = "socials-glass";
    glass.setAttribute("aria-hidden", "true");
    strip.prepend(glass);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const calm = () => reduceMotion.matches && !ALWAYS_ANIMATE;

    // Inertial bounce (AE: amp / freq / decay)
    const AMP = 3.6;            // % of arrival velocity used as overshoot (AE default is 5)
    const FREQ = 2.4;           // wobbles per second
    const DECAY = 4.4;          // how fast the wobble dies out (higher = calmer)
    const END_SLOPE = 1.4;      // speed at arrival, so the bounce has momentum
    const BOUNCE_TIME = 0.9;    // seconds until the bounce is considered finished
    const MAX_BOUNCE_SPEED = 270;
    const EDGE_ROOM = 6;        // px the bounce may travel into the strip padding (presses the edge)

    // Squeeze while travelling, jelly wobble on landing (kept small)
    const TRAVEL_STRETCH = 0.26;  // wider while moving
    const TRAVEL_SQUEEZE = 0.19;  // flatter while moving
    const LAND_STRETCH = 0.11;
    const LAND_SQUEEZE = 0.09;

    const SWITCH_MARGIN = 3;    // px past the halfway point before switching (stops flicker)
    const PULL = 0.25;          // how much the droplet leans toward the cursor
    const LEAN_RATE = 14;

    let spots = [];
    let stripLeft = 0;
    let minX = 0;
    let maxX = 0;
    let current = null;
    let targetSpot = null;

    let seg = { x0: 0, x1: 0, t0: 0, dur: 0.001, m0: 0, vEnd: 0, d: 0, calm: false };
    let baseX = 0;
    let vel = 0;
    let lean = 0;
    let leanTarget = 0;
    let sx = 1;
    let sy = 1;
    let raf = 0;
    let last = 0;

    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

    const measure = () => {
        const rect = strip.getBoundingClientRect();
        stripLeft = rect.left + strip.clientLeft;
        spots = links.map((link) => ({
            link,
            left: link.offsetLeft,
            center: link.offsetLeft + link.offsetWidth / 2,
        }));
        glass.style.width = `${links[0].offsetWidth}px`;
        minX = spots[0].left;
        maxX = spots[spots.length - 1].left;
    };

    // Eased move that is still travelling when it arrives (so the bounce has momentum).
    const glide = (s, m0) =>
        3 * s * s - 2 * s * s * s + m0 * (s * s * s - 2 * s * s + s) + END_SLOPE * (s * s * s - s * s);

    const evaluate = (now) => {
        const u = Math.max(0, (now - seg.t0) / 1000);
        const hop = clamp(Math.abs(seg.d) / 48, 0.6, 1.1);

        if (u < seg.dur) {
            const s = u / seg.dur;
            return {
                x: seg.x0 + (seg.x1 - seg.x0) * glide(s, seg.m0),
                travel: seg.calm ? 0 : Math.sin(Math.PI * s) * hop,
                wobble: 0,
                done: false,
            };
        }

        const t = u - seg.dur;
        if (t >= BOUNCE_TIME || seg.calm) {
            return { x: seg.x1, travel: 0, wobble: 0, done: true };
        }

        const wobble = Math.sin(2 * Math.PI * FREQ * t) / Math.exp(DECAY * t);
        return { x: seg.x1 + seg.vEnd * (AMP / 100) * wobble, travel: 0, wobble, done: false };
    };

    const paint = () => {
        const x = clamp(baseX + lean, minX - EDGE_ROOM, maxX + EDGE_ROOM);
        glass.style.transform = `translate3d(${x.toFixed(2)}px,0,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    };

    const tick = (now) => {
        const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
        last = now;

        const r = evaluate(now);
        vel = dt > 0 ? (r.x - baseX) / dt : 0;
        baseX = r.x;
        sx = 1 + TRAVEL_STRETCH * r.travel + LAND_STRETCH * r.wobble;
        sy = 1 - TRAVEL_SQUEEZE * r.travel - LAND_SQUEEZE * r.wobble;
        lean += (leanTarget - lean) * (1 - Math.exp(-LEAN_RATE * dt));
        paint();

        if (r.done && Math.abs(leanTarget - lean) < 0.05) {
            lean = leanTarget;
            vel = 0;
            sx = 1;
            sy = 1;
            paint();
            raf = 0;
            return;
        }

        raf = requestAnimationFrame(tick);
    };

    const kick = () => {
        if (!raf) {
            last = performance.now();
            raf = requestAnimationFrame(tick);
        }
    };

    // New "keyframe": glide from wherever the droplet is now to the next icon.
    const goTo = (left, snap) => {
        const x1 = clamp(left, minX, maxX);
        const now = performance.now();

        if (snap) {
            seg = { x0: x1, x1, t0: now, dur: 0.001, m0: 0, vEnd: 0, d: 0, calm: true };
            baseX = x1;
            vel = 0;
            lean = leanTarget;
            sx = 1;
            sy = 1;
            paint();
            return;
        }

        const d = x1 - baseX;
        if (Math.abs(d) < 0.5) {
            seg = { x0: baseX, x1, t0: now, dur: 0.001, m0: 0, vEnd: 0, d: 0, calm: true };
            kick();
            return;
        }

        const quiet = calm();
        const dur = quiet ? 0.22 : clamp(0.2 + Math.abs(d) / 900, 0.2, 0.42);
        const m0 = clamp((vel * dur) / d, -1.5, 1.5); // keep current momentum if interrupted
        seg = {
            x0: baseX,
            x1,
            t0: now,
            dur,
            m0,
            d,
            calm: quiet,
            vEnd: clamp((d * END_SLOPE) / dur, -MAX_BOUNCE_SPEED, MAX_BOUNCE_SPEED),
        };
        kick();
    };

    const setCurrent = (link) => {
        if (current === link) {
            return;
        }
        current?.classList.remove("is-current");
        current = link;
        current?.classList.add("is-current");
    };

    const activate = (spot, pointerX) => {
        const wasActive = strip.classList.contains("is-active");
        leanTarget = pointerX == null ? 0 : clamp((pointerX - spot.center) * PULL, -8, 8);

        if (spot !== targetSpot) {
            targetSpot = spot;
            goTo(spot.left, !wasActive);
            setCurrent(spot.link);
        } else {
            kick();
        }

        if (!wasActive) {
            strip.classList.add("is-active");
        }
    };

    const followPointer = (event) => {
        if (!strip.classList.contains("is-active")) {
            measure();
            targetSpot = null;
        }

        const px = event.clientX - stripLeft;
        let nearest = spots[0];
        let best = Infinity;

        for (const spot of spots) {
            const distance = Math.abs(px - spot.center);
            if (distance < best) {
                best = distance;
                nearest = spot;
            }
        }

        // only switch once the cursor is clearly past the halfway point
        if (targetSpot && nearest !== targetSpot && best + SWITCH_MARGIN > Math.abs(px - targetSpot.center)) {
            nearest = targetSpot;
        }

        activate(nearest, px);
    };

    const hide = () => {
        strip.classList.remove("is-active");
        targetSpot = null;
        setCurrent(null);
        if (raf) {
            cancelAnimationFrame(raf);
            raf = 0;
        }
    };

    strip.addEventListener("pointerenter", followPointer);
    strip.addEventListener("pointermove", followPointer);
    strip.addEventListener("pointerleave", hide);

    links.forEach((link) =>
        link.addEventListener("focus", () => {
            if (!strip.classList.contains("is-active")) {
                measure();
                targetSpot = null;
            }
            activate(spots.find((spot) => spot.link === link) ?? spots[0], null);
        })
    );
    strip.addEventListener("focusout", (event) => {
        if (!strip.contains(event.relatedTarget)) {
            hide();
        }
    });
});

/* ============================================================
   motion toolkit
   ============================================================ */
/* Shared motion toolkit for the About redesign concepts.
   Disney principles used: anticipation, squash & stretch, slow in / slow out,
   follow-through (inertial bounce), arcs, overlapping action, secondary action.
   Everything animates transform/opacity only (Web Animations API + one rAF for orbits). */
(() => {
    const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const M = (window.Motion = { full: ALWAYS_ANIMATE || !reduceMq.matches });
    document.body.classList.toggle('is-calm', !M.full);
    reduceMq.addEventListener?.('change', () => {
        M.full = ALWAYS_ANIMATE || !reduceMq.matches;
        document.body.classList.toggle('is-calm', !M.full);
        M.onMotionChange?.();
    });
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const FPS = 60;
    const calm = () => !M.full;
    // phones + tablets get the same motion, calmer: about half the bounce and smoother easing (desktop keeps the full spring)
    const softMQ = matchMedia('(hover: none), (max-width: 980px)');
    const soft = () => softMQ.matches;
    M.soft = soft;

    /* ================= MOTION SYSTEM =================
       Every animation on the site belongs to ONE of three characters:
         RESPOND -- quick and springy: answers to a click / hover / drag (menu + tab glides, button squashes, copy squash,
                    card flip, hover lifts). Feels physical; may overshoot.
         ENTER   -- calm and smooth: things arriving (page entrances, panels, rows, cards, scroll reveals). A short rise,
                    a whisper of settle, never a spring. Same curve on every page.
         PLAY    -- the characters: the moon's spin, the timeline droplets + goal lock-on, the crosshair + pin
                    troublemakers. They have personality, but they take turns (see M.idle).
       Slow background textures (line flow, node breathing, goal orbit, photo glow) are atmosphere, not events.
       IDLE EVENTS run on one clock (M.idle): one at a time, each finishing (+0.9s of quiet) before the next, only while on screen, never right after you
       scroll / click / type. Nothing idle has its own timer. */
    const acts = [];
    let busyUntil = 0, lastInput = 0;
    ['pointerdown', 'wheel', 'keydown', 'touchstart', 'scroll'].forEach((ev) => addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true, capture: true }));
    M.onScreen = (el, frac = 0.25) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); const vis = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); return r.height > 0 && vis >= Math.min(r.height, innerHeight) * frac; };
    M.idle = {
        // len: how long the act takes to play out -- the stage stays reserved for it, plus a breath of quiet after
        add(name, run, ready, gap, len = 1200) { const a = { name, run, ready, gap, len, last: performance.now() - gap * 0.6 }; acts.push(a); return a; },
        // keep the stage clear (e.g. while the bomb easter egg plays)
        hush(ms) { busyUntil = Math.max(busyUntil, performance.now() + ms); },
    };
    setInterval(() => {
        const now = performance.now();
        if (calm() || document.hidden || now < busyUntil || now - lastInput < 1400) return;
        const due = acts.filter((a) => now - a.last >= a.gap && a.ready());
        if (!due.length) return;
        due.sort((a, b) => a.last - b.last);          // whoever has waited longest goes next
        const a = due[0]; a.last = now; busyUntil = now + a.len + 900; a.run();
    }, 300);
    M.calm = calm;

    /* ---------- glide with squeeze + inertial bounce (same maths as the social strip) ---------- */
    const END = 1.4;
    const hermite = (s) => 3 * s * s - 2 * s * s * s + END * (s * s * s - s * s);

    M.glideFrames = (x0, x1, o = {}) => {
        const d = x1 - x0;
        const dur = o.dur ?? clamp(0.2 + Math.abs(d) / 1200, 0.2, 0.46);
        const AMP = (o.amp ?? 3.6) * (soft() ? 0.45 : 1), F = 2.4, DEC = soft() ? 5.5 : 4.4, BT = soft() ? 0.6 : 0.8;
        const vmax = o.vmax ?? 300;
        const vEnd = clamp((d * END) / dur, -vmax, vmax);
        const hop = clamp(Math.abs(d) / 48, 0.6, 1.1), q = (o.q ?? 1) * (soft() ? 0.5 : 1);   // q scales the squeeze (wide buttons want less)
        const frames = [];
        const N = Math.ceil((dur + BT) * FPS);
        for (let i = 0; i <= N; i++) {
            const t = i / FPS;
            if (t < dur) {
                const s = t / dur, travel = Math.sin(Math.PI * s) * hop;
                frames.push({ x: x0 + d * hermite(s), sx: 1 + 0.26 * travel * q, sy: 1 - 0.19 * travel * q });
            } else {
                const tb = t - dur, w = Math.sin(2 * Math.PI * F * tb) / Math.exp(DEC * tb);
                frames.push({ x: x1 + vEnd * (AMP / 100) * w, sx: 1 + 0.11 * w * q, sy: 1 - 0.09 * w * q });
            }
        }
        return { frames, ms: (dur + BT) * 1000 };
    };

    M.currentX = (el) => new DOMMatrix(getComputedStyle(el).transform).m41;
    M.currentY = (el) => new DOMMatrix(getComputedStyle(el).transform).m42;

    M.playGlide = (el, v1, o = {}) => {
        const vert = o.axis === 'y';
        const v0 = o.from ?? (vert ? M.currentY(el) : M.currentX(el));
        el._glide?.cancel();
        const rest = vert ? `translate3d(0,${v1}px,0)` : `translate3d(${v1}px,0,0)`;
        if (calm() || Math.abs(v1 - v0) < 0.5) { el.style.transform = rest; return; }
        const { frames, ms } = M.glideFrames(v0, v1, o);
        el.style.transform = rest;
        el._glide = el.animate(
            frames.map((f) => ({ transform: vert
                ? `translate3d(0,${f.x.toFixed(2)}px,0) scale(${f.sy.toFixed(3)},${f.sx.toFixed(3)})`   // stretch along the motion, squeeze across
                : `translate3d(${f.x.toFixed(2)}px,0,0) scale(${f.sx.toFixed(3)},${f.sy.toFixed(3)})` })),
            { duration: ms, easing: 'linear' }
        );
    };

    /* ---------- squash & stretch pulse (negative a = squash first, positive = stretch first) ---------- */
    M.pop = (el, o = {}) => {
        if (calm() || !el) return;
        const S = soft(), A = (o.a ?? 0.3) * (S ? 0.5 : 1), F = o.f ?? 2.6, DEC = (o.d ?? 5.5) * (S ? 1.3 : 1), T = (o.t ?? 0.9) * (S ? 0.8 : 1), base = o.base ?? '';
        const kf = [];
        const N = Math.ceil(T * FPS);
        for (let i = 0; i <= N; i++) {
            const t = i / FPS, w = Math.sin(2 * Math.PI * F * t) / Math.exp(DEC * t);
            kf.push({ transform: `${base} scale(${(1 - A * 0.7 * w).toFixed(3)},${(1 + A * w).toFixed(3)})` });
        }
        el.animate(kf, { duration: T * 1000, easing: 'linear' });
    };

    /* ---------- entrance: anticipation dip, overshoot, settle ---------- */
    M.enter = (el, o = {}) => {
        if (!el) return;
        const y = o.y ?? 26;
        el.style.removeProperty('opacity');
        if (calm()) return;
        // same rise / overshoot / settle, but movement only: any scale makes the browser draw text stretched and then
        // re-sharpen it when the animation ends (that "camera refocus"). Pure movement keeps text drawn at full sharpness.
        if (!o.springy) {          // ENTER: calm on every device
            const ys = Math.round(y * 0.7);
            el.animate([
                { opacity: 0, transform: `translateY(${ys}px)`, offset: 0 },
                { opacity: 1, transform: `translateY(${-Math.max(1, Math.round(ys * 0.05))}px)`, offset: 0.7 },
                { opacity: 1, transform: 'translateY(0)', offset: 1 },
            ], { duration: Math.round((o.dur ?? 780) * (soft() ? 0.85 : 0.95)), delay: o.delay ?? 0, easing: 'cubic-bezier(0.25,0.8,0.3,1)', fill: 'backwards' });
            return;
        }
        el.animate([
            { opacity: 0, transform: `translateY(${Math.round(y)}px)`, offset: 0 },
            { opacity: 1, transform: `translateY(${-Math.round(y * 0.16)}px)`, offset: 0.62 },
            { opacity: 1, transform: `translateY(${Math.round(y * 0.05)}px)`, offset: 0.82 },
            { opacity: 1, transform: 'translateY(0)', offset: 1 },
        ], { duration: o.dur ?? 780, delay: o.delay ?? 0, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'backwards' });
    };

    // reveal elements once as they scroll into view: strictly top-to-bottom, one after another on an even beat,
    // starting as soon as an element's top edge appears -- a smooth rise + fade, no squash (tall cards wobbled)
    M.reveal = (els, o = {}) => {
        const list = [...els];
        if (calm()) return;
        const gap = o.stagger ?? 90, y = o.y ?? 24;
        list.forEach((el) => { el.style.opacity = '0'; });
        const queue = [], queued = new Set();
        let nextAt = 0, timer = 0;
        const play = (el, delay) => {
            el.animate([
                { opacity: 0, transform: `translateY(${Math.round(y)}px)`, offset: 0 },
                { opacity: 1, transform: 'translateY(-2px)', offset: 0.7 },
                { opacity: 1, transform: 'translateY(0)', offset: 1 },
            ], { duration: 680, delay, easing: 'cubic-bezier(0.2,0.75,0.25,1)', fill: 'backwards' });
            el.style.removeProperty('opacity');
        };
        const flush = () => {
            timer = 0;
            const now = performance.now();
            queue.sort((a, b) => list.indexOf(a) - list.indexOf(b));
            nextAt = Math.max(nextAt, now);
            while (queue.length) { const el = queue.shift(); play(el, nextAt - now); nextAt += gap; }
        };
        const io = new IntersectionObserver((entries) => {
            entries.forEach((e) => {
                if (!e.isIntersecting) return;
                // an element coming in brings along anything above it that was scrolled past too quickly, in order
                const k = list.indexOf(e.target);
                for (let j = 0; j <= k; j++) {
                    const el = list[j];
                    if (queued.has(el)) continue;
                    queued.add(el); io.unobserve(el);
                    if (el.style.opacity !== '0') continue;   // the page entrance already showed it -- don't play it twice
                    if (el.getBoundingClientRect().bottom < 0) { el.style.removeProperty('opacity'); continue; }   // already above the screen: just show it
                    queue.push(el);
                }
            });
            if (!timer) timer = requestAnimationFrame(flush);
        }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });
        list.forEach((el) => io.observe(el));
    };

    // a panel's contents play in row by row: what's on screen when it opens cascades in quick steps; everything below the
    // screen is simply already there (Settings/Gear are reference pages -- people scroll fast to find a value, so nothing
    // should still be fading in when they land on it)
    M.enterPanel = (panel, o = {}) => {
        if (!panel) return;
        const items = [...panel.querySelectorAll(o.items || '.section-intro, .settings-group > h3, .settings-subtitle, .settings-row, .game-empty > *, .card')]
            .filter((el) => el.offsetParent !== null);
        if (calm()) return;
        // ONE wave for every panel (Settings rows and Gear cards alike): each item starts when a calm front, travelling
        // down the panel at a fixed speed in px/ms (with a slight lean to the right), reaches its top-left corner.
        // Timing comes from where an item sits, not how many items there are -- so big gear cards and thin settings
        // rows move at the same pace. Items below the screen are simply there (no scroll reveal on reference pages).
        const S = soft();
        const V = S ? 4.4 : 2.2, LEAN = 0.25, cap = S ? 300 : 560;
        const base = o.delay ?? 90, y = o.y ?? 14, dur = S ? 500 : 560;
        const P = panel.getBoundingClientRect();
        items.forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.top >= innerHeight + 40) return;       // +40px: the panel is still lifted by its own entrance while we measure
            const d = Math.max(0, r.top - P.top) + Math.max(0, r.left - P.left) * LEAN;
            M.enter(el, { delay: base + Math.min(d / V, cap), y, dur, calm: true });
        });
    };

    /* ---------- droplet that falls along a route: swell, stretch with speed, squash on impact ---------- */
    M.routeLine = (a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => ({ x: lerp(a.x, b.x, i / n), y: lerp(a.y, b.y, i / n) }));
    M.routePath = (path, l0, l1, kx = 1, ky = kx, n = 90) =>
        Array.from({ length: n + 1 }, (_, i) => { const p = path.getPointAtLength(lerp(l0, l1, i / n)); return { x: p.x * kx, y: p.y * ky }; });

    M.resample = (pts, n = 140) => {
        const cum = [0];
        for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        const total = cum[cum.length - 1] || 1, out = [];
        let j = 0;
        for (let k = 0; k <= n; k++) {
            const d = (total * k) / n;
            while (j < pts.length - 2 && cum[j + 1] < d) j++;
            const f = (d - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
            out.push({ x: lerp(pts[j].x, pts[j + 1].x, f), y: lerp(pts[j].y, pts[j + 1].y, f) });
        }
        return { pts: out, fr: cum.map((c) => c / total) };
    };

    M.ripple = (host, p, o = {}) => {
        if (calm()) return;
        const r = document.createElement('i');
        r.className = 'rip';
        r.style.cssText = `left:${p.x}px;top:${p.y}px;width:${o.size ?? 64}px;height:${o.size ?? 64}px;margin:${-(o.size ?? 64) / 2}px 0 0 ${-(o.size ?? 64) / 2}px`;
        host.appendChild(r);
        r.animate([{ opacity: 0.6, transform: 'scale(0.15)' }, { opacity: 0, transform: 'scale(1)' }],
            { duration: o.ms ?? 760, easing: 'cubic-bezier(0.2,0.7,0.3,1)' }).onfinish = () => r.remove();
    };

    M.drop = (host, pts, o = {}) => new Promise((resolve) => {
        const last = pts[pts.length - 1];
        if (calm() || pts.length < 2) { o.marks?.forEach((m) => m.cb()); o.onImpact?.(); resolve(); return; }
        const el = document.createElement('i');
        el.className = 'drop' + (o.small ? ' small' : '');
        host.appendChild(el);
        let dist = 0;
        for (let i = 1; i < pts.length; i++) dist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        const pre = o.pre ?? 150, travel = o.dur ?? clamp(300 + dist * 0.85, 380, 980), post = 280;
        const total = pre + travel + post, N = Math.ceil((total / 1000) * FPS), n = pts.length - 1;
        const at = (idx) => { const i = clamp(Math.floor(idx), 0, n - 1), f = idx - i; return { x: lerp(pts[i].x, pts[i + 1].x, f), y: lerp(pts[i].y, pts[i + 1].y, f), i }; };
        const kf = [];
        for (let k = 0; k <= N; k++) {
            const t = (k / N) * total;
            let tr, sx, sy, op = 1, ang;
            if (t < pre) {                                   // anticipation: gather and swell at the source
                const s = t / pre;
                tr = pts[0]; ang = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) - Math.PI / 2;
                sx = 1 + 0.3 * s; sy = 1 - 0.25 * s; op = Math.min(1, s * 2.5);
            } else if (t < pre + travel) {                  // fall: gravity ease-in, stretch grows with speed
                const s = (t - pre) / travel, u = Math.pow(s, 2.1), p = at(u * n), q = at(Math.min(n - 0.001, u * n + 0.6));
                tr = p; ang = Math.atan2(q.y - p.y, q.x - p.x) - Math.PI / 2;
                const stretch = 1 + 1.7 * Math.pow(s, 1.4);
                sy = stretch; sx = 1 / Math.pow(stretch, 0.6);
            } else {                                          // impact: flatten and merge
                const s = clamp((t - pre - travel) / post, 0, 1), e = 1 - Math.pow(1 - s, 3);
                tr = last; ang = Math.atan2(last.y - pts[n - 1].y, last.x - pts[n - 1].x) - Math.PI / 2;
                sy = lerp(2.7, 0.2, e); sx = lerp(0.65, 2.1, e); op = 1 - e;
            }
            kf.push({ transform: `translate3d(${tr.x.toFixed(1)}px,${tr.y.toFixed(1)}px,0) rotate(${ang.toFixed(3)}rad) scale(${sx.toFixed(3)},${sy.toFixed(3)})`, opacity: op });
        }
        const a = el.animate(kf, { duration: total, easing: 'linear' });
        a.onfinish = () => el.remove();
        // impacts follow the droplet's OWN clock (not a wall-clock timer), so a node / the goal reacts exactly when the droplet lands
        const events = [
            ...(o.marks || []).map((mk) => ({ t: pre + travel * Math.pow(clamp(mk.f, 0, 1), 1 / 2.1), cb: mk.cb })),
            { t: pre + travel, cb: () => { o.onImpact?.(); resolve(); } },
        ].sort((x, y) => x.t - y.t);
        const poll = () => {
            const t = a.currentTime == null ? 0 : +a.currentTime;           // null while the animation is still waiting for its first frame
            while (events.length && t >= events[0].t) events.shift().cb();
            if (!events.length) return;
            if (a.playState === 'finished' || a.playState === 'idle') { events.splice(0).forEach((e) => e.cb()); return; }
            requestAnimationFrame(poll);
        };
        requestAnimationFrame(poll);
    });

    /* ---------- orbiters (secondary action): eased speed, depth scale, pass behind the planet ---------- */
    const orbits = new Set();
    let raf = 0, last = 0;
    const tick = (now) => {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        let any = false;
        orbits.forEach((o) => {
            if (!o.vis || !o.root.isConnected) return;
            any = true;
            o.boost += (o.target - o.boost) * (1 - Math.exp(-dt * 3));
            o.t += dt * o.boost;
            for (const it of o.items) {
                const a = it.ph + it.w * o.t, th = a + it.e * Math.sin(a);
                const cx = it.rx * Math.cos(th), cy = it.ry * Math.sin(th);
                const x = cx * Math.cos(it.tilt) - cy * Math.sin(it.tilt), y = cx * Math.sin(it.tilt) + cy * Math.cos(it.tilt);
                const z = Math.sin(th);
                it.el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${(1 + 0.28 * z).toFixed(3)})`;
                it.el.style.zIndex = z > 0 ? 4 : 1;
                it.el.style.opacity = (0.5 + 0.5 * (z + 1) / 2).toFixed(2);
            }
        });
        raf = any ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    M.orbit = (root) => {
        const o = {
            root, boost: 1, target: 1, t: Math.random() * 6, vis: true,
            items: [...root.querySelectorAll('.pl-orb')].map((el) => ({
                el, rx: +el.dataset.rx, ry: +el.dataset.ry, tilt: (+el.dataset.tilt * Math.PI) / 180,
                w: +el.dataset.w, ph: (+el.dataset.ph * Math.PI) / 180, e: +el.dataset.e || 0.25,
            })),
        };
        new IntersectionObserver(([en]) => { o.vis = en.isIntersecting; if (o.vis) wake(); }).observe(root);
        orbits.add(o);
        root._orbit = o;
        wake();
        return o;
    };
    M.boost = (root, to = 3.4, ms = 1400) => {
        const o = root._orbit; if (!o) return;
        o.target = to;
        clearTimeout(o._bt);
        o._bt = setTimeout(() => { o.target = 1; }, ms);
    };

    /* ---------- glass tabs: the droplet glides, squeezes and bounces, like the social strip ---------- */
    M.tabs = (root, onChange) => {
        const glass = root.querySelector('.ab-glass');
        const btns = [...root.querySelectorAll('.ab-tab')];
        const place = (btn, animate) => {
            if (!btn || !btn.offsetWidth) return;      // page is hidden right now; measured again when shown
            glass.style.width = `${btn.offsetWidth}px`;
            // a two-button switch has only ~4px of room around the highlight: small overshoot + gentle stretch so it
            // settles with a little bounce *inside* the pill (the menu-sized bounce poked out past the edges)
            if (animate) M.playGlide(glass, btn.offsetLeft, { vmax: 150, amp: 1.6, q: 0.45 });
            else { glass._glide?.cancel(); glass.style.transform = `translate3d(${btn.offsetLeft}px,0,0)`; }
        };
        btns.forEach((btn) => btn.addEventListener('click', () => {
            if (btn.classList.contains('active')) return;
            btns.forEach((b) => b.classList.toggle('active', b === btn));
            place(btn, true);
            onChange?.(btn.dataset.key);
        }));
        const sync = () => place(root.querySelector('.ab-tab.active'), false);
        requestAnimationFrame(sync);
        addEventListener('resize', sync);
        document.fonts?.ready.then(sync);
        return { sync };
    };
})();

/* ============================================================
   progress timeline
   ============================================================ */
/* Progress timeline (v4): the labelled droplet curve you liked, able to hold 20+ milestones.
   - The curve shows a WINDOW of up to 4 milestones (5 on very wide screens), each with its label and stem.
   - With more milestones than fit, a SLIDER appears below: drag the handle and the milestones slide along the curve live;
     on release it settles on the nearest milestone with a small elastic bounce.
   - On narrow screens it becomes a vertical rail; older milestones sit behind "Show N earlier".
   ADD AN ACHIEVEMENT: add one object to the right list below (oldest first). The goal always stays last. */
(() => {
    const M = window.Motion;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const esc = (s) => String(s).replace(/"/g, '&quot;');
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const parse = (d) => { const m = /(\d+)\s+(\w{3})\w*\s+(\d{4})/.exec(d || ''); return m ? new Date(+m[3], MON.indexOf(m[2]), +m[1]).getTime() : 0; };
    const fmt = (t) => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };

    /* ---------------- your milestones (oldest first) ---------------- */
    /* MILESTONE WRITING RULE: one sentence, under ~50 characters, first person, the concrete fact -- said the way you'd
       tell a friend. That always fits the 2-line tiles on desktop (nothing gets cut off with "...") and reads cleanly on phones. */
    const DATA = {
        esports: {
            items: [
                { tag: 'The beginning', title: 'Competitive Start', date: '17 Jan 2026', desc: 'Started grinding FACEIT, aiming for the top.' },
                { tag: 'Breakthrough', title: 'First Serious Milestone', date: '30 Mar 2026', desc: 'Hit 3k ELO for the first time.' },
                { tag: 'Team', title: 'Joined Gunrunners', date: '21 May 2026', desc: 'Joined Gunrunners, my first team.' },
                { tag: 'Tournament', title: 'Epicenter Maribor', date: '12 Sep 2026', desc: 'Third place at Epicenter Maribor with Gunrunners.' },
            ],
            goal: { tag: 'Next', title: 'Final Goal', desc: 'Reach 4k ELO and earn a spot on an esports team.' },
        },
        channel: {
            items: [
                { tag: 'The start', title: 'Channel Launch', date: '10 Nov 2020', desc: 'Started the channel with a Warzone montage.' },
                { tag: 'Video milestone', title: 'First Big Short', date: '24 Dec 2025', desc: '“Justice Rains From Above” hit 100K on Christmas Eve.' },
                { tag: 'Video milestone', title: 'First Hundred Views', date: '16 Mar 2026', desc: 'My Road to 3K FACEIT video passed 100 views.' },
                { tag: 'Video milestone', title: 'Long-Form 10K', date: '23 Oct 2026', desc: 'My Zowie XL2566X+ review hit 10K views.' },
                { tag: 'Subscribers', title: '100 Subscribers', date: '4 Nov 2026', desc: 'Hit my first goal: 100 subscribers on YouTube.' },
            ],
            goal: { tag: 'Goal', title: 'Channel Goal', desc: 'Reach 1,000 subscribers on YouTube.' },
        },
    };
    M.timelineData = DATA;

    /* ---------------- markers ---------------- */
    const goalHTML = () => `<div class="gl" aria-hidden="true">
        <svg class="gl-rings" viewBox="0 0 62 62"><circle class="r1" cx="31" cy="31" r="27"/><circle class="r2" cx="31" cy="31" r="19"/></svg>
        <span class="gl-orbit o1"><i></i></span><span class="gl-orbit o2"><i></i></span>
        <span class="gl-core"><svg viewBox="0 0 62 62"><circle cx="31" cy="31" r="10.5"/><path d="M31 13.5v7M31 41.5v7M13.5 31h7M41.5 31h7"/><circle class="dot" cx="31" cy="31" r="3.2"/></svg></span></div>`;
    const centerIn = (el, host) => {
        let x = el.offsetWidth / 2, y = el.offsetHeight / 2, n = el;
        while (n && n !== host) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
        return { x, y };
    };
    const PATH = 'M 40 178 C 190 178 215 36 372 44 C 528 52 560 188 700 164 C 812 144 834 62 930 72';
    const VBW = 1000, VBH = 245;

    M.timeline = (host, opts = {}) => {
        let key = 'esports', token = 0, ambientFn = null, seen = false, mode = '';
        let all = [], offset = 0, expanded = false, pagerSig = '';
        // curve state
        let Wc = 4, kx = 1, ky = 1, H = 0, w = 0, labW = 200, labA = 14, len = 0, path = null, P0, T0, P1, T1, stemBase = 1;
        let els = { pts: [], stems: [], labs: [] };
        let tbl = [];                      // curve sampled once per layout, so a dot can be placed at any x
        let ox = 0;                        // the curve's left offset, so it can start and end exactly over the outer cards' centres
        const STEM_GAP = 16;               // empty space between a stem's end and the top of its card
        // slider state: pos = index of the left-most visible milestone (fractional while scrubbing)
        let pos = 0, vel = 0, target = 0, raf = 0, last = 0, dragging = false, lastRound = -1, slider = null;
        const labMemo = { key: '', h: 0 };
        const pager = opts.pager;
        const curveOK = () => host.clientWidth >= 840;
        const perPage = () => 4;   // max 4 milestones per page, on every screen size
        const maxPos = () => Math.max(0, all.length - Wc);
        const span = () => Math.max(1, Wc - 1);

        const text = (it) => `<div class="tl-text"><small>${it.tag}</small><h3>${it.title}</h3><p>${it.desc}</p><time${it.date ? '' : ' class="dest"'}>${it.date || 'Destination'}</time></div>`;
        const mark = (goal) => `<div class="tl-mark">${goal ? goalHTML() : '<span class="tn"><i></i></span>'}</div>`;
        const norm = (x, y) => { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; };

        /* ---------- render ---------- */
        const render = () => {
            token++; ambientFn = null; cancelAnimationFrame(raf); raf = 0; vel = 0; dragging = false;   // a re-render cancels anything running
            vio?.disconnect(); vio = null;
            all = [...DATA[key].items, DATA[key].goal];
            mode = curveOK() ? 'curve' : 'v';
            host.classList.remove('tl-h', 'tl-v', 'tl-curve', 'is-dormant', 'tl-pre');
            host.classList.add('tl', `tl-${mode}`);
            if (mode === 'curve') {
                Wc = Math.min(perPage(), all.length);
                host.innerHTML = `<svg class="tl-svg" viewBox="0 0 ${VBW} ${VBH}" preserveAspectRatio="none" aria-hidden="true">
                    <path class="tl-path-glow" d="${PATH}"/><path class="tl-path" d="${PATH}"/></svg>
                    ${all.map((it, i) => `<div class="tl-pt" data-i="${i}">${mark(i === all.length - 1)}</div>`).join('')}
                    ${all.map(() => '<i class="tl-stem" aria-hidden="true"></i>').join('')}
                    ${all.map((it, i) => `<div class="tl-lab" data-i="${i}">${text(it)}</div>`).join('')}`;
                layoutCurve();
                pos = target = maxPos();            // open on the newest milestones + the goal
                update(pos);
            } else {
                const keep = expanded || all.length <= 6 ? all.length : 5;
                offset = all.length - keep;
                const view = all.slice(offset), isGoal = (i) => offset + i === all.length - 1;
                host.style.removeProperty('height');
                if (!M.calm()) host.classList.add('tl-pre');      // tiles start hidden, so nothing shows and then vanishes before the reveal
                host.innerHTML = `${offset > 0 ? `<button type="button" class="tl-earlier"><span>Show ${offset} earlier milestone${offset > 1 ? 's' : ''}</span><i class="arr"></i></button>` : ''}
                    <ol class="tl-items" style="--n:${view.length}">${view.map((it, i) => `<li class="tl-item${isGoal(i) ? ' is-goal' : ''}">${mark(isGoal(i))}${text(it)}</li>`).join('')}</ol>`;
                host.querySelector('.tl-earlier')?.addEventListener('click', () => {
                    expanded = true; render(); lightAll();
                    [...host.querySelectorAll('.tl-item')].slice(0, offset).forEach((li, i) => M.enter(li, { delay: i * 45, y: 14, dur: 600 }));
                });
            }
            host.querySelectorAll('.tn').forEach((n) => n.addEventListener('pointerenter', () => M.pop(n, { a: 0.28, t: 0.7 })));
            host.querySelectorAll('.gl').forEach((g) => g.addEventListener('pointerenter', () => M.pop(g.querySelector('.gl-core'), { a: -0.16, t: 0.8 })));
            ensurePager();
        };

        /* ---------- the curve: every milestone lives on it; `pos` decides which ones are in view ---------- */
        function layoutCurve() {
            path = host.querySelector('.tl-path'); len = path.getTotalLength();
            w = host.clientWidth; ky = Math.min(w / VBW, 1.4); H = VBH * ky;   // wider screens stretch the curve sideways more than upwards
            P0 = path.getPointAtLength(0); const a = path.getPointAtLength(2); T0 = norm(a.x - P0.x, a.y - P0.y);
            P1 = path.getPointAtLength(len); const b = path.getPointAtLength(len - 2); T1 = norm(P1.x - b.x, P1.y - b.y);
            tbl = Array.from({ length: 601 }, (_, k) => { const L = (len * k) / 600, p = path.getPointAtLength(L); return { L, x: p.x, y: p.y }; });
            // cards fill the row edge to edge with the same margin on both sides; the curve is stretched and shifted so
            // it starts over the first card's centre and ends (the goal) over the last card's centre -- every stem
            // drops onto the middle of its own card, and the left and right edges come out identical
            const cap = w >= 2300 ? 340 : w >= 1560 ? 300 : w >= 1200 ? 270 : 240, D = P1.x - P0.x;
            labA = 0;
            labW = Math.max(130, Math.min(cap, (w - 12 * (Wc - 1)) / Wc));
            kx = (w - labW) / D;
            ox = labW / 2 - P0.x * kx;
            const svg = host.querySelector('.tl-svg'); svg.style.height = `${H}px`; svg.style.width = `${(VBW * kx).toFixed(1)}px`; svg.style.left = `${ox.toFixed(1)}px`;
            els = { pts: [...host.querySelectorAll('.tl-pt')], stems: [...host.querySelectorAll('.tl-stem')], labs: [...host.querySelectorAll('.tl-lab')] };
            els.labs.forEach((l) => { l.style.width = `${labW}px`; l.style.top = `${H + 8}px`; l.style.height = ''; });
            // tallest label of ALL milestones -- and never shorter than the tallest seen at this width on EITHER timeline
            // (Esports / Channel), so switching never changes the page's length and the view never gets pulled up
            const widthKey = `${w}|${Wc}`;
            if (labMemo.key !== widthKey) { labMemo.key = widthKey; labMemo.h = 0; }
            const maxH = labMemo.h = Math.max(labMemo.h, ...els.labs.map((l) => l.offsetHeight));
            els.labs.forEach((l) => { l.style.height = `${maxH}px`; });            // every tile gets that same height, so the row stays even
            host.style.height = `${H + 8 + maxH + 14}px`;
            els.pts.forEach((p) => { p._h = false; }); els.labs.forEach((l) => { l._h = false; });
        }
        const atX = (px) => {                      // the curve's point at a given x (the path only ever moves rightwards)
            let lo = 0, hi = tbl.length - 1;
            while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tbl[m].x < px) lo = m; else hi = m; }
            const A = tbl[lo], B = tbl[hi], f = clamp((px - A.x) / ((B.x - A.x) || 1), 0, 1);
            return { y: lerp(A.y, B.y, f), L: lerp(A.L, B.L, f) };
        };
        const xyAt = (t) => {                      // position on the curve; extends along the end tangents so milestones can slide in and out
            const px = P0.x + (P1.x - P0.x) * t; let y;
            if (px < P0.x) y = P0.y + (T0.y * (px - P0.x)) / T0.x;
            else if (px > P1.x) y = P1.y + (T1.y * (px - P1.x)) / T1.x;
            else y = atX(px).y;
            return { x: ox + px * kx, y: y * ky };
        };
        const routeOn = (l0, l1) => M.routePath(path, l0, l1, kx, ky).map((q) => ({ x: q.x + ox, y: q.y }));   // a stretch of the curve in screen space
        const lenAt = (t) => atX(clamp(P0.x + (P1.x - P0.x) * t, P0.x, P1.x)).L;   // where that dot sits along the path (for the droplet's route)
        const fadeOf = (t) => clamp(1 - Math.max(-t, t - 1) / Math.min(0.2, 0.8 / span()), 0, 1);   // the fade distance shrinks with the spacing, so a neighbour outside the window is fully hidden at rest
        function update(p) {
            const sp = span();
            for (let i = 0; i < all.length; i++) {
                const t = (i - p) / sp, o = fadeOf(t), pt = els.pts[i], st = els.stems[i], lb = els.labs[i];
                if (o <= 0.001) { if (!pt._h) { pt.style.visibility = st.style.visibility = lb.style.visibility = 'hidden'; pt._h = true; } continue; }
                if (pt._h) { pt.style.visibility = st.style.visibility = lb.style.visibility = 'visible'; pt._h = false; }
                const { x, y } = xyAt(t), left = labA + (w - labW - labA) * t, stemH = Math.max(0, H + 8 - STEM_GAP - (y + 22));   // stem stops short of the card, so it never touches the title
                pt.style.transform = `translate3d(${(x - 31).toFixed(1)}px,${(y - 31).toFixed(1)}px,0)`;
                st.style.height = `${stemH.toFixed(1)}px`;   // real height (not scaled), so the dots keep the same size and spacing on every stem
                st.style.transform = `translate3d(${x.toFixed(1)}px,${(y + 22).toFixed(1)}px,0)`;
                lb.style.transform = `translate3d(${left.toFixed(1)}px,0,0)`;
                pt.style.opacity = st.style.opacity = lb.style.opacity = o.toFixed(3);
            }
        }

        // the droplet lands on the goal: the crosshair flicks like an aim shot and locks on, then the rings and orbiters shoot out
        const aimShot = (gl, c) => {
            if (M.calm()) { gl.classList.add('revealed'); return; }
            gl.querySelector('.gl-core').animate([
                { transform: 'rotate(0deg) scale(1)', offset: 0 },
                { transform: 'rotate(-58deg) scale(1.3)', offset: 0.2 },       // wind-up, zooms out
                { transform: 'rotate(12deg) scale(0.74)', offset: 0.5 },        // snap + lock-on: the crosshair tightens
                { transform: 'rotate(-4deg) scale(1.08)', offset: 0.72 },
                { transform: 'rotate(0deg) scale(1)', offset: 1 },
            ], { duration: 820, easing: 'cubic-bezier(0.3,0.8,0.4,1)' });
            setTimeout(() => {
                gl.classList.add('revealed');
                M.ripple(host, c, { size: 190, ms: 1000 });
                gl.querySelectorAll('.gl-rings circle').forEach((ring, i) => ring.animate([
                    { opacity: 0, transform: 'scale(0.5)', offset: 0 }, { opacity: 1, transform: 'scale(1.07)', offset: 0.65 }, { opacity: 1, transform: 'scale(1)', offset: 1 },
                ], { duration: 760, delay: i * 110, easing: 'cubic-bezier(0.2,0.9,0.3,1)', fill: 'backwards' }));
                gl.querySelectorAll('.gl-orbit i').forEach((dot, i) => {
                    const R = i === 0 ? 27 : 19;
                    dot.animate([
                        { transform: `translateY(${R}px) scale(0.15)`, opacity: 0, offset: 0 },
                        { transform: `translateY(${-R * 0.1}px) scale(1.55)`, opacity: 1, offset: 0.6 },
                        { transform: 'translateY(0) scale(1)', opacity: 1, offset: 1 },
                    ], { duration: 820, delay: 60 + i * 150, easing: 'cubic-bezier(0.25,0.9,0.35,1)', fill: 'backwards' });
                });
            }, 330);
        };

        const nodes = () => [...host.querySelectorAll('.tl-mark')];
        const texts = () => [...host.querySelectorAll('.tl-text')];
        const lightAll = (keepGoalReveal) => { if (!keepGoalReveal) host.querySelectorAll('.gl').forEach((g) => g.classList.add('revealed')); nodes().forEach((m) => m.classList.add('on')); texts().forEach((t) => t.style.removeProperty('opacity')); host.querySelectorAll('.tl-item').forEach((li) => li.classList.add('in')); host.classList.remove('is-dormant', 'tl-pre'); };

        /* ---------- phones: piano reveal -- each tile plays in as it scrolls into view, one after another ---------- */
        let vio = null;
        const piano = (my) => {
            const items = [...host.querySelectorAll('.tl-item')];
            host.classList.add('tl-pre');
            items.forEach((li) => { li.classList.remove('in'); li.querySelector('.tl-mark')?.classList.remove('on'); });
            host.querySelectorAll('.gl').forEach((g) => g.classList.remove('revealed'));
            texts().forEach((t) => t.style.removeProperty('opacity'));
            const queued = new Set(), queue = [];
            let busy = false, done = 0;
            const reveal = (li) => {
                li.classList.add('in');
                const m = li.querySelector('.tl-mark'); m.classList.add('on');
                const c = centerIn(m, host), goal = m.querySelector('.gl');
                M.ripple(host, c, { size: goal ? 140 : 70 });
                if (goal) aimShot(goal, c); else M.pop(m.querySelector('.tn'), { a: -0.45, t: 0.9 });
                if (++done === items.length) {
                    vio?.disconnect(); vio = null;
                    setTimeout(() => { if (my === token) { host.classList.remove('tl-pre'); startAmbient(false, () => nodes().map((n) => centerIn(n, host))); } }, 800);
                }
            };
            const pump = () => {
                if (busy || my !== token) return;
                const li = queue.shift(); if (!li) return;
                busy = true; reveal(li);
                setTimeout(() => { busy = false; pump(); }, 130);
            };
            vio?.disconnect();
            vio = new IntersectionObserver((es) => {
                es.forEach((e) => {
                    if (!e.isIntersecting) return;
                    // a tile coming in also brings any tile above it that was scrolled past too quickly -- always in order
                    const k = items.indexOf(e.target);
                    for (let j = 0; j <= k; j++) if (!queued.has(items[j])) { queued.add(items[j]); queue.push(items[j]); vio?.unobserve(items[j]); }
                });
                pump();
            }, { rootMargin: '0px 0px -10% 0px', threshold: 0.35 });
            items.forEach((li) => vio.observe(li));
        };

        // an idle droplet landing on the goal: a small "receive" -- the rings absorb (compress), rebound just past rest and
        // settle, the centre dot gives a tiny pop. Cause and effect, but much smaller than the first droplet's lock-on.
        const goalReceive = (gl) => {
            const rings = gl.querySelector('.gl-rings'), core = gl.querySelector('.gl-core');
            const k = M.soft() ? 0.6 : 1, s = (v) => (1 + (v - 1) * k).toFixed(3);
            rings?.animate([{ transform: 'scale(1)' }, { transform: `scale(${s(0.92)})`, offset: 0.22, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: `scale(${s(1.05)})`, offset: 0.55, easing: 'cubic-bezier(.4,0,.3,1)' }, { transform: `scale(${s(0.99)})`, offset: 0.8 }, { transform: 'scale(1)' }], { duration: 720, easing: 'linear' });
            core?.animate([{ transform: 'scale(1)' }, { transform: `scale(${s(1.12)})`, offset: 0.3, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: 'scale(1)' }], { duration: 520, easing: 'ease-out' });
        };
        const startAmbient = (curve, getPts) => {
            ambientFn = () => {
                if (!M.full || !host.isConnected || dragging || raf) return;
                const pts = getPts();
                const route = curve ? routeOn(0, len) : M.routeLine(pts[0], pts[pts.length - 1]);
                M.drop(host, route, { small: true, pre: 60, dur: 1900, onImpact: () => { const gl = host.querySelector('.gl'); if (gl && (!curve || pos >= maxPos() - 0.05)) { M.ripple(host, pts[pts.length - 1], { size: 110, ms: 900 }); goalReceive(gl); } } });
            };
        };
        // PLAY: the idle droplet takes its turn on the shared idle clock (only while the timeline is on screen)
        M.idle.add('timeline', () => ambientFn?.(), () => !!ambientFn && !dragging && !raf && M.onScreen(host, 0.4), 5200, 2900);

        /* ---------- the droplets: fall from node to node, each lights up on impact (as before) ---------- */
        const play = async () => {
            const my = ++token;
            ambientFn = null;
            if (M.calm()) { lightAll(); return; }
            if (mode === 'v') { piano(my); return; }
            const curve = mode === 'curve';
            host.classList.add('is-dormant');
            host.querySelectorAll('.gl').forEach((g) => g.classList.remove('revealed'));
            nodes().forEach((m) => m.classList.remove('on'));
            texts().forEach((t) => { t.style.opacity = '0'; });
            await wait(260); if (my !== token) return;
            let vis, ms, pts, Ls = [];
            if (curve) {
                const sp = span();
                vis = all.map((_, i) => i).filter((i) => fadeOf((i - pos) / sp) > 0.5);
                ms = vis.map((i) => els.pts[i].querySelector('.tl-mark'));
                Ls = vis.map((i) => lenAt((i - pos) / sp));
                pts = vis.map((i) => xyAt((i - pos) / sp));
            } else {
                vis = nodes().map((_, i) => i); ms = nodes(); pts = ms.map((m) => centerIn(m, host));
            }
            const ts = vis.map((i) => host.querySelectorAll('.tl-text')[i]);
            const start = { x: pts[0].x, y: pts[0].y - (curve ? 110 : 90) };
            for (let i = 0; i < pts.length; i++) {
                if (my !== token) return;
                const from = i === 0 ? start : pts[i - 1];
                const route = curve && i > 0 ? routeOn(Ls[i - 1], Ls[i]) : M.routeLine(from, pts[i]);
                await M.drop(host, route, {
                    onImpact: () => {
                        if (my !== token) return;
                        ms[i].classList.add('on');
                        const goal = ms[i].querySelector('.gl');
                        M.ripple(host, pts[i], { size: goal ? 150 : 76 });
                        if (goal) aimShot(goal, pts[i]);
                        else M.pop(ms[i].querySelector('.tn'), { a: -0.45, t: 0.9 });
                        M.enter(ts[i], { y: 16, dur: 720 });
                    },
                });
            }
            if (my !== token) return;
            lightAll(true);   // the goal reveals itself through the aim shot
            startAmbient(curve, () => pts);
        };

        /* ---------- slider ---------- */
        const buildPager = () => {
            pager.innerHTML = `<div class="ts" style="--n:${all.length}">
                <div class="ts-track" role="slider" tabindex="0" aria-label="Scrub through milestones" aria-valuemin="1" aria-valuemax="${maxPos() + 1}" aria-valuenow="${maxPos() + 1}">
                    <span class="ts-thumb" aria-hidden="true"></span>${all.map((it, i) => i === all.length - 1 ? `<span class="ts-dot is-goal" title="${esc(it.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.6"/><path d="M12 2.6v4M12 17.4v4M2.6 12h4M17.4 12h4"/><circle class="dot" cx="12" cy="12" r="1.9"/></svg></span>` : `<span class="ts-dot" title="${esc(it.title)}"></span>`).join('')}</div>
                <span class="ts-count"></span></div>`;
            const track = pager.querySelector('.ts-track');
            let grab = 0, rect = null;
            const toPos = (clientX) => {
                const px = clientX - rect.left - grab;
                return clamp((px - slider.c0) / slider.s - (Wc - 1) / 2, 0, maxPos());
            };
            track.addEventListener('pointerdown', (e) => {
                if (!slider) return;
                track.setPointerCapture(e.pointerId);
                rect = track.getBoundingClientRect();
                const px = e.clientX - rect.left, centre = slider.c0 + (pos + (Wc - 1) / 2) * slider.s;
                grab = e.target.closest('.ts-thumb') ? px - centre : 0;      // grab the handle where you touched it
                dragging = true; track.classList.add('is-drag');
                setTarget(toPos(e.clientX), true);
                track.focus({ preventScroll: true });
                track.classList.add('ptr');          // focused by a click/tap, not the keyboard (keeps the dimmed look once you let go)
            });
            track.addEventListener('keydown', () => track.classList.remove('ptr'));
            track.addEventListener('pointermove', (e) => { if (dragging && rect) setTarget(toPos(e.clientX), true); });
            const release = () => { if (!dragging) return; dragging = false; track.classList.remove('is-drag'); setTarget(Math.round(target)); };
            track.addEventListener('pointerup', release);
            track.addEventListener('pointercancel', release);
            track.addEventListener('keydown', (e) => {
                const r = Math.round(target), map = { ArrowLeft: r - 1, ArrowDown: r - 1, ArrowRight: r + 1, ArrowUp: r + 1, PageDown: r - Wc, PageUp: r + Wc, Home: 0, End: maxPos() };
                if (e.key in map) { e.preventDefault(); setTarget(clamp(map[e.key], 0, maxPos())); }
            });
        };
        const measureSlider = () => {
            if (!pager || pager.hidden) { slider = null; return; }
            const track = pager.querySelector('.ts-track'), thumb = pager.querySelector('.ts-thumb'), dots = [...pager.querySelectorAll('.ts-dot')];
            if (!dots.length) { slider = null; return; }
            const d0 = dots[0], dN = dots[dots.length - 1], pad = 9;
            slider = { track, thumb, dots, count: pager.querySelector('.ts-count'), c0: d0.offsetLeft + d0.offsetWidth / 2, s: (dN.offsetLeft - d0.offsetLeft) / Math.max(1, dots.length - 1), dw: d0.offsetWidth, pad };
            thumb.style.width = `${(Wc - 1) * slider.s + slider.dw + 2 * pad}px`;
        };
        const syncSlider = (p, v, force) => {
            if (!slider) return;
            const x = slider.c0 - slider.dw / 2 - slider.pad + p * slider.s, sx = 1 + Math.min(Math.abs(v) * 0.035, 0.2);
            slider.thumb.style.transform = `translate3d(${x.toFixed(1)}px,0,0) scale(${sx.toFixed(3)},${(1 - (sx - 1) * 0.5).toFixed(3)})`;
            const r = Math.round(clamp(p, 0, maxPos()));
            if (r !== lastRound || force) {
                lastRound = r;
                slider.dots.forEach((d, i) => d.classList.toggle('in', i >= r && i < r + Wc));
                slider.count.textContent = `${r + 1}–${r + Wc} of ${all.length}`;
                slider.track.setAttribute('aria-valuenow', String(r + 1));
                slider.track.setAttribute('aria-valuetext', `Milestones ${r + 1} to ${r + Wc} of ${all.length}`);
            }
        };
        function ensurePager() {
            if (!pager) return;
            if (mode !== 'curve' || maxPos() <= 0) { pager.hidden = true; pager.innerHTML = ''; pagerSig = ''; slider = null; return; }
            pager.hidden = false;
            const sig = `${key}|${all.length}|${Wc}`;
            if (sig !== pagerSig) { pagerSig = sig; buildPager(); }
            requestAnimationFrame(() => { measureSlider(); syncSlider(pos, 0, true); });
        }

        /* ---------- motion: a spring drives `pos`, so the curve follows the handle and settles with a small bounce ---------- */
        const tick = (now) => {
            const dt = Math.min(Math.max((now - last) / 1000, 0), 0.04);
            last = now;
            const K = dragging ? 520 : 210, C = dragging ? 40 : 19.5;
            vel += (K * (target - pos) - C * vel) * dt;
            pos += vel * dt;
            update(pos); syncSlider(pos, vel);
            if (!dragging && Math.abs(target - pos) < 0.002 && Math.abs(vel) < 0.01) { pos = target; vel = 0; update(pos); syncSlider(pos, 0); raf = 0; return; }
            raf = requestAnimationFrame(tick);
        };
        const setTarget = (v, live) => {
            target = clamp(v, 0, maxPos());
            if (M.calm()) { pos = target; vel = 0; update(pos); syncSlider(pos, 0); return; }
            if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
        };

        // touch: drag the chart itself
        let tx = 0, t0 = 0, touching = false;
        host.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && mode === 'curve' && maxPos() > 0) { touching = true; tx = e.clientX; t0 = target; dragging = true; } });
        host.addEventListener('pointermove', (e) => { if (touching) setTarget(t0 - (e.clientX - tx) / ((w - labW - labA) / span()), true); });
        const endTouch = () => { if (!touching) return; touching = false; dragging = false; setTarget(Math.round(target)); };
        host.addEventListener('pointerup', endTouch); host.addEventListener('pointercancel', endTouch);

        // switching tabs: soft fade out, the card glides to its new height (and the slider fades in/out instead of popping), then the droplets play
        const switchTo = (nk) => {
            const swap = () => { key = nk; expanded = false; render(); };
            if (M.calm()) { swap(); lightAll(); return; }
            const card = host.closest('.c-journey');
            const soft = M.soft?.();
            // the card's height is LOCKED through the swap and then glides to the new height: the page never gets shorter
            // in one step (iPhone Safari clamped the scroll position at that instant and threw you up the page)
            const h0 = card ? card.getBoundingClientRect().height : 0;
            if (card) { card.getAnimations().forEach((a) => a.cancel()); card.style.height = `${h0}px`; card.style.overflow = 'clip'; }
            const pagerWasShown = pager && !pager.hidden;
            const outMs = soft ? 240 : 220;
            const out = soft ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(6px)' }];
            if (pagerWasShown) pager.animate([{ opacity: 1 }, { opacity: 0 }], { duration: outMs, easing: 'ease-in', fill: 'forwards' });
            host.animate(out, { duration: outMs, easing: soft ? 'ease-in' : 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).onfinish = (e) => {
                swap();
                e.target.cancel();
                pager?.getAnimations().forEach((a) => a.cancel());
                if (card) {
                    // measure the new height only once the new timeline has fully laid itself out (the desktop curve
                    // finishes a frame later) -- measuring too early glided the card too short, the page shrank and
                    // the browser pulled the view up. The card stays locked at its old height until then.
                    requestAnimationFrame(() => requestAnimationFrame(() => {
                        if (!card.isConnected) return;
                        card.style.height = 'auto';
                        const h1 = card.getBoundingClientRect().height;
                        card.style.height = `${h0}px`;
                        if (Math.abs(h1 - h0) < 1) { card.style.height = ''; card.style.overflow = ''; return; }
                        const g = card.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: soft ? 560 : 460, easing: soft ? 'cubic-bezier(.4,0,.2,1)' : 'cubic-bezier(.3,.8,.3,1)', fill: 'forwards' });
                        g.onfinish = () => { card.style.height = ''; card.style.overflow = ''; g.cancel(); };
                    }));
                }
                const inn = soft ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }];
                host.animate(inn, { duration: soft ? 420 : 380, delay: 60, easing: 'cubic-bezier(0,0,.2,1)', fill: 'backwards' });
                if (pager && !pager.hidden) pager.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: pagerWasShown ? 60 : 200, easing: 'ease-out', fill: 'backwards' });
                play();
            };
        };

        render();
        if (opts.tabs) M.tabs(opts.tabs, switchTo);
        // the curve waits until 30% of it is on screen; the phone list starts as soon as it appears (each tile then waits for its own turn)
        new IntersectionObserver((es) => { const e = es[0]; if (!seen && e.isIntersecting && (mode === 'v' || e.intersectionRatio >= 0.3)) { seen = true; play(); } }, { threshold: [0, 0.01, 0.3] }).observe(host);
        let rt = 0, lastSig = `${curveOK()}|${perPage()}`;
        addEventListener('resize', () => {
            clearTimeout(rt);
            rt = setTimeout(() => {
                const sig = `${curveOK()}|${perPage()}`;
                if (sig !== lastSig) { lastSig = sig; render(); if (seen) lightAll(); }
                else if (mode === 'curve') { layoutCurve(); update(pos); requestAnimationFrame(() => { measureSlider(); syncSlider(pos, 0, true); }); }
            }, 120);
        });
        M.timelineRelayout = () => {
            clearTimeout(rt);
            const sig = `${curveOK()}|${perPage()}`;
            if (sig !== lastSig) { lastSig = sig; render(); if (seen) lightAll(); }
            else if (mode === 'curve') { layoutCurve(); update(pos); requestAnimationFrame(() => { measureSlider(); syncSlider(pos, 0, true); }); }
        };
        const prevHook = M.onMotionChange;
        M.onMotionChange = () => { prevHook?.(); if (M.calm()) { token++; ambientFn = null; lightAll(); } else play(); };

        return {};
    };
})();

/* ============================================================
   About page
   ============================================================ */
(() => {
    const M = window.Motion;
    M.reveal(document.querySelectorAll('.c-head, .c-frame, .c-tags, .c-body, .c-pill, .c-journey, .c-outro'), { stagger: 90, y: 24 });
    document.querySelectorAll('.c-tags li').forEach((t) => {
        t.addEventListener('pointerenter', () => M.pop(t, { a: 0.3, t: 0.6 }));
        t.addEventListener('pointerdown', () => { t.getAnimations().forEach((a) => a.cancel()); M.pop(t, { a: 0.3, t: 0.6 }); });   // a press plays the same exaggerated squash-pop, fresh from the start
    });
    M.timeline(document.getElementById('cTimeline'), { tabs: document.querySelector('#cJourney .ab-tabs'), pager: document.getElementById('cPager') });
    document.querySelector(`#cDays span[data-d="${new Date().getDay()}"]`)?.classList.add('today');
    document.querySelectorAll('#cDays span').forEach((d) => d.addEventListener('pointerenter', () => M.pop(d.querySelector('.mk'), { a: 0.22, t: 0.6 })));   // a small, calm nudge of the day's marker
})();

/* ============================================================
   sidebar nav + moon
   ============================================================ */
/* Sidebar nav + moon motion. Runs after the site's own script, so classes are already switched when we animate. */
(() => {
    const M = window.Motion;
    const nav = document.querySelector('.nav');
    const links = nav ? [...nav.querySelectorAll('.nav-link')] : [];

    /* ---------- nav: glass droplet glides between buttons, squeezes in flight, bounces on landing ---------- */
    if (nav && links.length) {
        const glass = document.createElement('span');
        glass.className = 'nav-glass';
        glass.setAttribute('aria-hidden', 'true');
        nav.prepend(glass);
        let cur = Math.max(0, links.findIndex((l) => l.classList.contains('active')));
        const phoneNav = window.matchMedia('(max-width: 980px)');   // phones + small tablets: the nav is a horizontal icon bar
        const place = (i, animate) => {
            const l = links[i];
            glass.style.height = `${l.offsetHeight}px`;
            if (phoneNav.matches) {
                glass.style.width = `${l.offsetWidth}px`; glass.style.top = `${l.offsetTop}px`;
                if (animate) M.playGlide(glass, l.offsetLeft, { vmax: 260 });
                else { glass._glide?.cancel(); glass.style.transform = `translate3d(${l.offsetLeft}px,0,0)`; }
                return;
            }
            glass.style.removeProperty('width'); glass.style.removeProperty('top');
            if (animate) M.playGlide(glass, l.offsetTop, { axis: 'y', q: 0.35, vmax: 220, amp: 2 });
            else { glass._glide?.cancel(); glass.style.transform = `translate3d(0,${l.offsetTop}px,0)`; }
        };
        place(cur, false);
        const sync = () => place(cur, false);
        addEventListener('resize', sync); addEventListener('load', sync); document.fonts?.ready.then(sync);

        // the incoming page's blocks bounce in (staggered), like the rest of the site
        const blocksOf = (sec) => {
            if (sec.querySelector('.c-wrap')) return [...sec.querySelectorAll('.c-head,.c-frame,.c-tags,.c-body,.c-pill,.c-journey,.c-outro')];
            const out = [];
            sec.querySelectorAll(':scope > .section-title, :scope > .settings-head, :scope > .panel:not([hidden])').forEach((el) => {
                if (el.classList.contains('panel')) {
                    const cards = el.querySelectorAll('.card'); if (cards.length) { cards.forEach((c) => out.push(c)); return; }
                    const groups = el.querySelectorAll('.settings-group'); if (groups.length) { groups.forEach((g) => out.push(g)); return; }
                }
                out.push(el);
            });
            return out;
        };
        const enterPage = (sec) => {
            if (sec.querySelector('.c-wrap')) { blocksOf(sec).forEach((el, i) => M.enter(el, { delay: Math.min(i * 34, 300), y: 20, dur: 560 })); return; }
            // Settings / Gear: heading + switch, then the panel rises in as one card, then its rows/cards cascade inside it
            const tops = [...sec.querySelectorAll(':scope > .section-title, :scope > .settings-head, :scope > .gear-head, :scope > .panel')].filter((el) => el.offsetParent !== null && !el.hidden);
            let t = 0;
            tops.forEach((el) => {
                const panel = el.classList.contains('panel');   // Settings and Gear panels enter exactly alike
                M.enter(el, { delay: t, y: panel ? 14 : 20, dur: panel ? 600 : 560 });
                if (el.classList.contains('panel')) M.enterPanel(el, { delay: t + 110 });
                t += 70;
            });
        };
        // opening /settings/ or /gear/ directly: play the same entrance instead of showing a flat, pre-made page
        const first = document.querySelector('.section.active');
        if (first && !first.querySelector('.c-wrap')) requestAnimationFrame(() => enterPage(first));
        // runs once the previous page has faded out and the new one is shown
        document.addEventListener('wave:page', (e) => { const sec = document.querySelector(`.section[data-section="${e.detail}"]`); if (sec) enterPage(sec); });

        links.forEach((l, i) => l.addEventListener('click', () => {
            const hover = l.matches(':hover') && !l.classList.contains('active') ? '' : '';
            if (i === cur) { M.pop(l, { a: -0.08, t: 0.5 }); return; }
            cur = i;
            place(i, true);
            M.pop(l, { a: -0.07, t: 0.6, base: hover });   // wide buttons: a light squash, so it doesn't fight the gliding highlight

        }));
    }

    /* ---------- moon: squash, wind-up, spin with overshoot, settle + a soft ripple ---------- */
    const moon = document.getElementById('themeToggle');
    if (moon) {
        moon.addEventListener('click', () => {
            if (M.calm()) return;
            // during the light/dark cross-fade the browser pauses drawing for a moment to take its "before" picture;
            // start the spin once the fade is running, so the fast first part of the turn isn't lost in that pause
            const vt = window.__themeVT;
            // fast double taps: only one spin per tap, never two stacked on each other
            const go = ++spinPending, run = () => { if (go === spinPending) spinMoon(); };
            if (vt) { vt.ready.then(run, run); setTimeout(run, 400); return; }   // safety net if a browser never settles `ready`
            spinMoon();
        });
        let spinAnim = null, spinPending = 0;
        const spinMoon = () => {
            spinPending = 0;
            try {
                const ico = moon.querySelector('.moon-spin');
                spinAnim?.cancel();
                spinAnim = ico.animate([
                    { transform: 'rotate(0deg) scale(1)', offset: 0 },
                    { transform: 'rotate(-22deg) scale(0.92)', offset: 0.18 },          // small wind-up
                    { transform: 'rotate(372deg) scale(1.05)', offset: 0.72 },          // gentle overshoot
                    { transform: 'rotate(360deg) scale(1)', offset: 1 },                // settles, no bounce
                ], { duration: 600, easing: 'cubic-bezier(0.45,0.05,0.25,1)' });
            } catch (_e) { /* very old browsers: the button squash above still plays */ }
            moon.querySelector('.moon-rip')?.remove();
            const size = 120, rip = document.createElement('i');
            rip.className = 'moon-rip'; rip.setAttribute('aria-hidden', 'true');
            rip.style.cssText = `width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px`;
            moon.appendChild(rip);   // inside the button: drawn once, on the button's own layer during the theme fade
            rip.animate([{ opacity: 0.4, transform: 'scale(0.45)' }, { opacity: 0, transform: 'scale(1)' }], { duration: 650, easing: 'cubic-bezier(0.25,0.6,0.3,1)' }).onfinish = () => rip.remove();
        };
    }
})();

/* ============================================================
   Settings game switcher
   ============================================================ */
// a switched list changes the page height: glide it from the old height instead of jumping (the jump made the page lurch)
function glideHeight(el, h0) {
    const h1 = el.getBoundingClientRect().height;
    if (Math.abs(h1 - h0) < 2) return;
    el._hg?.cancel();
    el._hg = el.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: 460, easing: 'cubic-bezier(.22,1,.36,1)' });
}

/* Settings: game switcher (tabs build themselves from the .game-pane blocks) + bouncy copy feedback. */
(() => {
    const M = window.Motion;
    const sec = document.querySelector('.section[data-section="settings"]');
    if (!sec) return;
    const panes = [...sec.querySelectorAll('.game-pane')];
    const tabs = sec.querySelector('#gameTabs');
    let api = null;

    if (tabs && panes.length > 1) {
        tabs.innerHTML = '<span class="ab-glass" aria-hidden="true"></span>' +
            panes.map((p, i) => `<button type="button" class="ab-tab${i ? '' : ' active'}" data-key="${p.dataset.game}" aria-label="${p.dataset.label}">${p.dataset.short}</button>`).join('');
        tabs.hidden = false;
        const swap = (key) => {
            const cur = panes.find((p) => !p.hidden), next = panes.find((p) => p.dataset.game === key);
            if (!next || cur === next) return;
            const show = () => {
                const h0 = sec.getBoundingClientRect().height;
                cur.hidden = true; next.hidden = false;
                if (M.calm()) return;
                glideHeight(sec, h0);
                M.enter(next, { y: 14, dur: 520 });
                M.enterPanel(next, { delay: 70 });
            };
            if (M.calm()) { show(); return; }
            cur.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(8px)' }], { duration: 130, easing: 'ease-in' }).onfinish = show;
        };
        api = M.tabs(tabs, swap);
        // the Settings page is hidden at load, so measure the droplet again when the page is shown
        document.addEventListener('wave:page', (e) => { if (e.detail === 'settings') requestAnimationFrame(() => api.sync()); });
    } else if (tabs) {
        tabs.hidden = true;   // one game: no switcher needed
    }

    // copying a value: the value squashes and springs back
    // (with a mouse the value sits 4px right while hovered -- the squash plays from there, so it doesn't snap at the end)
    const mouse = matchMedia('(hover: hover)');
    sec.querySelectorAll('.settings-row').forEach((row) => row.addEventListener('click', () =>
        M.pop(row.querySelector('strong'), { a: -0.3, t: 0.7, base: mouse.matches && row.matches(':hover') ? 'translateX(4px)' : '' })));
})();


/* ============================================================
   Gear: Setup / PC switch (phones + tablets only -- desktop shows both)
   ============================================================ */
(() => {
    const M = window.Motion;
    const sec = document.querySelector('.section[data-section="gear"]');
    const tabs = sec?.querySelector('#gearTabs');
    if (!M || !tabs) return;
    const parts = (key) => [...sec.querySelectorAll(`[data-gear="${key}"]`)];
    sec.querySelectorAll('[data-gear="pc"]').forEach((el) => el.classList.add('is-off'));
    let curKey = 'setup';
    const swap = (key) => {
        if (key === curKey) return;
        const out = sec.querySelector(`.panel[data-gear="${curKey}"]`), prev = curKey;
        curKey = key;
        const show = () => {
            const h0 = sec.getBoundingClientRect().height;
            parts(prev).forEach((el) => el.classList.add('is-off'));
            parts(key).forEach((el) => el.classList.remove('is-off'));
            if (M.calm()) return;
            glideHeight(sec, h0);
            const panel = sec.querySelector(`.panel[data-gear="${key}"]`);
            M.enter(panel, { y: 12, dur: 560, calm: true });
            M.enterPanel(panel, { delay: 70 });
        };
        if (M.calm() || !out) { show(); return; }
        out.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(8px)' }], { duration: 130, easing: 'ease-in' }).onfinish = show;
    };
    const api = M.tabs(tabs, swap);
    // the Gear page can be hidden at load, so measure the droplet again when it is shown
    document.addEventListener('wave:page', (e) => { if (e.detail === 'gear') requestAnimationFrame(() => api?.sync?.()); });
})();


/* ============================================================
   Stat icons' personalities: crosshair recoil kick + pin hop on hover / tap, and an occasional unprompted one
   ============================================================ */
(() => {
    const M = window.Motion;
    const xh = document.querySelector('.c-xh'), loc = document.querySelector('.c-loc');
    if (!M || !xh || !loc) return;
    const play = (el, cls) => {
        if (M.calm() || el.classList.contains(cls)) return;
        el.classList.add(cls);
        setTimeout(() => el.classList.remove(cls), 1250);
    };
    const kick = () => play(xh, 'kick'), hop = () => play(loc, 'hop');
    const faceit = xh.closest('.c-stat'), where = loc.closest('.c-stat');
    const mouse = matchMedia('(hover: hover)');
    faceit?.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' || mouse.matches) kick(); });
    where?.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hop(); });
    where?.addEventListener('click', hop);
    // idle: usually the calm shared nudge (crosshair, then the pin 0.35s later); now and then one of them acts up instead
    const nudge = () => {
        [xh, loc].forEach((el, i) => setTimeout(() => { el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); setTimeout(() => el.classList.remove('nudge'), 950); }, i * 350));
    };
    M.idle.add('stats', () => (Math.random() < 0.25 ? (Math.random() < 0.5 ? kick : hop)() : nudge()), () => M.onScreen(xh.closest('.c-stats'), 0.6), 5000, 1300);
})();


/* ============================================================
   Easter egg: you've been on the CT side all along.
   Press and hold any card for 3.2s (the real C4 plant time) -> the bomb arms, beeps faster and faster, explodes,
   and the site turns T side (orange). Hold a card again on T side to defuse back to CT.
   Tension only starts after a short moment, so ordinary clicks and taps are never affected.
   ============================================================ */
(() => {
    const M = window.Motion || { calm: () => false, soft: () => false };
    const root = document.documentElement;
    // anything calm enough to hold: cards, switches, menu buttons, headings, text blocks (closest one wins)
    const SEL = '.identity-badge,.ab-tabs,.nav-link,.socials,.c-pill,.c-frame,.c-tags li,.c-head,.c-body,.c-outro,.c-journey,.settings-group,.card,.section-title,.settings-head,.gear-head,.panel';
    const SKIP = '.tl-pager,input,select,textarea,#themeToggle';
    const JOLT = '.identity-badge,.nav,.socials,.c-head,.c-frame,.c-tags,.c-body,.c-pill,.c-journey,.c-outro,.section-title,.settings-head,.gear-head,.settings-group,.card';
    const ARM = 450, PLANT = 3200;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const ease = (t) => t * t * (3 - 2 * t);
    const now = () => performance.now();

    /* ---------- side (theme) ---------- */
    const img = document.querySelector('.profile-img');
    // full addresses, resolved once at load: switching pages changes the URL (/settings/, /gear/), and a relative
    // "profile.jpg" set later would then point into that folder and break
    const CT_SRC = img?.src || '', T_SRC = CT_SRC ? new URL('profile_t.jpg?v=2', CT_SRC).href : '';
    const store = (v) => { try { v === undefined ? 0 : v ? sessionStorage.setItem('wave-side', v) : sessionStorage.removeItem('wave-side'); return sessionStorage.getItem('wave-side'); } catch (e) { return null; } };
    const isT = () => root.classList.contains('t-side');
    const setSide = (t) => {
        root.classList.toggle('t-side', t); store(t ? 't' : '');
        if (!img || !T_SRC) return;
        const want = t ? T_SRC : CT_SRC;
        if (img.src === want) return;
        // swap only once the new picture is ready, so the card never shows a broken or empty image
        const pre = new Image();
        pre.onload = () => { if (root.classList.contains('t-side') === t) img.src = want; };
        pre.onerror = () => { if (!t) img.src = CT_SRC; };
        pre.src = want;
        if (pre.complete && pre.naturalWidth) img.src = want;
    };
    if (store() === 't') setSide(true);
    const preload = () => { if (T_SRC && !preload.done) { preload.done = 1; const i = new Image(); i.src = T_SRC; } };

    /* ---------- sound (synthesised, no files) ---------- */
    let ac = null, out = null, nb = null;
    const audio = () => {
        try {
            if (!ac) {
                const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
                ac = new C();
                const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 6;
                out = ac.createGain(); out.gain.value = 0.7; out.connect(comp); comp.connect(ac.destination);
                const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0); // iOS unlock
            }
            if (ac.state === 'suspended') ac.resume().catch(() => {});
        } catch (e) { return null; }
        return ac;
    };
    // touch presses don't unlock audio on pointerdown, so unlock on the first ordinary tap / click / key anywhere
    ['pointerup', 'keydown'].forEach((ev) => addEventListener(ev, () => audio(), { capture: true, passive: true }));
    const noise = () => { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate * 2.6, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return nb; };
    const env = (g, t, v, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
    const beep = (at = 0, d = 0.07, v = 0.22, f = 2650) => {
        const a = audio(); if (!a) return; const t = a.currentTime + at;
        [['sine', v], ['square', v * 0.12]].forEach(([type, vol]) => {
            const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f;
            g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.setValueAtTime(vol, t + d - 0.012); g.gain.linearRampToValueAtTime(0, t + d);
            o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02);
        });
    };
    const boom = () => {
        const a = audio(); if (!a) return; const t = a.currentTime;
        const n = a.createBufferSource(); n.buffer = noise();
        const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(80, t + 2.3);
        const g = a.createGain(); env(g, t, 1.3, 0.01, 2.4); n.connect(lp).connect(g).connect(out); n.start(t); n.stop(t + 2.6);
        const c = a.createBufferSource(); c.buffer = noise();
        const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
        const cg = a.createGain(); env(cg, t, 0.8, 0.003, 0.28); c.connect(hp).connect(cg).connect(out); c.start(t, 0.7); c.stop(t + 0.4);
        const o = a.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.9);
        const og = a.createGain(); env(og, t, 1.4, 0.008, 1.2); o.connect(og).connect(out); o.start(t); o.stop(t + 1.3);
    };
    const tick = () => { // defuse kit: a small mechanical click
        const a = audio(); if (!a) return; const t = a.currentTime;
        const c = a.createBufferSource(); c.buffer = noise(); const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400 + Math.random() * 900; bp.Q.value = 6;
        const g = a.createGain(); env(g, t, 0.5, 0.002, 0.04); c.connect(bp).connect(g).connect(out); c.start(t, Math.random()); c.stop(t + 0.06);
    };
    const chime = () => { // defused: two clean rising notes
        const a = audio(); if (!a) return; const t = a.currentTime;
        [[880, 0], [1320, 0.11]].forEach(([f, at]) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f; env(g, t + at, 0.22, 0.01, 0.5); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + 0.6); });
    };

    /* ---------- visuals ---------- */
    let fx = null, ring = null, led = null;
    const layer = (df) => {
        if (!fx) { fx = document.createElement('div'); fx.className = 'bomb-fx'; fx.setAttribute('aria-hidden', 'true'); fx.innerHTML = '<i class="bf-vig"></i><i class="bf-flash"></i>'; document.body.append(fx); }
        fx.classList.toggle('df', !!df); return fx;
    };
    const vig = () => fx.firstChild, flash = () => fx.lastChild;
    const makeRing = (x, y, df) => {
        ring?.remove(); ring = document.createElement('div'); ring.className = 'c4' + (df ? ' df' : ''); ring.setAttribute('aria-hidden', 'true');
        ring.innerHTML = '<b></b>'; led = ring.firstChild; ring.style.translate = `${x}px ${y}px`; document.body.append(ring);
        ring.animate([{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], { duration: 260, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'forwards' });
    };
    const blink = (ms = 70) => { if (!led) return; led.classList.add('on'); const l = led; setTimeout(() => l.classList.remove('on'), ms); };
    let shakeEls = [];
    const setShake = (x, y) => { const v = x || y ? `${x.toFixed(2)}px ${y.toFixed(2)}px` : ''; shakeEls.forEach((el) => { el.style.translate = v; }); };
    const wobble = (t, amp, ph) => [amp * (Math.sin(t * 0.047 + ph) * 0.6 + Math.sin(t * 0.083 + ph * 2) * 0.4), amp * (Math.sin(t * 0.061 + ph * 3) * 0.6 + Math.sin(t * 0.097 + ph) * 0.4)];
    const banner = (ct) => {
        document.querySelector('.round-end')?.remove();
        const b = document.createElement('div'); b.className = 'round-end' + (ct ? ' ct' : ''); b.setAttribute('role', 'status');
        b.innerHTML = ct ? '<small>Bomb has been defused</small><b>Counter-Terrorists win</b>' : '<small>Bomb has exploded</small><b>Terrorists win</b>';
        document.body.append(b);
        const calm = M.calm();
        b.animate([{ opacity: 0, transform: `translateY(${calm ? 0 : -14}px)` }, { opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' });
        setTimeout(() => { b.animate([{ opacity: 1 }, { opacity: 0, transform: `translateY(${calm ? 0 : -8}px)` }], { duration: 600, easing: 'ease-in', fill: 'forwards' }).onfinish = () => b.remove(); }, 3000);
    };
    const shock = (x, y, df) => {
        if (M.calm()) return;
        const s = document.createElement('div'); s.className = 'shock' + (df ? ' df' : ''); s.style.translate = `${x}px ${y}px`; document.body.append(s);
        const k = Math.hypot(innerWidth, innerHeight) / 20 * (df ? 0.6 : 1.1);
        s.animate([{ scale: 0.4, opacity: 1 }, { scale: k, opacity: 0 }], { duration: df ? 800 : 1000, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => s.remove();
    };
    const jolt = (x, y, strength) => { // every visible card gets knocked and settles, the nearest first
        if (M.calm()) return;
        document.querySelectorAll(JOLT).forEach((el) => {
            const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !r.width) return;
            const d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
            const f = clamp(1.25 - d / 1400, 0.35, 1) * strength, rot = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.1) * f;
            el.animate([{ rotate: '0deg', scale: 1 }, { rotate: rot + 'deg', scale: 1 - 0.035 * f, offset: 0.14 }, { rotate: -rot * 0.5 + 'deg', scale: 1 + 0.012 * f, offset: 0.38 }, { rotate: rot * 0.18 + 'deg', scale: 1 - 0.003 * f, offset: 0.66 }, { rotate: '0deg', scale: 1 }],
                { duration: 1100, delay: Math.min(d / 2.4, 280), easing: 'cubic-bezier(.25,.6,.35,1)' });
        });
    };

    /* ---------- the hold ---------- */
    let hold = null, busy = false, swallowUntil = 0;
    // only the click that ends a hold is swallowed (pointerup sets swallowUntil); the site stays fully clickable during the boom
    addEventListener('click', (e) => { if (now() < swallowUntil) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    addEventListener('contextmenu', (e) => { if (hold || busy) e.preventDefault(); }, true);
    addEventListener('dragstart', (e) => { if (hold && now() - hold.t0 > ARM) e.preventDefault(); }, true);
    addEventListener('selectstart', (e) => { if (hold && (hold.touch || now() - hold.t0 > ARM)) e.preventDefault(); }, true);

    const ringPos = (h) => [h.x, h.y - (h.touch ? 56 : 0)];          // above the finger on touch screens
    document.addEventListener('pointerdown', (e) => {
        if (busy || hold || e.button !== 0 || !e.isPrimary) return;
        const el = e.target.closest?.(SEL); if (!el || e.target.closest(SKIP)) return;
        const touch = e.pointerType !== 'mouse';
        hold = { el, x: e.clientX, y: e.clientY, id: e.pointerId, t0: now(), touch, df: isT(), live: false, nextBeep: 0, ph: Math.random() * 6 };
        if (touch) root.classList.add('planting');
        audio(); preload();
        hold.raf = requestAnimationFrame(step);
    });
    addEventListener('pointermove', (e) => { if (hold && e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12) cancel(); }, { passive: true });
    // the finger / button that planted the bomb may still be down when it arms: swallow only ITS release click
    let armedId = null;
    addEventListener('pointerup', (e) => { if (hold && e.pointerId === hold.id) cancel(); if (armedId !== null && e.pointerId === armedId) { swallowUntil = now() + 450; armedId = null; } }, true);
    addEventListener('pointercancel', (e) => { if (hold && e.pointerId === hold.id) cancel(); }, true);
    addEventListener('blur', () => hold && cancel());
    document.addEventListener('visibilitychange', () => document.hidden && hold && cancel());

    function step() {
        const h = hold; if (!h) return;
        const t = now() - h.t0;
        if (t >= ARM && !h.live) {        // it's a hold, not a click: show the bomb
            h.live = true; root.classList.add('planting'); M.idle?.hush?.(6000);
            shakeEls = [...(document.querySelector('.sidebar')?.children || []), document.querySelector('main.content')].filter(Boolean);
            const r = h.el.getBoundingClientRect(); h.depth = Math.min(0.045, 22 / Math.max(r.width, r.height, 1));   // same felt squeeze on small and big cards
            layer(h.df); vig().getAnimations().forEach((a) => a.cancel());
            const [rx, ry] = ringPos(h); makeRing(rx, ry, h.df);
        }
        if (h.live) {
            const p = clamp((t - ARM) / (PLANT - ARM), 0, 1);
            ring.style.setProperty('--p', p.toFixed(4));
            h.el.style.scale = (1 - h.depth * ease(p)).toFixed(4);
            let pulse = 0;
            if (!h.df) {
                if (t >= h.nextBeep) { beep(); blink(); h.lastBeep = t; h.nextBeep = t + 520 - 330 * Math.pow(p, 1.2); }
                pulse = Math.max(0, 1 - (t - h.lastBeep) / 180) * 0.25;
                vig().style.opacity = (0.5 * Math.pow(p, 1.4) + pulse * p).toFixed(3);
                const amp = M.calm() ? 0 : clamp((p - 0.3) / 0.7, 0, 1) * (M.soft() ? 1.6 : 2.2);
                setShake(...wobble(t, amp, h.ph));
            } else {
                if (t >= h.nextBeep) { tick(); h.nextBeep = t + 105 + Math.random() * 40; }
                vig().style.opacity = (0.45 * p).toFixed(3);
            }
            if (p >= 1) { hold = null; (h.df ? defuse : arm)(h); return; }
        }
        h.raf = requestAnimationFrame(step);
    }

    const release = (el, s) => { // the held card springs back
        el.style.scale = '';
        el.animate([{ scale: s }, { scale: 1.02, offset: 0.45 }, { scale: 1 }], { duration: 420, easing: 'cubic-bezier(.3,.7,.4,1)' });
    };
    function cancel() {
        const h = hold; if (!h) return; hold = null;
        cancelAnimationFrame(h.raf); root.classList.remove('planting');
        if (!h.live) return;
        swallowUntil = now() + 450;      // they were planting, not clicking
        const s = parseFloat(h.el.style.scale) || 1; h.el.style.scale = '';
        h.el.animate([{ scale: s }, { scale: 1 }], { duration: 320, easing: 'cubic-bezier(.3,1.5,.5,1)' });
        setShake(0, 0);
        const r = ring; ring = null; led = null;
        r?.animate([{ opacity: 1 }, { opacity: 0, scale: 0.7 }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished.then(() => r.remove(), () => r.remove());
        const v = vig(), o = parseFloat(v.style.opacity) || 0; v.style.opacity = 0;
        v.animate([{ opacity: o }, { opacity: 0 }], { duration: 320, easing: 'ease-out' });
    }

    function arm(h) { // planted: no going back. tttttt... d ... BOOM
        busy = true; armedId = h.id; M.idle?.hush?.(7000);
        const s = parseFloat(h.el.style.scale) || 1; release(h.el, s);
        const gaps = [150, 130, 112, 98, 86, 76, 68, 61, 55, 50, 46, 43];
        let at = 0; gaps.forEach((g) => { beep(at / 1000); setTimeout(() => blink(Math.min(60, g * 0.6)), at); at += g; });
        beep(at / 1000, 0.42, 0.24); setTimeout(() => led?.classList.add('on'), at);
        const bang = at + 560, t0 = now();
        const v = vig(); const v0 = parseFloat(v.style.opacity) || 0.5;
        (function ramp() {           // final second: the room closes in
            const t = now() - t0; if (t >= bang) return;
            const k = t / bang;
            v.style.opacity = (v0 + (0.92 - v0) * k).toFixed(3);
            setShake(...wobble(now(), M.calm() ? 0 : (M.soft() ? 1.6 : 2.2) + k * (M.soft() ? 2.4 : 3.4), h.ph));
            requestAnimationFrame(ramp);
        })();
        setTimeout(() => explode(h), bang);
    }

    function explode(h) {
        const [x, y] = ringPos(h), calm = M.calm(), soft = M.soft();
        boom();
        root.classList.remove('planting');
        ring?.remove(); ring = null; led = null;
        const f = flash(); fx.style.setProperty('--bx', x + 'px'); fx.style.setProperty('--by', y + 'px');
        const peak = calm ? 0.55 : 1;
        f.animate([{ opacity: 0 }, { opacity: peak, offset: 0.03 }, { opacity: peak, offset: 0.1 }, { opacity: 0 }], { duration: calm ? 1200 : 1900, easing: 'cubic-bezier(.3,0,.4,1)' });
        setTimeout(() => setSide(true), 60);   // the whole site swaps under the flash
        const v = vig(); const vo = parseFloat(v.style.opacity) || 0.9; v.style.opacity = 0;
        v.animate([{ opacity: vo }, { opacity: 0 }], { duration: 2000, easing: 'ease-out' });
        shock(x, y, false);
        setTimeout(() => jolt(x, y, soft ? 0.6 : 1), 40);
        const t0 = now(), A = calm ? 0 : soft ? 9 : 15;
        (function quake() {
            const t = now() - t0;
            if (t > 2300 || !A) { setShake(0, 0); return; }
            setShake(...wobble(t * 1.3, A * Math.exp(-t / 430), h.ph));
            requestAnimationFrame(quake);
        })();
        setTimeout(() => banner(false), 650);
        setTimeout(() => { busy = false; }, 2400);
    }

    function defuse(h) {
        busy = true; armedId = h.id; M.idle?.hush?.(4000);
        const [x, y] = ringPos(h), calm = M.calm();
        chime();
        root.classList.remove('planting');
        const s = parseFloat(h.el.style.scale) || 1; release(h.el, s);
        const r = ring; ring = null; led = null;
        r?.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.5 }], { duration: 380, easing: 'ease-out', fill: 'forwards' }).finished.then(() => r.remove(), () => r.remove());
        const f = flash(); fx.style.setProperty('--bx', x + 'px'); fx.style.setProperty('--by', y + 'px');
        f.animate([{ opacity: 0 }, { opacity: calm ? 0.4 : 0.75, offset: 0.08 }, { opacity: 0 }], { duration: 1100, easing: 'cubic-bezier(.3,0,.4,1)' });
        setTimeout(() => setSide(false), 70);
        const v = vig(); const vo = parseFloat(v.style.opacity) || 0.45; v.style.opacity = 0;
        v.animate([{ opacity: vo }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
        shock(x, y, true);
        setTimeout(() => banner(true), 380);
        setTimeout(() => { busy = false; }, 1200);
    }
})();


// the page is hidden from the first paint (class set in <head>) until this script has set up the entrances,
// so the full page never flashes before it animates in
requestAnimationFrame(() => document.documentElement.classList.remove('wave-boot'));
