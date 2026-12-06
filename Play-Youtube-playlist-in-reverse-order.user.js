// ==UserScript==
// @name         Play Youtube playlist in reverse order
// @namespace    https://github.com/Dragosarus/Userscripts/
// @version      8.3
// @description  Adds button for loading the previous video in a YT playlist (jQuery-free rewrite for Firefox CSP compat)
// @author       Dragosarus (rewrite: no jQuery)
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0MCA0MCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHJ4PSI5IiBmaWxsPSIjMjEyMTIxIi8+PHBvbHlnb24gZmlsbD0iIzQwYTZmZiIgcG9pbnRzPSIxNS41LDExIDIwLjUsMTYgMTkuMSwxNy40IDE2LjUsMTQuOCAxNi41LDI5IDE0LjUsMjkgMTQuNSwxNC44IDExLjksMTcuNCAxMC41LDE2Ii8+PHBvbHlnb24gZmlsbD0iI2ZmZiIgcG9pbnRzPSIyNC41LDI5IDE5LjUsMjQgMjAuOSwyMi42IDIzLjUsMjUuMiAyMy41LDExIDI1LjUsMTEgMjUuNSwyNS4yIDI4LjEsMjIuNiAyOS41LDI0Ii8+PC9zdmc+
// @updateURL    https://raw.githubusercontent.com/SnakeBite94/tampermonkey-scripts/main/Play-Youtube-playlist-in-reverse-order.user.js
// @downloadURL  https://raw.githubusercontent.com/SnakeBite94/tampermonkey-scripts/main/Play-Youtube-playlist-in-reverse-order.user.js
// @match        http://www.youtube.com/*
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @grant        none
// @noframes
// ==/UserScript==

