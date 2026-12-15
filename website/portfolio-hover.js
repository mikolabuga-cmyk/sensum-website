(() => {
  'use strict';
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 767px), (hover: none) and (pointer: coarse)');
  const previews = document.querySelectorAll('.portfolio-project__preview');
  const canHoverPlay = () => !mobile.matches && finePointer.matches && !reducedMotion.matches && !document.hidden;
  const viewportPreviews = new Map();
  const autoplayThreshold = .35;
  const warmupObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    const connection = navigator.connection;
    if (!canHoverPlay() || connection?.saveData || /2g/.test(connection?.effectiveType ?? '')) return;
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      const video = target.querySelector('video');
      if (video.preload === 'none') video.preload = 'metadata';
    }
  }, { rootMargin: '0px 0px 1400px' }) : null;
  let stopActivePreview;

  function updateMobilePreview() {
    if (!mobile.matches) return;
    let best;
    if (!reducedMotion.matches && !document.hidden && !navigator.connection?.saveData) {
      for (const preview of viewportPreviews.values()) {
        if (preview.ratio >= autoplayThreshold && (!best || preview.ratio > best.ratio)) best = preview;
      }
    }
    if (best) best.play(true);
    else stopActivePreview?.();
  }

  const viewportObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const preview = viewportPreviews.get(entry.target);
      preview.ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
      if (!mobile.matches && !entry.isIntersecting && stopActivePreview === preview.stop) preview.stop();
    }
    updateMobilePreview();
  }, { threshold: [0, autoplayThreshold, .55, .75, 1] }) : null;
  const reset = preview => {
    preview.dataset.hoverActive = 'false';
    preview.dataset.hoverTracking = 'false';
    const label = preview.querySelector('.portfolio-project__hover');
    label?.style.removeProperty('left');
    label?.style.removeProperty('top');
  };

  previews.forEach(preview => {
    const screen = preview.querySelector('.portfolio-project__video-screen');
    if (screen) setupVideoPreview(preview, screen);
    const label = preview.querySelector('.portfolio-project__hover');
    if (!label) return;
    const update = event => {
      if (mobile.matches || !finePointer.matches || event.pointerType === 'touch') return;
      preview.dataset.hoverActive = 'true';
      if (reducedMotion.matches) return;
      const bounds = preview.getBoundingClientRect();
      // Offset the circle below/right of the native hand pointer, while keeping it inside the preview.
      const insetX = Math.min(bounds.width / 2, 46);
      const insetY = Math.min(bounds.height / 2, 46);
      const x = Math.max(insetX, Math.min(bounds.width - insetX, event.clientX - bounds.left + 28));
      const y = Math.max(insetY, Math.min(bounds.height - insetY, event.clientY - bounds.top + 28));
      label.style.left = `${x}px`;
      label.style.top = `${y}px`;
      preview.dataset.hoverTracking = 'true';
    };
    preview.addEventListener('pointerenter', update);
    preview.addEventListener('pointermove', update);
    preview.addEventListener('pointerleave', () => reset(preview));
    preview.addEventListener('pointercancel', () => reset(preview));
  });

  function setupVideoPreview(preview, screen) {
    const video = screen.querySelector('video');
    let playRequest;
    warmupObserver?.observe(screen);
    viewportPreviews.set(preview, { play, stop, ratio: 0 });
    viewportObserver?.observe(preview);

    function stop() {
      if (stopActivePreview === stop) stopActivePreview = undefined;
      playRequest = undefined;
      screen.removeAttribute('data-playing');
      video.pause();
    }

    function play(loop) {
      if (stopActivePreview === stop) return;
      stopActivePreview?.();
      stopActivePreview = stop;
      video.loop = loop;
      if (!loop && video.currentTime > 0) video.currentTime = 0;
      const request = video.play();
      playRequest = request;
      request.catch(() => {
        if (playRequest === request && video.paused) stop();
      });
    }

    preview.addEventListener('pointerenter', event => {
      if (canHoverPlay() && event.pointerType !== 'touch') play(false);
    });
    video.addEventListener('playing', () => {
      if (stopActivePreview === stop) screen.setAttribute('data-playing', '');
    });
    video.addEventListener('ended', stop);
    const stopHover = () => { if (!mobile.matches && stopActivePreview === stop) stop(); };
    preview.addEventListener('pointerleave', stopHover);
    preview.addEventListener('pointercancel', stopHover);
  }
  function syncPlayback() {
    stopActivePreview?.();
    updateMobilePreview();
  }
  mobile.addEventListener('change', syncPlayback);
  finePointer.addEventListener('change', syncPlayback);
  reducedMotion.addEventListener('change', syncPlayback);
  document.addEventListener('visibilitychange', syncPlayback);
  window.addEventListener('blur', () => { if (!mobile.matches) stopActivePreview?.(); });
  const resetAll = () => previews.forEach(reset);
  finePointer.addEventListener('change', resetAll);
  reducedMotion.addEventListener('change', resetAll);
  window.addEventListener('blur', resetAll);
  window.addEventListener('scroll', resetAll, { passive: true });
})();
