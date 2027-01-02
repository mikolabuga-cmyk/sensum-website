(() => {
  const { measurementId, clarityProjectId } = document.currentScript.dataset;
  const preferenceKey = 'sensum-analytics-preference-v2';
  const previousPreferenceKey = 'sensum-analytics-preference';
  const disableKey = 'ga-disable-' + measurementId;
  const denied = {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  };
  const path = location.pathname;
  let initialized = false;
  let analyticsAllowed = false;
  let clarityTag;
  let previousFocus;

  function readPreference() {
    try {
      const value = localStorage.getItem(preferenceKey);
      if (value === 'allow' || value === 'decline') return value;
      return localStorage.getItem(previousPreferenceKey) === 'decline' ? 'decline' : null;
    } catch {
      return null;
    }
  }

  function send(name, parameters = {}) {
    if (analyticsAllowed) window.gtag('event', name, { ...parameters, send_to: measurementId });
  }

  function startAnalytics() {
    if (analyticsAllowed) return;
    analyticsAllowed = true;
    window[disableKey] = false;

    if (!initialized) {
      initialized = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('consent', 'default', denied);
      window.gtag('js', new Date());
      const tag = document.createElement('script');
      tag.async = true;
      tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
      document.head.append(tag);
    }

    const referrer = document.referrer ? new URL(document.referrer) : null;
    window.gtag('consent', 'update', { ...denied, analytics_storage: 'granted' });
    window.gtag('config', measurementId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: location.origin + path,
      page_referrer: referrer?.origin === location.origin
        ? referrer.origin + referrer.pathname
        : referrer?.origin || ''
    });
  }

  function stopAnalytics() {
    analyticsAllowed = false;
    window[disableKey] = true;
    if (initialized) window.gtag('consent', 'update', denied);

    clearCookies(['_ga', '_ga_' + measurementId.slice(2)]);
  }

  function setClarityConsent(analyticsStorage) {
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: analyticsStorage });
  }

  function startClarity() {
    if (clarityTag) return;

    window.clarity = window.clarity || function (...args) {
      (window.clarity.q ||= []).push(args);
    };
    setClarityConsent('granted');

    clarityTag = document.createElement('script');
    clarityTag.async = true;
    clarityTag.src = 'https://www.clarity.ms/tag/' + clarityProjectId;
    document.head.append(clarityTag);
  }

  function stopClarity() {
    if (clarityTag) {
      setClarityConsent('denied');
      clarityTag.remove();
    }
    clearCookies(['_clck', '_clsk']);

    // End any active recording by unloading the script's document.
    if (clarityTag) location.reload();
  }

  function clearCookies(names) {
    for (const name of names) {
      document.cookie = name + '=; Max-Age=0; Path=/';
      document.cookie = name + '=; Max-Age=0; Path=/; Domain=' + location.hostname;
    }
  }

  const banner = document.createElement('aside');
  banner.className = 'analytics-choice';
  banner.setAttribute('aria-labelledby', 'analytics-choice-title');
  banner.innerHTML = `
    <h2 id="analytics-choice-title">Analytics cookies</h2>
    <p>Allow Google Analytics and Microsoft Clarity cookies to help us understand site usage, including through session recordings and heatmaps.</p>
    <div class="analytics-choice__actions">
      <button type="button" data-analytics-choice="decline">Decline</button>
      <button type="button" data-analytics-choice="allow">Allow analytics</button>
    </div>`;

  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'analytics-settings';
  settings.textContent = 'Cookie settings';
  settings.addEventListener('click', () => {
    previousFocus = settings;
    banner.hidden = false;
    banner.querySelector('button').focus();
  });

  function applyPreference(preference) {
    if (preference === 'allow') {
      startAnalytics();
      startClarity();
    } else {
      stopAnalytics();
      stopClarity();
    }
    banner.hidden = preference !== null;
  }

  banner.addEventListener('click', event => {
    const choice = event.target.closest('[data-analytics-choice]')?.dataset.analyticsChoice;
    if (!choice) return;
    try { localStorage.setItem(preferenceKey, choice); } catch { /* Applies for this page. */ }
    applyPreference(choice);
    previousFocus?.focus({ preventScroll: true });
    previousFocus = null;
  });

  const footer = document.querySelector('.site-footer__legal');
  if (footer) footer.append(settings);
  applyPreference(readPreference());
  document.body.append(banner);
  window.addEventListener('storage', event => {
    if (event.key === preferenceKey || event.key === null) applyPreference(readPreference());
  });

  const navigationSections = new Set(['top', 'work', 'services', 'how-we-work', 'contact']);
  document.addEventListener('click', event => {
    if (!analyticsAllowed || !(event.target instanceof Element)) return;
    const control = event.target.closest('a[href], button');
    if (!control) return;

    const href = control.getAttribute('href') || '';
    const section = href.split('#')[1];
    if (href.startsWith('mailto:')) {
      const placement = control.closest('.mobile-menu') ? 'mobile_menu'
        : control.closest('.site-header') ? 'header'
        : control.closest('.site-footer') ? 'footer' : 'page';
      send('contact_click', { contact_method: 'email', contact_location: placement });
    } else if (control.matches('.portfolio-project__link')) {
      const slug = new URL(control.href).pathname.match(/\/work\/([a-z0-9-]+)\.html$/)?.[1];
      if (slug) send('case_study_open', { case_study: slug });
    } else if (control.matches('.why-work__watch')) {
      send('showreel_open');
    } else if (control.matches('.menu-toggle') && control.getAttribute('aria-expanded') === 'true') {
      send('mobile_menu_open');
    } else if (control.matches('.site-header a') && navigationSections.has(section)) {
      send('navigation_click', { section });
    } else if (control.matches('.service-capabilities__toggle, .work-step__trigger')
        && control.getAttribute('aria-expanded') === 'true') {
      send('accordion_open', { section: control.getAttribute('aria-controls') });
    } else if (control.matches('.proto-steps button')) {
      send('prototype_step_click', { prototype_step: control.textContent.trim().toLowerCase() });
    } else if (control.matches('.motion-toggle')) {
      send('motion_toggle');
    }
  });

  let lastScrollMilestone = 0;
  window.addEventListener('scroll', () => {
    if (!analyticsAllowed) return;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollable <= 0) return;
    const progress = Math.round(100 * window.scrollY / scrollable);
    for (const milestone of [25, 50, 75, 90]) {
      if (milestone <= lastScrollMilestone || progress < milestone) continue;
      lastScrollMilestone = milestone;
      send('scroll_depth', { percent_scrolled: milestone });
    }
  }, { passive: true });

  const video = document.querySelector('.why-work__dialog video');
  if (video) {
    let started = false;
    const reached = new Set();
    video.addEventListener('playing', () => {
      if (!analyticsAllowed || started) return;
      started = true;
      send('video_start', { video_title: 'Sensum showreel', video_provider: 'html5' });
    });
    video.addEventListener('timeupdate', () => {
      if (!analyticsAllowed || !started || !Number.isFinite(video.duration) || video.duration <= 0) return;
      for (const milestone of [25, 50, 75]) {
        if (reached.has(milestone) || video.currentTime / video.duration < milestone / 100) continue;
        reached.add(milestone);
        send('video_progress', { video_title: 'Sensum showreel', video_percent: milestone, video_provider: 'html5' });
      }
    });
    video.addEventListener('ended', () => {
      if (started) send('video_complete', { video_title: 'Sensum showreel', video_percent: 100, video_provider: 'html5' });
      started = false;
      reached.clear();
    });
  }
})();