(function() {
    'use strict';

    const redirectWhenTimeLeft = 0.3;
    const redirectWhenTimeLeft_miniplayer = 0.6;
    const skipUnplayable = true;

    const activeColor = "rgb(64,166,255)";
    // Set by updateTheme() from the panel's background; YouTube's own colour variables are not set everywhere
    const inactiveColor = "var(--pytplir-fg, #0f0f0f)";
    const circleColor = "rgb(144,144,144)";
    const ttBGColor = "rgb(100,100,100)";
    const ttTextColor = "rgb(237,240,243)";

    const debug = true;

    const isMobile = location.hostname === 'm.youtube.com';

    const selectors = {
        "buttonLocation":            "#playlist-action-menu #top-level-buttons-computed",
        "content":                   "#content",
        "player":                    ".html5-main-video",
        "miniplayerDiv":             "div.miniplayer",
        "playlistButtons":           ".ytd-watch-flexy #playlist #playlist-action-menu",
        "playlistButtonsMiniplayer": "ytd-playlist-panel-renderer.ytd-miniplayer #playlist-action-menu",
        "playlistCurrentVideo":      "ytd-playlist-panel-video-renderer[selected]",
        "playlistVideos":            "#publisher-container span.index-message",
        "playlistVideosMiniplayer":  "yt-formatted-string[id=owner-name] :nth-child(3)",
        "shuffleButtonActive":       "path[d='M18.51,13.29l4.21,4.21l-4.21,4.21l-1.41-1.41l1.8-1.8c-2.95-0.03-5.73-1.32-7.66-3.55l1.51-1.31 c1.54,1.79,3.77,2.82,6.13,2.85l-1.79-1.79L18.51,13.29z M18.88,7.51l-1.78,1.78l1.41,1.41l4.21-4.21l-4.21-4.21l-1.41,1.41l1.8,1.8 c-3.72,0.04-7.12,2.07-8.9,5.34l-0.73,1.34C7.81,14.85,5.03,17,2,17v2c3.76,0,7.21-2.55,9.01-5.85l0.73-1.34 C13.17,9.19,15.9,7.55,18.88,7.51z M8.21,10.31l1.5-1.32C7.77,6.77,4.95,5,2,5v2C4.38,7,6.64,8.53,8.21,10.31z']",
        "shuffleButtonInactive":     "path[d='M18.15,13.65l3.85,3.85l-3.85,3.85l-0.71-0.71L20.09,18H19c-2.84,0-5.53-1.23-7.39-3.38l0.76-0.65 C14.03,15.89,16.45,17,19,17h1.09l-2.65-2.65L18.15,13.65z M19,7h1.09l-2.65,2.65l0.71,0.71l3.85-3.85l-3.85-3.85l-0.71,0.71 L20.09,6H19c-3.58,0-6.86,1.95-8.57,5.09l-0.73,1.34C8.16,15.25,5.21,17,2,17v1c3.58,0,6.86-1.95,8.57-5.09l0.73-1.34 C12.84,8.75,15.79,7,19,7z M8.59,9.98l0.75-0.66C7.49,7.21,4.81,6,2,6v1C4.52,7,6.92,8.09,8.59,9.98z']",
        "shuffleButtonLegacy":       "path[d='M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z']",
        "timestamp":                 "span.ytd-thumbnail-overlay-time-status-renderer",
        "videoPlayer":               ".html5-video-player"
    };

    // The mobile site has different markup; it has no miniplayer or shuffle button to look for
    if (isMobile) {
        Object.assign(selectors, {
            "buttonLocation":       ".playlist-engagement-panel-top-level-buttons",
            "content":              "ytm-app",
            "playlistCurrentVideo": "ytm-playlist-panel-video-renderer[aria-selected='true']",
            "playlistVideos":       ".playlist-engagement-panel-list-count",
            "timestamp":            ".ytmThumbnailOverlayTimeStatusRendererHost"
        });
    }

    // --- Helpers ---

    function qsa(selector, root) {
        return Array.from((root || document).querySelectorAll(selector));
    }

    function qs(selector, root) {
        return (root || document).querySelector(selector);
    }

    function isVisible(el) {
        return !!(el && el.offsetParent !== null);
    }

    function qsaVisible(selector, root) {
        return qsa(selector, root).filter(isVisible);
    }

    function withQuery(selector, visibleOnly, onSuccess) {
        const els = visibleOnly ? qsaVisible(selector) : qsa(selector);
        if (els.length) {
            onSuccess(els);
        } else {
            setTimeout(() => withQuery(selector, visibleOnly, onSuccess));
        }
    }

    function cloneButton(original) {
        const clone = original.cloneNode(true);
        const svg = clone.querySelector('#pytplir_btn');
        svg.addEventListener('click', onButtonClick);
        svg.addEventListener('click', () => {
            clone.querySelector('#pytplir_bg_circle_anim').beginElement();
        });
        svg.addEventListener('mouseenter', () => {
            clone.querySelector('#pytplir_tt_fadein').beginElement();
        });
        svg.addEventListener('mouseleave', () => {
            clone.querySelector('#pytplir_tt_fadeout').beginElement();
        });
        return clone;
    }

    // --- State ---
    const ytdApp = document.querySelector('ytd-app');
    let player;
    const storageKey = 'pytplir_reversedPlaylists';
    let redirectFlag = false;
    let shuffle;
    let miniplayerActive = false;
    let miniplayerFlag = false;
    let playerListenersAdded = false;
    let rafId = null;
    let nearEndLogged = false;

    // --- Build button using DOM APIs only (no innerHTML) ---
    const svgNS = "http://www.w3.org/2000/svg";

    function setAttrs(node, pairs) {
        for (const [k, v] of pairs) node.setAttribute(k, v);
    }

    const btn_div = document.createElement('div');
    btn_div.setAttribute('id', 'pytplir_div');

    const bg_circle_anim = document.createElementNS(svgNS, 'animate');
    setAttrs(bg_circle_anim, [
        ['attributeName','fill-opacity'],['values','0;0.1;0.2;0.1;0.0'],
        ['dur','0.3s'],['restart','always'],['repeatCount','1'],
        ['begin','indefinite'],['id','pytplir_bg_circle_anim']
    ]);

    const bg_circle = document.createElementNS(svgNS, 'circle');
    setAttrs(bg_circle, [['cx','20'],['cy','20'],['r','20'],['fill',circleColor],['fill-opacity','0']]);
    bg_circle.appendChild(bg_circle_anim);

    const arrow_up = document.createElementNS(svgNS, 'polygon');
    setAttrs(arrow_up, [['points','15.5,11 20.5,16 19.1,17.4 16.5,14.8 16.5,29 14.5,29 14.5,14.8 11.9,17.4 10.5,16'],['id','pytplir_arrow_up']]);

    const arrow_down = document.createElementNS(svgNS, 'polygon');
    setAttrs(arrow_down, [['points','24.5,29 19.5,24 20.9,22.6 23.5,25.2 23.5,11 25.5,11 25.5,25.2 28.1,22.6 29.5,24'],['id','pytplir_arrow_down']]);

    const btn_svg = document.createElementNS(svgNS, 'svg');
    setAttrs(btn_svg, [
        ['xmlns',svgNS],['viewbox','0 0 40 40'],['width','40'],['height','40'],
        ['style','cursor: pointer; display: block;'],['id','pytplir_btn']
    ]);
    btn_svg.appendChild(bg_circle);
    btn_svg.appendChild(arrow_up);
    btn_svg.appendChild(arrow_down);

    const tt_svg_fadein = document.createElementNS(svgNS, 'animate');
    setAttrs(tt_svg_fadein, [
        ['attributeType','CSS'],['attributeName','opacity'],['values','0;1'],
        ['dur','0.1s'],['restart','always'],['repeatCount','1'],
        ['begin','indefinite'],['id','pytplir_tt_fadein'],['fill','freeze']
    ]);
    const tt_svg_fadeout = document.createElementNS(svgNS, 'animate');
    setAttrs(tt_svg_fadeout, [
        ['attributeType','CSS'],['attributeName','opacity'],['values','1;0'],
        ['dur','0.1s'],['restart','always'],['repeatCount','1'],
        ['begin','indefinite'],['id','pytplir_tt_fadeout'],['fill','freeze']
    ]);
    const tt_rect = document.createElementNS(svgNS, 'rect');
    setAttrs(tt_rect, [['x','0'],['y','0'],['rx','2'],['ry','2'],['width','110'],['height','34'],
        ['fill',ttBGColor],['fill-opacity','0.9']]);

    const tt_text = document.createElementNS(svgNS, 'text');
    setAttrs(tt_text, [['x','8'],['y','22'],['font-family','Roboto, Noto, sans-serif'],
        ['font-size','13px'],['fill',ttTextColor],['style','user-select:none;']]);
    tt_text.textContent = 'Autoplay order';

    const tt_svg = document.createElementNS(svgNS, 'svg');
    setAttrs(tt_svg, [
        ['viewbox','0 0 100 34'],['xmlns',svgNS],['width','100'],['height','34'],
        ['style','padding-left: 10px; fill:' + ttBGColor + '; position:absolute; top:13px; left:-40px; z-index:100; opacity:0.0;'],
        ['id','pytplir_tt']
    ]);
    tt_svg.appendChild(tt_rect);
    tt_svg.appendChild(tt_text);
    tt_svg.appendChild(tt_svg_fadein);
    tt_svg.appendChild(tt_svg_fadeout);

    const tt_div = document.createElement('div');
    tt_div.setAttribute('style', 'position:relative; width:0; height:0;');
    tt_div.appendChild(tt_svg);

    btn_div.appendChild(btn_svg);
    btn_div.appendChild(tt_div);

    btn_svg.addEventListener('click', onButtonClick);
    btn_svg.addEventListener('click', () => btn_div.querySelector('#pytplir_bg_circle_anim').beginElement());
    btn_svg.addEventListener('mouseenter', () => btn_div.querySelector('#pytplir_tt_fadein').beginElement());
    btn_svg.addEventListener('mouseleave', () => btn_div.querySelector('#pytplir_tt_fadeout').beginElement());

    // --- "Scroll to current video" button ---
    function createScrollButton() {
        const svg = document.createElementNS(svgNS, 'svg');
        setAttrs(svg, [
            ['width','40'],['height','40'],['id','pytplir_scroll_btn'],
            ['style','cursor: pointer; display: block;']
        ]);

        const title = document.createElementNS(svgNS, 'title');
        title.textContent = 'Scroll to current video';

        const background = bg_circle.cloneNode(true); // same click flash as the order button

        const crosshair = document.createElementNS(svgNS, 'path');
        setAttrs(crosshair, [
            ['d','M13 20a7 7 0 1 0 14 0a7 7 0 1 0 -14 0 M20 9v4 M20 27v4 M9 20h4 M27 20h4'],
            ['style','fill: none; stroke: ' + inactiveColor + '; stroke-width: 2;']
        ]);

        const dot = document.createElementNS(svgNS, 'circle');
        setAttrs(dot, [['cx','20'],['cy','20'],['r','2.5'],
            ['style','fill: ' + inactiveColor + ';']]);

        svg.append(title, background, crosshair, dot);
        svg.addEventListener('click', () => {
            background.querySelector('animate').beginElement();
            scrollToCurrentVideo(svg);
        });
        return svg;
    }

    function scrollToCurrentVideo(button) {
        // Stay within the panel holding the button (watch page and miniplayer each have their own)
        const panel = button.closest(isMobile ? 'ytm-engagement-panel' : 'ytd-playlist-panel-renderer');
        const current = panel && panel.querySelector(selectors.playlistCurrentVideo);
        if (!current) {
            debugLog('ERROR: Could not find current video element');
            return;
        }
        // Scroll only the list; scrollIntoView() would move the whole page too
        const list = isMobile ? current.closest('.engagement-panel-content-wrapper') : current.parentElement;
        const offset = current.getBoundingClientRect().top - list.getBoundingClientRect().top;
        list.scrollBy({top: offset - (list.clientHeight - current.offsetHeight) / 2, behavior: 'smooth'});
    }

    // Hover circle like on YouTube's own buttons, following the light/dark theme
    function addStyle() {
        const style = document.createElement('style');
        style.textContent = '#pytplir_btn, #pytplir_scroll_btn { border-radius: 50%; }'
            + '@media (hover: hover) { #pytplir_btn:hover, #pytplir_scroll_btn:hover {'
            + ' background: color-mix(in srgb, var(--pytplir-fg, #0f0f0f) 20%, transparent); } }';
        if (isMobile) {
            // Side by side; no tooltip, as a tap would leave it stuck on screen
            style.textContent += selectors.buttonLocation + ' { display: flex; align-items: center; }'
                + '#pytplir_tt { display: none; }';
        }
        document.head.appendChild(style);
    }

    // --- Init ---
    function init() {
        addStyle();
        function observerCallback() {
            start();
        }
        const playlistObserver = new MutationObserver(observerCallback);
        const observerOptions = {subtree: true, childList: true, characterData: true};
        initObserver(playlistObserver, observerOptions);

        // YouTube switches pages without reloading, so refresh the button on each navigation
        document.addEventListener('yt-navigate-finish', addButton);
        // The playlist menu renders lazily (and may be re-rendered), so don't rely on playback to retry
        setInterval(addButton, 150);
        // The mobile site can replace the video element, so keep checking for a new one
        if (isMobile) setInterval(attachPlayer, 500);
        debugLog('Script initialized');
        start();
    }

    function initObserver(observer, options) {
        const a = qs(selectors.playlistVideos);
        const b = qs(selectors.playlistVideosMiniplayer);
        if (a || b) {
            if (a) observer.observe(a, options);
            if (b) observer.observe(b, options);
            start(); // retry now that targets exist
        } else {
            setTimeout(() => initObserver(observer, options), 100);
        }
    }

    function onButtonClick() {
        const id = getPlaylistId();
        if (!id) {
            debugLog('ERROR: Could not determine playlist ID');
            return;
        }
        setReversed(id, !isReversed(id));
        updateButtonState();
        debugLog('Playlist ' + id + ': autoplay ' + (isReversed(id) ? 'REVERSED' : 'normal'));
    }

    function addButton() {
        const locations = qsa(selectors.buttonLocation);
        for (const loc of locations) {
            if (!loc.querySelector('#pytplir_div')) {
                loc.appendChild(cloneButton(btn_div));
                loc.appendChild(createScrollButton());
                debugLog('Button added to playlist');
            }
        }
        updateButtonState(); // the playlist may have changed even if the button already exists
    }

    // Light icons on a dark panel and dark icons on a light one
    function updateTheme() {
        const slot = qs(selectors.buttonLocation);
        for (let el = slot; el; el = el.parentElement) {
            const rgba = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
            if (rgba && (rgba.length < 4 || rgba[3] > 0.5)) {
                const luminance = (0.299 * rgba[0] + 0.587 * rgba[1] + 0.114 * rgba[2]) / 255;
                document.documentElement.style.setProperty('--pytplir-fg', luminance < 0.5 ? '#f1f1f1' : '#0f0f0f');
                return;
            }
        }
    }

    function updateButtonState() {
        updateTheme();
        const reversed = isReversed(getPlaylistId());
        for (const el of qsa('polygon[id=pytplir_arrow_up]')) {
            el.setAttribute('style', 'fill:' + (reversed ? activeColor : inactiveColor));
        }
        for (const el of qsa('polygon[id=pytplir_arrow_down]')) {
            el.setAttribute('style', 'fill:' + (reversed ? inactiveColor : activeColor));
        }
        miniplayerActive = isMiniplayerActive();
        const ctx = miniplayerActive ? selectors.miniplayerDiv : selectors.content;
        const btn = qs(ctx + ' #pytplir_btn');
        if (btn) btn.setAttribute('activated', reversed);
    }

    function start() {
        addButton();
        if (!playerListenersAdded) {
            withQuery(selectors.player, true, (els) => setPlayer(els[0]));
        }
    }

    function setPlayer(video) {
        if (video === player) return;
        stopPolling();
        player = video;
        player.addEventListener('play', addButton);
        player.addEventListener('play', startPolling);
        player.addEventListener('pause', stopPolling);
        player.addEventListener('ended', stopPolling);
        playerListenersAdded = true;
        debugLog('Player listeners initialized');
        startPolling(); // Start polling immediately if already playing
    }

    function attachPlayer() {
        const video = location.pathname === '/watch' && qsaVisible(selectors.player)[0];
        if (video) setPlayer(video);
    }

    // Polling loop using requestAnimationFrame - not throttled in fullscreen
    let lastCheckTime = 0;
    function pollTime(timestamp) {
        // Cleared first: a video swap can pause without a 'pause' event, and the next 'play' must restart the loop
        rafId = null;
        if (player && !player.paused && !player.ended) {
            const timeLeft = player.duration - player.currentTime;
            // Check frequently when near end, otherwise throttle to ~10fps
            const checkInterval = timeLeft < 10 ? 0 : 100;

            if (timestamp - lastCheckTime >= checkInterval) {
                checkTime();
                lastCheckTime = timestamp;
            }
            rafId = requestAnimationFrame(pollTime);
        }
    }

    function startPolling() {
        if (rafId === null && player && !player.paused) {
            rafId = requestAnimationFrame(pollTime);
        }
    }

    function stopPolling() {
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
    }

    function isMiniplayerActive() {
        const attrs = ['miniplayer-is-active', 'miniplayer-active_', 'miniplayer-active'];
        return !!ytdApp && attrs.some(a => ytdApp.hasAttribute(a));
    }

    function checkTime() {
        miniplayerActive = isMiniplayerActive();
        const context = miniplayerActive ? selectors.miniplayerDiv : selectors.content;
        const buttonSelector = context + ' ' + selectors.buttonLocation + ' #pytplir_div';
        const noButton = !qs(buttonSelector);

        const playlistHeaderEl = miniplayerActive
            ? qs(selectors.playlistVideosMiniplayer)
            : qs(selectors.playlistVideos);
        const playlistVisible = playlistHeaderEl && isVisible(playlistHeaderEl.parentElement);

        // Only check button if playlist UI is visible
        if (playlistVisible && noButton) {
            debugLog('Failsafe: adding button');
            addButton();
        }

        const timeLeft = player.duration - player.currentTime;
        const videoPlayer = qs(selectors.videoPlayer);
        if (!videoPlayer) return;

        // Log once when entering near-end phase
        if (timeLeft < 5 && !nearEndLogged) {
            nearEndLogged = true;
            debugLog('Entering end phase: ' + timeLeft.toFixed(1) + 's remaining (playlist visible: ' + playlistVisible + ')');
        }
        if (timeLeft >= 5) {
            nearEndLogged = false; // Reset for next video
        }

        const redirectTime = miniplayerActive ? redirectWhenTimeLeft_miniplayer : redirectWhenTimeLeft;
        const shuffleContext = miniplayerActive ? selectors.playlistButtonsMiniplayer : selectors.playlistButtons;

        if (!shuffle || miniplayerActive !== miniplayerFlag) {
            shuffle = qs(shuffleContext + ' ' + selectors.shuffleButtonActive);
            if (shuffle) {
                shuffle = shuffle.closest('button[aria-pressed]');
            } else {
                shuffle = qs(shuffleContext + ' ' + selectors.shuffleButtonInactive);
                if (shuffle) {
                    shuffle = shuffle.closest('button[aria-pressed]');
                } else {
                    const legacy = qsaVisible(selectors.shuffleButtonLegacy);
                    shuffle = legacy.length ? legacy[0].closest('button[aria-pressed]') : null;
                }
            }
            miniplayerFlag = miniplayerActive;
        }

        let shuffleEnabled = false;
        try {
            shuffleEnabled = shuffle && shuffle.getAttribute('aria-pressed') === 'true';
        } catch(e) {}

        if (timeLeft < redirectTime && !redirectFlag && isReversed(getPlaylistId()) && !shuffleEnabled
                && !player.hasAttribute('loop') && !videoPlayer.classList.contains('ad-showing')) {
            debugLog('Redirecting to previous video (timeLeft: ' + timeLeft.toFixed(2) + 's)');
            player.pause();
            player.currentTime -= 2;

            // On mobile the list may not exist yet; having no previous item covers the first video there
            const vidNum = isMobile ? null : getVidNum()[0];
            if (vidNum !== '1') {
                redirectFlag = true;
                if (isMobile) openPanelAndRedirect();
                else redirect();
                setTimeout(() => { redirectFlag = false; }, 1000);
            } else {
                debugLog('Already at first video, not redirecting');
            }
        }
    }

    function getVidNum() {
        const isMini = isMiniplayerActive();
        const sel = isMini ? selectors.playlistVideosMiniplayer : selectors.playlistVideos;
        const all = qsa(sel);
        // Don't check visibility - in fullscreen the elements exist but are hidden
        const elem = all.length > 0 ? all[0] : null;
        const text = elem ? elem.innerText : '1 / 1';
        return text.split(' / ');
    }

    // The mobile site removes the list while the playlist panel is closed, so open it first
    function openPanelAndRedirect(triesLeft = 50) {
        if (qs(selectors.playlistCurrentVideo)) {
            redirect();
        } else if (triesLeft > 0) {
            if (triesLeft === 50) {
                const entry = qs('ytm-playlist-panel-entry-point');
                if (entry) entry.click();
            }
            setTimeout(() => openPanelAndRedirect(triesLeft - 1), 100);
        } else {
            debugLog('ERROR: Could not open the playlist panel');
        }
    }

    function redirect() {
        const prev = getPreviousURL();
        if (prev) {
            prev.click();
        } else {
            debugLog('ERROR: Could not find previous video element');
        }
    }

    function getPreviousURL() {
        const isMini = isMiniplayerActive();
        const ctx = isMini ? qs(selectors.miniplayerDiv) : qs(selectors.content);
        if (!ctx) return null;

        const current = ctx.querySelector(selectors.playlistCurrentVideo);
        if (!current) return null;

        let elem = current.previousElementSibling;

        while (elem) {
            const unplayable = elem.querySelector('#unplayableText');
            const hidden = unplayable ? unplayable.hidden : true;
            const ts = skipUnplayable ? (elem.querySelector(selectors.timestamp) || {}).innerText : null;
            if (isMobile && !elem.querySelector('a[href]')) { elem = elem.previousElementSibling; continue; }
            const unplayableTs = skipUnplayable && typeof ts === 'string' && !ts.includes(':');
            if (hidden && !unplayableTs) break;
            elem = elem.previousElementSibling;
        }

        if (!elem) return null;
        return isMobile ? elem.querySelector('a[href]') : elem.children[0];
    }

    function debugLog(...args) {
        if (debug) console.log('pytplir:', ...args);
    }

    function getPlaylistId() {
        const mini = isMiniplayerActive();
        if (!mini && location.pathname === '/watch') {
            return new URLSearchParams(location.search).get('list');
        }
        // In the miniplayer the URL belongs to the page being browsed, so read the playing item's link
        const ctx = qs(mini ? selectors.miniplayerDiv : selectors.content);
        const link = ctx && ctx.querySelector(selectors.playlistCurrentVideo + ' a[href*="list="]');
        return link ? new URL(link.href, location.origin).searchParams.get('list') : null;
    }

    function getReversedPlaylists() {
        try {
            const list = JSON.parse(localStorage.getItem(storageKey));
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    }

    function isReversed(id) {
        return !!id && getReversedPlaylists().includes(id);
    }

    function setReversed(id, reversed) {
        const list = getReversedPlaylists().filter(x => x !== id);
        if (reversed) list.push(id);
        localStorage.setItem(storageKey, JSON.stringify(list));
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
