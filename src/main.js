const nowPlaying = document.getElementById('now-playing');
        const fadeUpElements = Array.from(document.querySelectorAll('.fade-up'));
        const mobileBreakpoint = window.matchMedia('(max-width: 1100px)');
        const coarsePointer = window.matchMedia('(any-pointer: coarse)');
        const accordions = document.querySelector('.accordions');
        const nowPlayingSafeGap = 100;

        function updateNowPlayingVisibility() {
            if (!nowPlaying || !accordions) return;
            const hasExpandedContent = Array.from(accordions.querySelectorAll('.accordion-content'))
                .some((content) => content.getBoundingClientRect().height > 1);
            if (!hasExpandedContent || mobileBreakpoint.matches) {
                nowPlaying.classList.remove('hidden');
                return;
            }

            const safeZoneTop = nowPlaying.getBoundingClientRect().top - nowPlayingSafeGap;
            const accordionBottom = accordions.getBoundingClientRect().bottom;
            nowPlaying.classList.toggle('hidden', accordionBottom > safeZoneTop);
        }

        if ('ResizeObserver' in window && accordions) {
            const accordionResizeObserver = new ResizeObserver(updateNowPlayingVisibility);
            accordionResizeObserver.observe(accordions);
        }

        function restartFadeUps() {
            fadeUpElements.forEach((el) => {
                el.style.animation = 'none';
                el.style.opacity = '0';
                el.style.transform = 'translateY(14px)';
            });

            void document.body.offsetHeight;

            fadeUpElements.forEach((el) => {
                el.style.animation = '';
            });

            requestAnimationFrame(() => {
                fadeUpElements.forEach((el) => {
                    el.style.animation = 'fadeUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards';
                });
            });
        }

        const setupContent = document.getElementById('accordion-setup');
        const setupCategory = document.querySelector('.setup-category');
        let lastCategoryTapWidth = 0;
        const setupItems = setupContent?.querySelector('.accordion-inner');
        const loadouts = Array.from(setupContent?.querySelectorAll('[data-category]') ?? []);
        if (setupContent && !loadouts.length) setupContent.closest('.accordion').hidden = true;
        const initialAppWindow = document.getElementById('app-window');
        // The standalone page and its Close link should both land on the associated setup.
        const previousPage = document.referrer && new URL(document.referrer);
        const previousApp = previousPage?.origin === location.origin
            && previousPage.pathname.match(/^\/apps\/([^/]+)\/?$/)?.[1];
        const initialApp = initialAppWindow?.dataset.appSlug || previousApp || history.state?.setupApp;

        function fitOpenSetup() {
            if (setupItems && !setupContent.inert) {
                setupContent.style.height = setupItems.getBoundingClientRect().height + 'px';
            }
        }

        function setSetupOpen(open) {
            setupContent.inert = !open;
            setupCategory.disabled = !open || loadouts.length < 2;
            if (open) fitOpenSetup();
            else setupContent.style.height = '0px';
            const accordion = setupContent.closest('.accordion');
            accordion.classList.toggle('open', open);
            accordion.querySelector('.accordion-trigger').setAttribute('aria-expanded', String(open));
        }

        // During a shrink, a second tap can land where the category was a moment ago.
        function tappedRecedingCategory(event) {
            if (!lastCategoryTapWidth || !event.detail || !mobileBreakpoint.matches || !coarsePointer.matches) return false;
            const box = setupCategory.getBoundingClientRect();
            return event.clientX >= box.right && event.clientX < box.left + lastCategoryTapWidth
                && event.clientY >= box.top && event.clientY < box.bottom
                && setupCategory.getAnimations().some(animation => animation.transitionProperty === 'width');
        }

        if (setupCategory && loadouts.length) {
            const setupLabel = setupCategory.querySelector('.setup-category-label');
            const initialLink = Array.from(setupContent.querySelectorAll('[data-app-link]'))
                .find(link => link.dataset.appLink === initialApp);
            const initialLoadout = loadouts.indexOf(initialLink?.closest('.setup-loadout'));
            let selectedLoadout = Math.max(0, initialLoadout);

            function fitSetupLabel() {
                setupCategory.style.setProperty('--category-width', setupLabel.getBoundingClientRect().width + 'px');
            }

            function showSetupCategory() {
                loadouts.forEach((list, index) => { list.hidden = index !== selectedLoadout; });
                const name = loadouts[selectedLoadout].dataset.category.toLowerCase();
                const nextName = loadouts[(selectedLoadout + 1) % loadouts.length].dataset.category.toLowerCase();
                setupLabel.textContent = name;
                fitSetupLabel();
                if (loadouts.length > 1) {
                    setupCategory.setAttribute('aria-label', name + ', switch to ' + nextName + ' setup');
                } else {
                    setupCategory.setAttribute('aria-disabled', 'true');
                }
            }

            showSetupCategory();
            if (initialLoadout >= 0) {
                setSetupOpen(true);
                if (!initialAppWindow && !location.search) initialLink.focus();
            }
            setupCategory.addEventListener('click', (event) => {
                if (event.detail) lastCategoryTapWidth = setupCategory.getBoundingClientRect().width;
                selectedLoadout = (selectedLoadout + 1) % loadouts.length;
                showSetupCategory();
                fitOpenSetup();
            });

            if ('ResizeObserver' in window) {
                new ResizeObserver(fitOpenSetup).observe(setupItems);
                new ResizeObserver(fitSetupLabel).observe(setupLabel);
            }
        }

        document.querySelectorAll('.accordion-trigger').forEach(trigger => {
            trigger.addEventListener('click', (event) => {
                if (trigger.getAttribute('aria-controls') === 'accordion-mind') {
                    if (trigger.getAttribute('aria-expanded') === 'true') closeFeed();
                    else openFeed(trigger);
                    return;
                }

                const accordion = trigger.closest('.accordion');
                const content = accordion.querySelector('.accordion-content');
                const isOpen = accordion.classList.contains('open');

                if (content === setupContent && setupCategory) {
                    if (isOpen && tappedRecedingCategory(event)) {
                        setupCategory.click();
                        return;
                    }
                    lastCategoryTapWidth = 0;
                    setSetupOpen(!isOpen);
                } else {
                    content.style.maxHeight = isOpen ? '0px' : content.scrollHeight + 'px';
                    accordion.classList.toggle('open', !isOpen);
                    trigger.setAttribute('aria-expanded', String(!isOpen));
                }

                if (window.uiSound) window.uiSound.play(isOpen ? 'collapse' : 'expand');
                updateNowPlayingVisibility();
            });
        });

        let wasMobile = mobileBreakpoint.matches;

        function handleBreakpointChange() {
            const isMobile = mobileBreakpoint.matches;
            if (isMobile !== wasMobile) {
                restartFadeUps();
                if (isMobile) {
                    closeFeed();
                }
                wasMobile = isMobile;
            }
            updateNowPlayingVisibility();
        }

        mobileBreakpoint.addEventListener('change', handleBreakpointChange);
        coarsePointer.addEventListener('change', handleBreakpointChange);
        window.addEventListener('resize', handleBreakpointChange);
        updateNowPlayingVisibility();

        /* Feed — a fixed stream of CMS thoughts and published notes */
        const feedWindow = document.getElementById('feed-window');
        const feedClose = document.getElementById('feed-close');
        const feedScroll = document.getElementById('feed-scroll');
        const feedLoader = document.getElementById('feed-loader');
        let cancelFeedLoading = null;
        let feedReturnFocus = null;
        let feedHideTimer = null;

        /* WebM previews carry no source until the feed is open and they scroll into view, then
           autoplay muted with no controls. Closing the feed drops every source again so
           nothing keeps buffering in the background. */
        const feedVideos = Array.from(feedWindow ? feedWindow.querySelectorAll('video[data-src]') : []);
        let feedVideoObserver = null;

        const youtubePlayers = feedWindow?.querySelectorAll('iframe.feed-youtube') || [];

        for (const frame of youtubePlayers) {
            const preview = frame.parentElement.querySelector('.feed-youtube-preview');
            preview?.addEventListener('click', () => {
                const source = new URL(frame.dataset.src);
                source.searchParams.set('autoplay', '1');
                frame.loading = 'eager';
                frame.hidden = false;
                frame.src = source.href;
                preview.hidden = true;
                frame.focus({ preventScroll: true });
            });
        }

        function syncFeedYouTube() {
            if (!document.body.classList.contains('feed-open')) return;
            const mobile = mobileBreakpoint.matches && coarsePointer.matches;
            for (const frame of youtubePlayers) {
                const preview = frame.parentElement.querySelector('.feed-youtube-preview');
                if (preview) preview.hidden = !mobile;
                frame.hidden = mobile && Boolean(preview);
                if (frame.hidden) {
                    frame.removeAttribute('src');
                    const image = preview.querySelector('img');
                    if (!image.hasAttribute('src')) image.src = image.dataset.src;
                } else if (!frame.hasAttribute('src')) {
                    frame.src = frame.dataset.src;
                }
            }
        }
        mobileBreakpoint.addEventListener('change', syncFeedYouTube);
        coarsePointer.addEventListener('change', syncFeedYouTube);

        for (const video of feedVideos) {
            const showFrame = () => {
                if (video.videoWidth && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
                    video.classList.add('has-frame');
                }
            };
            for (const event of ['loadeddata', 'canplay', 'playing']) video.addEventListener(event, showFrame);
            for (const event of ['waiting', 'error', 'emptied']) {
                video.addEventListener(event, () => video.classList.remove('has-frame'));
            }
        }

        function clearFeedLoader() {
            feedScroll.inert = false;
            feedScroll.removeAttribute('aria-busy');
            feedLoader.hidden = true;
        }

        function prepareFeed() {
            // A quick reopen can interrupt a slide-out with the loading cover still in place.
            cancelFeedLoading?.();
            clearFeedLoader();
            const viewport = feedScroll.getBoundingClientRect();
            const pending = new Set(Array.from(feedScroll.querySelectorAll('img, video[data-src], iframe.feed-youtube')).filter(media => {
                const box = media.getBoundingClientRect();
                return !media.closest('[inert]') && box.width > 0 && box.bottom > viewport.top &&
                    box.top < viewport.bottom && box.right > viewport.left && box.left < viewport.right;
            }));
            const controller = new AbortController();
            const options = { signal: controller.signal };
            let minimumElapsed = false;
            feedScroll.inert = true;
            feedScroll.setAttribute('aria-busy', 'true');
            feedLoader.hidden = false;

            function reveal() {
                if (controller.signal.aborted) return;
                cancelFeedLoading();
                clearFeedLoader();
            }
            // Give fast opens one brief, steady indicator while slower media loads in parallel.
            const minimum = setTimeout(() => {
                minimumElapsed = true;
                if (!pending.size) reveal();
            }, 550);
            // Stalled media must not hold the rest of the feed indefinitely.
            const deadline = setTimeout(reveal, 4000);
            cancelFeedLoading = () => {
                controller.abort();
                clearTimeout(minimum);
                clearTimeout(deadline);
                cancelFeedLoading = null;
            };

            for (const media of pending) {
                const ready = () => {
                    pending.delete(media);
                    if (minimumElapsed && !pending.size) reveal();
                };
                if (media instanceof HTMLImageElement) {
                    media.loading = 'eager';
                    media.decode().then(ready, ready);
                } else if (media instanceof HTMLVideoElement) {
                    media.preload = 'auto';
                    if (media.hasAttribute('src') && media.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) ready();
                    else {
                        media.addEventListener('loadeddata', ready, options);
                        media.addEventListener('canplay', ready, options);
                        media.addEventListener('error', ready, options);
                    }
                } else {
                    media.loading = 'eager';
                    media.addEventListener('load', () => {
                        // Removing src on close also fires a load for about:blank.
                        if (media.hasAttribute('src') && media.contentDocument?.URL !== 'about:blank') ready();
                    }, options);
                    media.addEventListener('error', ready, options);
                }
            }
        }

        function playFeedVideo(video) {
            video.muted = true;
            if (!video.getAttribute('src')) {
                video.src = video.dataset.src;
                video.load();
            }
            const playing = video.play();
            if (playing && playing.catch) playing.catch(() => {});
        }

        function wakeFeedVideos() {
            if (!feedVideos.length) return;
            if (!feedVideoObserver) {
                feedVideoObserver = new IntersectionObserver((entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) playFeedVideo(entry.target);
                        else entry.target.pause();
                    });
                }, { root: feedScroll, rootMargin: '200px 0px' });
            }
            feedVideos.forEach((video) => feedVideoObserver.observe(video));
        }

        function sleepFeedVideos() {
            if (document.fullscreenElement && feedWindow.contains(document.fullscreenElement)) {
                document.exitFullscreen().catch(() => {});
            }
            youtubePlayers.forEach((frame) => {
                frame.removeAttribute('src');
                frame.loading = 'lazy';
            });
            if (feedVideoObserver) feedVideoObserver.disconnect();
            feedVideos.forEach((video) => {
                video.classList.remove('has-frame');
                video.pause();
                if (video.getAttribute('src')) {
                    video.removeAttribute('src');
                    video.load();
                }
            });
        }

        function openFeed(trigger, linkedPost = null) {
            if (!feedWindow) return;
            pendingApp?.abort();
            if (appWindow) {
                const from = location.href;
                removeAppWindow(true).then(() => {
                    if (!appWindow && location.href === from) location.assign('/?feed=all');
                });
                return;
            }
            if (window.uiSound) window.uiSound.play('pop');
            clearTimeout(feedHideTimer);
            feedReturnFocus = trigger || document.activeElement;
            trigger.setAttribute('aria-expanded', 'true');
            trigger.closest('.accordion').classList.add('panel-open');
            document.body.classList.add('feed-open');

            feedWindow.hidden = false;
            if (feedScroll) feedScroll.scrollTop = 0;
            syncFeedYouTube();
            if (linkedPost) {
                setPostExpanded(linkedPost, true, { updateUrl: false, sound: false });
                feedScroll.scrollTop = Math.max(0, linkedPost.offsetTop - 18);
            }
            prepareFeed();
            wakeFeedVideos();

            requestAnimationFrame(() => {
                if (trigger.getAttribute('aria-expanded') === 'true') feedWindow.classList.add('open');
            });
            document.addEventListener('keydown', onFeedKeydown);
            feedClose.focus();
        }

        function closeFeed() {
            if (!feedWindow || feedWindow.hidden) return;
            cancelFeedLoading?.();
            closeExpandedPosts(true);
            sleepFeedVideos();
            if (window.uiSound) window.uiSound.play('slide');
            feedWindow.classList.remove('open');
            document.body.classList.remove('feed-open');
            document.removeEventListener('keydown', onFeedKeydown);
            clearTimeout(feedHideTimer);
            function hideFeed() {
                feedWindow.hidden = true;
                clearFeedLoader();
            }
            if (mobileBreakpoint.matches && coarsePointer.matches) {
                hideFeed();
            } else {
                feedHideTimer = setTimeout(() => {
                    if (!feedWindow.classList.contains('open')) hideFeed();
                }, 420);
            }

            const trigger = document.querySelector('[aria-controls="accordion-mind"]');
            if (trigger) {
                trigger.setAttribute('aria-expanded', 'false');
                trigger.closest('.accordion').classList.remove('panel-open');
            }
            if (feedReturnFocus && typeof feedReturnFocus.focus === 'function') feedReturnFocus.focus();
            feedReturnFocus = null;
        }

        function onFeedKeydown(e) {
            if (e.key !== 'Escape') return;
            if (document.fullscreenElement) return;
            const expanded = feedWindow.querySelector('.feed-item--post.is-expanded');
            if (expanded) setPostExpanded(expanded, false, { updateUrl: true });
            else closeFeed();
        }

        if (feedWindow) {
            feedClose.addEventListener('click', closeFeed);
        }

        /* Inline feed articles */
        function updatePostUrl(slug) {
            const url = new URL(window.location.href);
            if (slug) url.searchParams.set('post', slug);
            else url.searchParams.delete('post');
            url.searchParams.delete('feed');
            history.replaceState({}, '', url.pathname + url.search + url.hash);
        }

        function setPostExpanded(article, expanded, options) {
            if (!article) return;
            const opts = options || {};
            const button = article.querySelector('.feed-post-toggle');
            const body = article.querySelector('.feed-post-body');
            if (!button || !body) return;

            if (expanded) {
                document.querySelectorAll('.feed-item--post.is-expanded').forEach((other) => {
                    if (other !== article) setPostExpanded(other, false, { updateUrl: false });
                });
            }

            article.classList.toggle('is-expanded', expanded);
            button.setAttribute('aria-expanded', String(expanded));
            button.querySelector('.feed-post-toggle-label').textContent = expanded ? 'Close note' : 'Read full note';
            body.setAttribute('aria-hidden', String(!expanded));
            body.inert = !expanded;

            if (window.uiSound && opts.sound !== false) {
                window.uiSound.play(expanded ? 'expand' : 'collapse');
            }
            if (opts.updateUrl !== false) updatePostUrl(expanded ? article.dataset.postSlug : '');
        }

        function closeExpandedPosts(updateUrl) {
            document.querySelectorAll('.feed-item--post.is-expanded').forEach((article) => {
                setPostExpanded(article, false, { updateUrl: false, sound: false });
            });
            if (updateUrl) updatePostUrl('');
        }

        document.querySelectorAll('.feed-post-toggle').forEach((button) => {
            button.addEventListener('click', () => {
                const article = button.closest('.feed-item--post');
                setPostExpanded(article, !article.classList.contains('is-expanded'), { updateUrl: true });
            });
        });

        /* Galleries scroll natively. A click on the peeking slide or an arrow key advances one frame. */
        function prepareGallery(track) {
            const slides = Array.from(track.querySelectorAll('.feed-post-gallery-slide'));
            const position = slide => slide.getBoundingClientRect().left - track.getBoundingClientRect().left
                + track.scrollLeft - parseFloat(getComputedStyle(track).scrollPaddingLeft);
            const goTo = slide => track.scrollTo({
                left: position(slide),
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
            });
            track.addEventListener('click', (event) => {
                const slide = event.target.closest('.feed-post-gallery-slide');
                if (slide && Math.abs(position(slide) - track.scrollLeft) >= 4) goTo(slide);
            });
            track.addEventListener('keydown', event => {
                if (event.target !== track || !['ArrowLeft', 'ArrowRight'].includes(event.key) || !slides.length) return;
                event.preventDefault();
                const nearest = slides.reduce((a, b) =>
                    Math.abs(position(a) - track.scrollLeft) < Math.abs(position(b) - track.scrollLeft) ? a : b);
                const next = slides.indexOf(nearest) + (event.key === 'ArrowLeft' ? -1 : 1);
                if (slides[next]) goTo(slides[next]);
            });
        }
        feedWindow?.querySelectorAll('.feed-post-gallery-track').forEach(prepareGallery);

        /* App links are standalone HTML pages. Ordinary clicks bring just their tray into this page,
           preserving the current setup category, scroll position and other open accordions. */
        let appWindow = initialAppWindow;
        let pendingApp = null;
        let stopAppVideos = null;
        let appReturnFocus = Array.from(setupContent?.querySelectorAll('[data-app-link]') || [])
            .find(link => link.dataset.appLink === initialApp);
        const homepage = document.querySelector('.page-wrapper');
        const pageHead = ['title', 'link[rel="canonical"]', 'meta[name="description"]',
            ...['title', 'description', 'url', 'image'].map(name => `meta[property="og:${name}"]`)].map(selector => {
            const element = document.head.querySelector(selector);
            const property = element.localName === 'title' ? 'textContent' : element.localName === 'link' ? 'href' : 'content';
            return { selector, element, property, home: element.dataset.home ?? element[property] };
        });

        function updatePageHead(source) {
            for (const {selector, element, property, home} of pageHead) {
                element[property] = source ? source.querySelector(selector)[property] : home;
            }
        }

        function syncAppLayout() {
            const modal = Boolean(appWindow) && mobileBreakpoint.matches;
            homepage.inert = modal;
            appWindow?.setAttribute('aria-modal', String(modal));
        }
        mobileBreakpoint.addEventListener('change', () => {
            syncAppLayout();
            if (appWindow?.hasAttribute('data-mobile-demos')) watchAppVideos();
        });

        function observeMobileDemos(tray, videos, reduceMotion) {
            const track = tray.querySelector('.feed-post-gallery-track');
            const events = new AbortController();
            const options = {signal: events.signal};
            let inView = false;
            let active = null;

            function syncPlayback() {
                let next = null;
                if (inView && !document.hidden && !reduceMotion.matches) {
                    const box = track.getBoundingClientRect();
                    const center = box.left + box.width / 2;
                    next = videos.find(video => {
                        const slide = video.getBoundingClientRect();
                        return slide.left <= center && center < slide.right;
                    }) ?? null;
                }
                if (next === active) return;
                if (active) active.pause();
                active = next;
                if (active) active.play().catch(() => {}); // Keep the still if autoplay is blocked.
            }

            for (const video of videos) {
                video.muted = true;
                video.pause();
                video.addEventListener('playing', () => {
                    const reveal = () => {
                        if (video === active && !video.paused && !video.error) video.classList.add('is-playing');
                    };
                    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
                    else reveal();
                }, options);
                for (const name of ['pause', 'error', 'emptied']) {
                    video.addEventListener(name, () => video.classList.remove('is-playing'), options);
                }
            }
            // Horizontal selection and vertical visibility are independent. A short view of a
            // correctly centered slide should play even when less than half its height fits.
            const observer = new IntersectionObserver(entries => {
                inView = entries[entries.length - 1].isIntersecting;
                syncPlayback();
            }, {root: tray.querySelector('.feed-scroll')});
            observer.observe(track);
            track.addEventListener('scroll', syncPlayback, {...options, passive: true});
            track.addEventListener('click', event => {
                if (active?.paused && event.target.closest('figure') === active.closest('figure')) {
                    active.play().catch(() => {});
                }
            }, options);
            document.addEventListener('visibilitychange', syncPlayback, options);
            reduceMotion.addEventListener('change', syncPlayback, options);
            return () => {
                observer.disconnect();
                events.abort();
                active = null;
                videos.forEach(video => {
                    video.pause();
                    video.classList.remove('is-playing');
                });
            };
        }

        function watchAppVideos() {
            stopAppVideos?.();
            stopAppVideos = null;
            const videos = Array.from(appWindow.querySelectorAll('video'));
            if (!videos.length) return;
            const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
            const mobileDemos = appWindow.hasAttribute('data-mobile-demos') && mobileBreakpoint.matches;
            for (const video of videos) video.controls = !mobileDemos;
            if (mobileDemos) {
                stopAppVideos = observeMobileDemos(appWindow, videos, reduceMotion);
                return;
            }
            const observer = new IntersectionObserver(entries => {
                for (const {target, intersectionRatio} of entries) {
                    if (intersectionRatio < .5) target.pause();
                    else if (!reduceMotion.matches) target.play().catch(() => {});
                }
            }, {root: appWindow.querySelector('.feed-scroll'), threshold: [0, .5]});
            videos.forEach(video => observer.observe(video));
            stopAppVideos = () => observer.disconnect();
        }

        function prepareAppWindow() {
            syncAppLayout();
            appWindow.querySelectorAll('.feed-post-gallery-track').forEach(prepareGallery);
            watchAppVideos();
        }

        async function removeAppWindow(animate = false) {
            const tray = appWindow;
            if (!tray) return;
            stopAppVideos?.();
            stopAppVideos = null;
            tray.querySelectorAll('video').forEach(video => video.pause());
            tray.inert = true;
            tray.classList.remove('open');
            appWindow = null;
            document.body.classList.remove('app-open');
            syncAppLayout();
            // The shared feed CSS determines whether this is a slide, a fade, or an instant close.
            if (animate) {
                const transitions = tray.getAnimations();
                if (transitions.length) await Promise.allSettled(transitions.map(animation => animation.finished));
            }
            tray.remove();
        }

        function returnToSetup() {
            pendingApp?.abort();
            const finished = removeAppWindow(true);
            updatePageHead();
            if (appReturnFocus?.closest('[hidden],[inert]')) appReturnFocus = setupContent.closest('.accordion').querySelector('.accordion-trigger');
            appReturnFocus?.focus({preventScroll: true});
            return finished;
        }

        async function openAppLink(link) {
            pendingApp?.abort();
            if (appWindow?.dataset.appSlug === link.dataset.appLink) {
                appWindow.querySelector('.app-close').focus();
                return;
            }
            const request = new AbortController();
            pendingApp = request;
            try {
                const response = await fetch(link.href, {signal: request.signal});
                if (!response.ok) throw new Error('App page unavailable');
                const template = document.createElement('template');
                template.innerHTML = await response.text();
                const tray = template.content.querySelector('#app-window');
                if (tray?.dataset.appSlug !== link.dataset.appLink) throw new Error('App page unavailable');
                if (request.signal.aborted) return;
                if (document.body.classList.contains('feed-open')) closeFeed();
                if (appWindow || location.pathname.startsWith('/apps/')) {
                    // Switching apps reuses this tray's history entry, so Close still dismisses it.
                    history.replaceState(history.state, '', link.href);
                } else {
                    // The browser may rebuild the previous document when Back follows a reload.
                    history.replaceState({...history.state, setupApp: link.dataset.appLink}, '');
                    history.pushState({fromAppLink: true}, '', link.href);
                }
                removeAppWindow();
                document.querySelector('.app-window[inert]')?.remove();
                appReturnFocus = link;
                updatePageHead(template.content);
                document.body.classList.add('app-open');
                appWindow = tray;
                feedWindow.after(tray);
                prepareAppWindow();
                tray.querySelector('.app-close').focus({preventScroll: true});
            } catch {
                if (!request.signal.aborted) location.assign(link.href);
            } finally {
                if (pendingApp === request) pendingApp = null;
            }
        }

        document.addEventListener('click', event => {
            if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const link = event.target.closest('a[data-app-link], a.app-close');
            if (!link) return;
            if (link.hasAttribute('data-app-link')) {
                event.preventDefault();
                openAppLink(link);
            } else if (appWindow) {
                event.preventDefault();
                const slug = appWindow.dataset.appSlug;
                const finished = returnToSetup();
                if (!history.state?.fromAppLink) {
                    history.pushState({setupApp: slug}, '', link.href);
                } else if (initialAppWindow) {
                    // After a reload, Back may replace the whole document.
                    const from = location.href;
                    finished.then(() => {
                        if (!appWindow && location.href === from) history.back();
                    });
                } else {
                    history.back();
                }
            }
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && appWindow && !document.fullscreenElement) appWindow.querySelector('.app-close').click();
        });
        window.addEventListener('pagehide', () => pendingApp?.abort());
        window.addEventListener('pageshow', event => {
            if (event.persisted && location.pathname.startsWith('/apps/') && !appWindow) location.reload();
        });
        window.addEventListener('popstate', () => {
            pendingApp?.abort();
            const slug = location.pathname.match(/^\/apps\/([^/]+)\/?$/)?.[1];
            if (slug === appWindow?.dataset.appSlug) return;
            if (slug) {
                location.reload();
                return;
            }
            returnToSetup();
        });
        if (appWindow) prepareAppWindow();

        function openFeedFromUrl() {
            const params = new URLSearchParams(window.location.search);
            const slug = params.get('post');
            if (!slug && !params.has('feed')) return;
            const trigger = document.querySelector('[aria-controls="accordion-mind"]');
            const article = slug && Array.from(document.querySelectorAll('.feed-item--post'))
                .find((item) => item.dataset.postSlug === slug);
            openFeed(trigger, article);
        }

        if (!appWindow) openFeedFromUrl();

        /* Last.fm Now Playing */
        (function() {
            if (!nowPlaying) return;
            const feed = 'https://lastfm-last-played.biancarosa.com.br/Justintylerm/latest-song';
            let pending = false;

            async function fetchTrack() {
                if (document.hidden || pending) return;
                pending = true;
                try {
                    const response = await fetch(feed, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);
                    const { track } = await response.json();
                    const song = track?.name?.trim();
                    const artist = track?.artist?.['#text']?.trim();
                    if (!song || !artist) return;

                    const status = track['@attr']?.nowplaying === 'true' ? 'Now playing' : 'Last played';
                    const label = `${status} “${song}” by ${artist}`;
                    if (nowPlaying.textContent === label) return;

                    if (nowPlaying.textContent) {
                        nowPlaying.classList.add('is-changing');
                        await Promise.allSettled(nowPlaying.getAnimations().map(animation => animation.finished));
                    }
                    nowPlaying.textContent = label;
                    updateNowPlayingVisibility();
                } catch (err) {
                    console.error('Last.fm fetch error:', err);
                } finally {
                    nowPlaying.classList.remove('is-changing');
                    pending = false;
                }
            }

            fetchTrack();
            setInterval(fetchTrack, 30000);
            document.addEventListener('visibilitychange', fetchTrack);
            window.addEventListener('pageshow', event => {
                if (event.persisted) fetchTrack();
            });
        })();

        /* iNaturalist plant observation count */
        (function() {
            const els = Array.from(document.querySelectorAll('#inat-count, .inat-count'));
            if (!els.length) return;
            fetch('https://api.inaturalist.org/v1/observations?user_id=justintylerm&taxon_id=47126&per_page=0')
                .then((r) => r.json())
                .then((d) => { if (typeof d.total_results === 'number') els.forEach((el) => { el.textContent = d.total_results; }); })
                .catch(() => {});
        })();
