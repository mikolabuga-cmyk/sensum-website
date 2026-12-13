(() => {
  'use strict';
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const previews = document.querySelectorAll('.portfolio-project__preview');
  const canHoverPlay = () => finePointer.matches && !reducedMotion.matches && !document.hidden;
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
      if (!finePointer.matches || event.pointerType === 'touch') return;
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
    warmupObserver?.observe(screen);
    if (typeof IntersectionObserver === 'function') {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) stop();
      });
      observer.observe(preview);
    }

    function stop() {
      if (stopActivePreview === stop) stopActivePreview = undefined;
      screen.removeAttribute('data-playing');
      video.pause();
    }

    preview.addEventListener('pointerenter', event => {
      if (!canHoverPlay() || event.pointerType === 'touch') return;
      stopActivePreview?.();
      stopActivePreview = stop;
      if (video.currentTime > 0) video.currentTime = 0;
      video.play().catch(() => {
        if (video.paused && stopActivePreview === stop) stop();
      });
    });
    video.addEventListener('playing', () => {
      if (stopActivePreview === stop) screen.setAttribute('data-playing', '');
    });
    video.addEventListener('ended', stop);
    preview.addEventListener('pointerleave', stop);
    preview.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    finePointer.addEventListener('change', stop);
    reducedMotion.addEventListener('change', stop);
  }
  const resetAll = () => previews.forEach(reset);
  finePointer.addEventListener('change', resetAll);
  reducedMotion.addEventListener('change', resetAll);
  window.addEventListener('blur', resetAll);
  window.addEventListener('scroll', resetAll, { passive: true });
})();
