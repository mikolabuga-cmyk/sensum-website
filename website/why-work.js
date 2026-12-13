(() => {
  const section = document.querySelector('.why-work');
  const card = section?.querySelector('.benefit-card--video');
  if (!card) return;
  const preview = card.querySelector('.why-work__preview');
  const previewMotion = card.querySelector('.why-work__preview-motion');
  const previewPlay = card.querySelector('.why-work__preview-play');
  const watch = card.querySelector('.why-work__watch');
  const dialog = section.querySelector('.why-work__dialog');
  const player = dialog.querySelector('.why-work__player');
  const video = player.querySelector('video');
  const controls = player.querySelector('.why-work__video-controls');
  const sound = controls.querySelector('[data-video-control="sound"]');
  const playback = controls.querySelector('[data-video-control="playback"]');
  const seek = controls.querySelector('.why-work__seek');
  const volume = controls.querySelector('.why-work__volume');
  const time = controls.querySelector('.why-work__time');
  const status = player.querySelector('.why-work__player-status');
  const motionToggle = document.querySelector('.motion-toggle');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const fullQualityDownlink = 1.25;
  const getQuality = minimumDownlink => {
    const connection = navigator.connection;
    const downlink = connection?.downlink ?? Infinity;
    if (connection?.saveData || /2g/.test(connection?.effectiveType ?? '') || downlink < .55) return 'liteSrc';
    if (connection?.effectiveType === '3g' || downlink < minimumDownlink) return 'compactSrc';
    return 'src';
  };
  const fullFormats = [...video.querySelectorAll('source')].filter(source => video.canPlayType(source.type));
  // Prefer H.264/AAC for the full player. Keep WebM as a codec fallback.
  fullFormats.sort((first, second) => Number(second.type === 'video/mp4') - Number(first.type === 'video/mp4'));
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const imagePreview = appleMobile || /AppleWebKit\/.*Version\/.*Safari\//.test(navigator.userAgent);
  let requestedMotionSource;
  let motionLoadTimer;
  const useCompactMotion = () => {
    if (previewMotion.getAttribute('src') === previewMotion.dataset.src) {
      previewMotion.src = previewMotion.dataset.compactSrc;
    }
  };
  if (imagePreview) {
    // Safari can leave a black video layer even when the muted media clock advances.
    // The same footage plays as an image, independently of the video layer.
    preview.hidden = true;
    previewMotion.addEventListener('load', () => {
      clearTimeout(motionLoadTimer);
      previewMotion.hidden = !videoVisible || !previewMotion.hasAttribute('src');
      preloadShowreel();
    });
    previewMotion.addEventListener('error', useCompactMotion);
  }
  let sources = [];
  let sourceIndex = 0;
  let resumeTime = 0;
  let requested = false;
  let playbackStarted = false;
  let startupPlaying = false;
  let startPosition = 0;
  let startTimer;
  let generation = 0;

  const updateControls = () => {
    const loading = requested && !playbackStarted;
    controls.toggleAttribute('data-audible', !video.muted && video.volume > 0);
    controls.toggleAttribute('data-playing', playbackStarted);
    controls.toggleAttribute('data-loading', loading);
    const volumeLevel = video.muted ? 0 : video.volume;
    volume.value = volumeLevel;
    volume.style.setProperty('--volume-level', `${volumeLevel * 100}%`);
    sound.setAttribute('aria-label', video.muted || !video.volume ? 'Unmute showreel' : 'Mute showreel');
    playback.setAttribute('aria-label', loading ? 'Cancel showreel loading' : playbackStarted ? 'Pause showreel' : 'Play showreel');
  };
  const formatTime = seconds => {
    const wholeSeconds = Math.floor(seconds);
    return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, '0')}`;
  };
  const updateProgress = () => {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const elapsed = duration ? Math.min(video.currentTime, duration) : 0;
    seek.disabled = !duration;
    seek.max = duration || 1;
    seek.value = elapsed;

    const buffered = video.buffered;
    let bufferStart = 0;
    let bufferEnd = 0;
    for (let index = 0; index < buffered.length; index++) {
      if (buffered.start(index) <= elapsed && buffered.end(index) >= elapsed) {
        bufferStart = buffered.start(index);
        bufferEnd = buffered.end(index);
        break;
      }
    }
    const toPercent = seconds => duration ? `${Math.min(100, seconds / duration * 100)}%` : '0%';
    seek.style.setProperty('--seek-played', toPercent(elapsed));
    seek.style.setProperty('--seek-buffer-start', toPercent(bufferStart));
    seek.style.setProperty('--seek-buffer-end', toPercent(bufferEnd));

    const position = `${formatTime(elapsed)} / ${formatTime(duration)}`;
    seek.setAttribute('aria-valuetext', position);
    time.textContent = position;
  };
  seek.addEventListener('input', () => {
    video.currentTime = seek.valueAsNumber;
    updateProgress();
  });
  volume.addEventListener('input', () => {
    video.volume = volume.valueAsNumber;
    video.muted = !video.volume;
  });
  const pause = () => {
    requested = false;
    playbackStarted = false;
    clearTimeout(startTimer);
    generation++;
    video.pause();
    updateControls();
  };
  const selectSource = (src, time = 0) => {
    resumeTime = time;
    playbackStarted = false;
    video.src = src;
  };
  const watchStartup = (quality, delay) => {
    clearTimeout(startTimer);
    startTimer = setTimeout(() => {
      if (!requested || playbackStarted) return;
      // Only the slow-connection queue has a lower-quality fallback.
      const lowerQuality = sources.findIndex((source, index) => index > sourceIndex && source.quality !== quality);
      nextSource(lowerQuality > sourceIndex ? lowerQuality : sourceIndex + 1);
    }, delay);
  };
  const tryPlay = () => {
    const attempt = ++generation;
    const quality = sources[sourceIndex]?.quality;
    startupPlaying = false;
    startPosition = resumeTime || video.currentTime;
    watchStartup(quality, quality === 'src' ? 6500 : 12000);
    video.play().catch(error => {
      if (!requested || generation !== attempt || error.name === 'AbortError') return;
      if (error.name === 'NotSupportedError') nextSource();
      else {
        pause();
        status.hidden = false;
        status.textContent = 'Tap Play to retry the showreel.';
      }
    });
  };
  const nextSource = (index = sourceIndex + 1) => {
    if (!requested || !dialog.open) return;
    clearTimeout(startTimer);
    sourceIndex = index;
    const alternative = sources[sourceIndex];
    if (alternative) {
      selectSource(alternative.url, resumeTime || video.currentTime);
      updateControls();
      tryPlay();
    } else {
      pause();
      status.hidden = false;
      status.textContent = 'The showreel could not play. Try again.';
    }
  };
  const prepareSources = () => {
    const quality = getQuality(fullQualityDownlink);
    const qualities = quality === 'compactSrc' ? [quality, 'liteSrc'] : [quality];
    sources = qualities.flatMap(tier => fullFormats
      .map(source => ({ quality: tier, url: source.dataset[tier] }))
      .filter(source => source.url));
    sourceIndex = 0;
    selectSource(sources[0]?.url ?? watch.href);
  };
  const play = () => {
    requested = true;
    status.hidden = true;
    if (!sources[sourceIndex] || !video.hasAttribute('src')) prepareSources();
    updateControls();
    tryPlay();
  };
  const togglePlayback = () => { if (requested) pause(); else play(); };
  playback.addEventListener('click', togglePlayback);
  video.addEventListener('click', togglePlayback);
  sound.addEventListener('click', () => {
    if (!video.volume) {
      video.volume = 1;
      video.muted = false;
    } else video.muted = !video.muted;
  });
  video.addEventListener('volumechange', updateControls);
  video.addEventListener('pause', () => {
    if (playbackStarted && video.paused) pause();
  });
  video.addEventListener('ended', () => {
    if (dialog.hasAttribute('data-inline')) dialog.close();
    else pause();
  });
  video.addEventListener('playing', () => {
    if (!dialog.open || !requested) { video.pause(); return; }
    // WebKit can announce playback while the media clock is still stuck at zero.
    if (appleMobile && !playbackStarted && !startupPlaying) {
      startupPlaying = true;
      watchStartup(sources[sourceIndex]?.quality, 2500);
    }
  });
  video.addEventListener('timeupdate', () => {
    if (!requested || playbackStarted || video.paused || video.seeking || video.currentTime === startPosition) return;
    playbackStarted = true;
    clearTimeout(startTimer);
    updateControls();
  });
  video.addEventListener('error', () => {
    if (video.error) nextSource();
  });
  video.addEventListener('loadedmetadata', () => {
    if (resumeTime > 0) video.currentTime = Math.min(resumeTime, video.duration);
    resumeTime = 0;
  });
  video.addEventListener('seeking', () => {
    if (!playbackStarted) startPosition = video.currentTime;
  });
  for (const event of ['timeupdate', 'durationchange', 'progress', 'seeked', 'emptied']) {
    video.addEventListener(event, updateProgress);
  }

  const scrollMotion = matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)');
  const wideLayout = matchMedia('(min-width: 1024px)');
  const phoneLayout = matchMedia('(max-width: 767px)');
  const videoLayout = card.parentElement;
  const clampProgress = value => Math.min(1, Math.max(0, value));
  const revealEnabled = () => scrollMotion.matches && wideLayout.matches && motionToggle?.dataset.paused !== 'true';
  let frame = 0;
  let nearViewport = false;
  let previewNear = false;
  let videoVisible = false;
  let lastReveal;

  const paintFrame = () => {
    frame = 0;
    if (!revealEnabled()) return;
    const { top } = videoLayout.getBoundingClientRect();
    const reveal = clampProgress((.95 - top / innerHeight) / .85).toFixed(4);
    if (reveal !== lastReveal) {
      card.style.setProperty('--showreel-reveal', reveal);
      lastReveal = reveal;
    }
  };
  const scheduleFrame = () => {
    if (!nearViewport || !revealEnabled()) return;
    // Safari can suspend animation frames while a focused window is reported hidden.
    if (document.hidden && document.hasFocus()) {
      cancelAnimationFrame(frame);
      paintFrame();
    } else if (!frame) {
      frame = requestAnimationFrame(paintFrame);
    }
  };
  const previewFormats = [...preview.querySelectorAll('source')].filter(source => preview.canPlayType(source.type));
  let previewSources = [];
  let previewSourceIndex = 0;
  let previewAttempt = 0;
  let previewTimer;
  let previewPosition = 0;
  // Safari can report a focused document as hidden even while its window is onscreen.
  const previewMotionAllowed = () => !dialog.open &&
    !document.documentElement.hasAttribute('data-loading') &&
    !reducedMotion.matches && !navigator.connection?.saveData && motionToggle?.dataset.paused !== 'true';
  const previewAllowed = () => (!document.hidden || document.hasFocus()) && previewMotionAllowed();
  const selectPreview = () => {
    preview.muted = true;
    preview.src = previewSources[previewSourceIndex];
  };
  const preparePreview = () => {
    if (preview.hasAttribute('src')) return true;
    const quality = getQuality(.75);
    const tiers = quality === 'liteSrc' ? ['liteSrc'] : ['compactSrc', 'liteSrc'];
    if (quality === 'src' && wideLayout.matches) tiers.unshift('src');
    previewSources = tiers.flatMap(tier => previewFormats.map(format => format.dataset[tier]).filter(Boolean));
    if (!previewSources.length) return false;
    previewSourceIndex = 0;
    preview.preload = 'auto';
    selectPreview();
    return true;
  };
  const stopPreviewAttempt = () => {
    clearTimeout(previewTimer);
    previewAttempt++;
  };
  const previewBufferAhead = () => {
    for (let index = 0; index < preview.buffered.length; index++) {
      if (preview.buffered.start(index) <= preview.currentTime && preview.buffered.end(index) > preview.currentTime) {
        return preview.buffered.end(index) - preview.currentTime;
      }
    }
    return 0;
  };
  const startPreview = () => {
    if (!videoVisible || !previewAllowed()) return;
    if (!preparePreview()) return;
    if (!preview.paused) return;
    stopPreviewAttempt();
    const attempt = previewAttempt;
    const start = preview.currentTime;
    const fail = blocked => {
      if (attempt !== previewAttempt || !videoVisible || !previewAllowed()) return;
      stopPreviewAttempt();
      if (blocked || previewSourceIndex + 1 >= previewSources.length) {
        preview.pause();
        previewPlay.hidden = false;
        return;
      }
      previewSourceIndex++;
      selectPreview();
      startPreview();
    };
    preview.muted = true;
    preview.play().catch(error => {
      if (error.name !== 'AbortError') fail(error.name === 'NotAllowedError');
    });
    // Keep buffering the selected quality if the network is slow to deliver a frame.
    previewTimer = setTimeout(() => {
      if (preview.currentTime === start || preview.paused) previewPlay.hidden = false;
    }, 5000);
  };
  const startBufferedPreview = () => {
    if (imagePreview || !videoVisible || !previewAllowed() || !preparePreview() || preview.seeking) return;
    if (preview.error || previewBufferAhead() >= Math.min(2.5, preview.duration - preview.currentTime)) startPreview();
  };
  const releaseDownload = media => {
    if (!media.hasAttribute('src')) return;
    media.preload = 'none';
    media.removeAttribute('src');
    media.load();
  };
  const syncPreview = () => {
    const shouldWarm = previewNear && scrollY > 0;
    if (!previewNear && !videoVisible && !dialog.open && videoLayout.getBoundingClientRect().bottom <= 0) {
      if (!imagePreview && preview.hasAttribute('src')) {
        previewPosition = preview.currentTime;
        releaseDownload(preview);
      }
      releaseDownload(video);
    }
    if (imagePreview) {
      if ((shouldWarm || videoVisible) && previewMotionAllowed()) {
        const source = wideLayout.matches ? previewMotion.dataset.src :
          phoneLayout.matches ? previewMotion.dataset.smallSrc : previewMotion.dataset.compactSrc;
        if (requestedMotionSource !== source) {
          requestedMotionSource = source;
          clearTimeout(motionLoadTimer);
          previewMotion.src = source;
        }
        const ready = previewMotion.complete && previewMotion.naturalWidth > 0;
        previewMotion.hidden = !videoVisible || !ready;
        if (videoVisible && !ready && previewMotion.getAttribute('src') === previewMotion.dataset.src) {
          clearTimeout(motionLoadTimer);
          motionLoadTimer = setTimeout(useCompactMotion, 7500);
        }
      } else {
        requestedMotionSource = undefined;
        clearTimeout(motionLoadTimer);
        previewMotion.hidden = true;
        previewMotion.removeAttribute('src');
      }
      return;
    }
    if (shouldWarm && previewAllowed()) preparePreview();
    if (videoVisible && previewAllowed()) {
      startBufferedPreview();
    } else {
      stopPreviewAttempt();
      preview.pause();
      previewPlay.hidden = true;
    }
  };
  preview.addEventListener('timeupdate', () => {
    if (!preview.paused && preview.currentTime > 0) {
      clearTimeout(previewTimer);
      previewPlay.hidden = true;
    }
  });
  preview.addEventListener('loadedmetadata', () => {
    if (!previewPosition) return;
    preview.currentTime = Math.min(previewPosition, preview.duration);
    previewPosition = 0;
  });
  for (const event of ['progress', 'canplaythrough', 'seeked', 'error']) {
    preview.addEventListener(event, startBufferedPreview);
  }
  previewPlay.addEventListener('click', () => {
    if (preview.error) {
      preview.removeAttribute('src');
      preview.load();
    }
    startPreview();
  });
  let preloadIntent = false;
  const preloadShowreel = () => {
    const quality = getQuality(fullQualityDownlink);
    if (typeof dialog.showModal !== 'function' || document.hidden || dialog.open ||
        document.documentElement.hasAttribute('data-loading') ||
        quality === 'liteSrc' || video.hasAttribute('src') || (!previewNear && !preloadIntent)) return;
    const bounds = videoLayout.getBoundingClientRect();
    if (bounds.bottom <= 0 || (!preloadIntent && bounds.top > innerHeight + 1200)) return;
    const previewHasBuffer = imagePreview ? previewMotion.complete && previewMotion.naturalWidth > 0 :
      previewBufferAhead() >= 5;
    if (previewMotionAllowed() && !previewHasBuffer && !preloadIntent) return;
    // Buffer the same element that receives the user's click.
    video.preload = quality === 'src' ? 'auto' : 'metadata';
    prepareSources();
  };
  preview.addEventListener('progress', preloadShowreel);

  if (typeof dialog.showModal === 'function') {
    let controlsTimer;
    let transition = [];
    const backdrop = dialog.querySelector('.why-work__player-backdrop');
    const playerFrame = player.querySelector('.why-work__player-frame');
    const sizeButton = controls.querySelector('[data-video-control="size"]');
    const expandedClip = 'inset(0 round 0px)';
    const inlineClip = 'inset(0 round 12px)';
    const stopTransition = () => {
      for (const animation of transition) animation.cancel();
      transition = [];
      delete dialog.dataset.transition;
    };
    const previewGeometry = () => ({
      bounds: card.getBoundingClientRect(),
      clipPath: getComputedStyle(card).clipPath
    });
    const animatePlayer = (direction, geometry, finish) => {
      const frame = playerFrame.getBoundingClientRect();
      const { bounds, clipPath } = geometry;
      if (reducedMotion.matches || !video.animate || !frame.width || !frame.height ||
          !bounds.width || bounds.bottom <= 0 || bounds.top >= innerHeight) {
        stopTransition();
        finish();
        return;
      }
      const mappedFrame = {
        transform: `translate(${bounds.left - frame.left}px, ${bounds.top - frame.top}px) scale(${bounds.width / frame.width}, ${bounds.height / frame.height})`,
        clipPath: clipPath === 'none' ? inlineClip : clipPath
      };
      const returning = direction === 'closing' || direction === 'docking';
      const current = getComputedStyle(video);
      const start = returning ? {
        transform: current.transform,
        clipPath: current.clipPath === 'none' ? expandedClip : current.clipPath
      } : mappedFrame;
      const restingFrame = { transform: 'none', clipPath: expandedClip };
      const backdropStart = geometry.backdropOpacity ?? Number(getComputedStyle(backdrop).opacity);
      const backdropEnd = returning ? 0 : 1;

      stopTransition();
      dialog.dataset.transition = direction;
      const timing = {
        duration: direction === 'opening' ? 420 : 340,
        easing: 'cubic-bezier(.22, 1, .36, 1)',
        fill: 'both'
      };
      const animations = [
        video.animate([start, returning ? mappedFrame : restingFrame], timing),
        backdrop.animate({ opacity: [backdropStart, backdropEnd] }, timing)
      ];
      transition = animations;
      Promise.all(animations.map(animation => animation.finished)).then(() => {
        if (transition !== animations) return;
        finish();
        stopTransition();
      }).catch(() => { /* Closing can replace an opening animation in progress. */ });
    };
    const closePlayer = event => {
      event.preventDefault();
      if (dialog.dataset.transition === 'closing') return;
      pause();
      if (dialog.hasAttribute('data-inline')) dialog.close();
      else animatePlayer('closing', previewGeometry(), () => dialog.close());
    };

    dialog.querySelector('form[method="dialog"]').addEventListener('submit', closePlayer);
    dialog.addEventListener('cancel', closePlayer);
    const showControls = () => {
      controls.removeAttribute('data-idle');
      clearTimeout(controlsTimer);
      controlsTimer = setTimeout(() => controls.setAttribute('data-idle', ''), 1000);
    };
    const switchPlayerMode = inline => {
      // Change dialog modality without replacing or resetting the playing video.
      dialog.close();
      dialog.toggleAttribute('data-inline', inline);
      if (inline) dialog.show();
      else dialog.showModal();
      sizeButton.setAttribute('aria-label', inline ? 'Expand showreel' : 'Collapse showreel');
      sizeButton.focus({ preventScroll: true });
    };
    sizeButton.addEventListener('click', () => {
      if (dialog.dataset.transition) return;
      if (dialog.hasAttribute('data-inline')) {
        const geometry = { bounds: video.getBoundingClientRect(), clipPath: inlineClip, backdropOpacity: 0 };
        switchPlayerMode(false);
        animatePlayer('expanding', geometry, showControls);
      } else {
        const bounds = videoLayout.getBoundingClientRect();
        animatePlayer('docking', { bounds, clipPath: inlineClip }, () => {
          if (video.ended) {
            dialog.close();
            return;
          }
          switchPlayerMode(true);
          showControls();
        });
      }
    });
    video.addEventListener('playing', showControls);
    player.addEventListener('pointermove', event => {
      if (event.pointerType === 'mouse') showControls();
    }, { passive: true });
    watch.setAttribute('aria-haspopup', 'dialog');
    watch.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (dialog.open) return;
      const geometry = previewGeometry();
      dialog.showModal();
      watch.inert = true;
      syncPreview();
      if (appleMobile) {
        // Release the inline video's decoder and media session before the audible player starts.
        if (preview.hasAttribute('src')) {
          preview.removeAttribute('src');
          preview.load();
        }
      }
      video.muted = false;
      if (!video.volume) video.volume = 1;
      if (video.currentTime) video.currentTime = 0;
      play();
      animatePlayer('opening', { ...geometry, backdropOpacity: 0 }, showControls);
      showControls();
    });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      clearTimeout(controlsTimer);
      stopTransition();
      dialog.removeAttribute('data-inline');
      watch.inert = false;
      sizeButton.setAttribute('aria-label', 'Collapse showreel');
      pause();
      video.preload = 'none';
      video.removeAttribute('src');
      video.load();
      status.hidden = true;
      syncPreview();
      preloadShowreel();
    });
  }

  paintFrame();
  scrollMotion.addEventListener('change', scheduleFrame);
  wideLayout.addEventListener('change', scheduleFrame);
  if (imagePreview) {
    phoneLayout.addEventListener('change', syncPreview);
    wideLayout.addEventListener('change', syncPreview);
  }
  reducedMotion.addEventListener('change', syncPreview);
  const warmOnFirstScroll = () => {
    if (scrollY <= 0) return;
    window.removeEventListener('scroll', warmOnFirstScroll);
    syncPreview();
  };
  window.addEventListener('scroll', warmOnFirstScroll, { passive: true });
  window.addEventListener('scroll', scheduleFrame, { passive: true });
  window.addEventListener('resize', scheduleFrame, { passive: true });
  document.addEventListener('visibilitychange', syncPreview);
  document.addEventListener('site-loader-ready', syncPreview);
  document.addEventListener('visibilitychange', preloadShowreel);
  document.addEventListener('site-loader-ready', preloadShowreel);
  window.addEventListener('pageshow', syncPreview);
  window.addEventListener('focus', syncPreview);
  if (typeof dialog.showModal === 'function') {
    const warmOnIntent = () => {
      preloadIntent = true;
      preloadShowreel();
    };
    watch.addEventListener('pointerenter', warmOnIntent, { once: true });
    watch.addEventListener('focus', warmOnIntent, { once: true });
  }
  motionToggle?.addEventListener('click', () => {
    scheduleFrame();
    syncPreview();
  });
  if ('IntersectionObserver' in window) {
    const revealVisibility = new IntersectionObserver(([entry]) => {
      nearViewport = entry.isIntersecting;
      scheduleFrame();
    }, { rootMargin: '100px' });
    revealVisibility.observe(videoLayout);
    const videoVisibility = new IntersectionObserver(([entry]) => {
      videoVisible = entry.isIntersecting && entry.intersectionRatio >= .25;
      syncPreview();
      if (videoVisible) preloadShowreel();
    }, { threshold: .25 });
    videoVisibility.observe(card);
    const preloadVisibility = new IntersectionObserver(([entry]) => {
      previewNear = entry.isIntersecting;
      syncPreview();
      preloadShowreel();
    }, { rootMargin: '0px 0px 2100px' });
    preloadVisibility.observe(videoLayout);
  }
})();
