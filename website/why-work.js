(() => {
  const section = document.querySelector('.why-work');
  const card = section?.querySelector('.benefit-card--video');
  if (!card) return;
  const preview = card.querySelector('.why-work__preview');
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
  const getQuality = minimumDownlink => {
    const connection = navigator.connection;
    const downlink = connection?.downlink ?? Infinity;
    if (connection?.saveData || /2g/.test(connection?.effectiveType ?? '') || downlink < .55) return 'liteSrc';
    if (connection?.effectiveType === '3g' || downlink < minimumDownlink) return 'compactSrc';
    return 'src';
  };
  const fullFormats = [...video.querySelectorAll('source')].filter(source => video.canPlayType(source.type));
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (appleMobile) {
    // Start with the native H.264/AAC path on iOS, including iPads using a desktop user agent.
    fullFormats.sort((first, second) => Number(second.type === 'video/mp4') - Number(first.type === 'video/mp4'));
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
      // A stalled request can have no metadata or buffered data. Prefer a smaller file.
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
    const quality = getQuality(5);
    const qualities = ['src', 'compactSrc', 'liteSrc'];
    sources = qualities.slice(qualities.indexOf(quality)).flatMap(tier => fullFormats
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
  const videoLayout = card.parentElement;
  const clampProgress = value => Math.min(1, Math.max(0, value));
  const revealEnabled = () => scrollMotion.matches && wideLayout.matches && motionToggle?.dataset.paused !== 'true';
  let frame = 0;
  let nearViewport = false;
  let videoVisible = false;
  let watchPointer = null;
  let pointerFrameTime = 0;

  const paintFrame = time => {
    frame = 0;
    const revealActive = revealEnabled();
    if (!revealActive && !watchPointer) return;

    const { left, top } = videoLayout.getBoundingClientRect();
    if (revealActive) {
      const reveal = clampProgress((.95 - top / innerHeight) / .85);
      card.style.setProperty('--showreel-reveal', reveal.toFixed(4));
    }
    if (watchPointer) {
      // Ease in viewport coordinates so scrolling never adds lag to the cursor.
      const pointer = watchPointer;
      const dx = pointer.targetX - pointer.x;
      const dy = pointer.targetY - pointer.y;
      const distance = Math.hypot(dx, dy);
      const positionSettled = distance < .5;
      const elapsed = pointerFrameTime ? Math.min(time - pointerFrameTime, 48) : 16;
      const dt = Math.min(elapsed / 1000, .032);
      const ease = positionSettled ? 1 : 1 - Math.exp(-elapsed / 65);
      pointer.x += dx * ease;
      pointer.y += dy * ease;

      // Move the whole button as a unit and let its momentum settle at the cursor.
      const followX = pointer.targetX - pointer.displayX;
      const followY = pointer.targetY - pointer.displayY;
      const followSettled = Math.hypot(followX, followY) < .5 &&
        Math.hypot(pointer.displayVX, pointer.displayVY) < 4;
      if (followSettled) {
        pointer.displayX = pointer.targetX;
        pointer.displayY = pointer.targetY;
        pointer.displayVX = pointer.displayVY = 0;
      } else {
        const followDrag = Math.exp(-18 * dt);
        pointer.displayVX = (pointer.displayVX + followX * 150 * dt) * followDrag;
        pointer.displayVY = (pointer.displayVY + followY * 150 * dt) * followDrag;
        pointer.displayX += pointer.displayVX * dt;
        pointer.displayY += pointer.displayVY * dt;
      }

      // The light trails the circle's movement, then swings back with a damped spring.
      if (distance > 1) {
        // The stretch axis is the same in both directions, so reversals don't flip it.
        const heading = Math.atan2(dy, dx) * 180 / Math.PI;
        const turn = (heading - pointer.dropAxis + 450) % 180 - 90;
        pointer.dropAxis = (pointer.dropAxis + turn * (1 - Math.exp(-elapsed / 82)) + 270) % 180 - 90;
      }
      const stretchTarget = positionSettled ? 0 : Math.min(.16, distance * .007);
      pointer.dropVelocity = (pointer.dropVelocity + (stretchTarget - pointer.dropStretch) * 90 * dt) * Math.exp(-10 * dt);
      pointer.dropStretch += pointer.dropVelocity * dt;
      const dropSettled = positionSettled && Math.abs(pointer.dropStretch) < .002 && Math.abs(pointer.dropVelocity) < .018;
      if (dropSettled) pointer.dropStretch = pointer.dropVelocity = 0;
      const targetX = Math.max(-20, Math.min(20, -dx * .38));
      const targetY = Math.max(-13, Math.min(13, -dy * .3));
      const damping = Math.exp(-12 * dt);
      pointer.liquidVX = (pointer.liquidVX + (targetX - pointer.liquidX) * 84 * dt) * damping;
      pointer.liquidVY = (pointer.liquidVY + (targetY - pointer.liquidY) * 84 * dt) * damping;
      pointer.liquidX += pointer.liquidVX * dt;
      pointer.liquidY += pointer.liquidVY * dt;
      const liquidSettled = Math.hypot(pointer.liquidX, pointer.liquidY) < .25 &&
        Math.hypot(pointer.liquidVX, pointer.liquidVY) < 2;
      if (positionSettled && liquidSettled) {
        pointer.liquidX = pointer.liquidY = pointer.liquidVX = pointer.liquidVY = 0;
      }
      const orbitActive = time < pointer.orbitUntil;
      const orbitTarget = orbitActive ? pointer.orbitTarget : 0;
      // Turn along the shortest arc and carry angular momentum into the return.
      const orbitDelta = (orbitTarget - pointer.orbit + 540) % 360 - 180;
      const orbitSettled = !orbitActive && Math.abs(orbitDelta) < .5 && Math.abs(pointer.orbitVelocity) < 3;
      if (orbitSettled) {
        pointer.orbit = pointer.orbitVelocity = 0;
      } else {
        const pull = orbitActive ? 26 : 20;
        const drag = Math.exp(-(orbitActive ? 9 : 7.6) * dt);
        pointer.orbitVelocity = (pointer.orbitVelocity + orbitDelta * pull * dt) * drag;
        pointer.orbit = (pointer.orbit + pointer.orbitVelocity * dt + 540) % 360 - 180;
      }
      const settled = followSettled && positionSettled && liquidSettled && orbitSettled && dropSettled;
      watch.style.setProperty('--watch-liquid-x', `${pointer.liquidX}px`);
      watch.style.setProperty('--watch-liquid-y', `${pointer.liquidY}px`);
      watch.style.setProperty('--watch-liquid-angle', `${pointer.orbit + pointer.liquidX * .2}deg`);
      watch.style.setProperty('--watch-drop-stretch', pointer.dropStretch);
      watch.style.setProperty('--watch-drop-axis', `${pointer.dropAxis}deg`);
      watch.style.setProperty('--watch-x', `${pointer.displayX - left}px`);
      watch.style.setProperty('--watch-y', `${pointer.displayY - card.getBoundingClientRect().top}px`);
      pointerFrameTime = settled ? 0 : time;
      if (!settled) scheduleFrame();
    }
  };
  const scheduleFrame = () => {
    if (!frame && (watchPointer || (nearViewport && revealEnabled()))) {
      frame = requestAnimationFrame(paintFrame);
    }
  };
  const syncPreview = () => {
    if (!videoVisible || document.hidden || dialog.open || document.documentElement.hasAttribute('data-loading') ||
        reducedMotion.matches || navigator.connection?.saveData || motionToggle?.dataset.paused === 'true') {
      preview.pause();
      return;
    }
    const formats = [...preview.querySelectorAll('source')];
    if (!formats[0].hasAttribute('src')) {
      const quality = getQuality(2.5) === 'src' ? 'src' : 'liteSrc';
      for (const format of formats) format.src = format.dataset[quality];
      preview.load();
    }
    if (preview.paused) preview.play().catch(() => { /* Leave the poster visible if autoplay is blocked. */ });
  };
  let preloadNear = false;
  const preloadShowreel = () => {
    if (!preloadNear || document.hidden || dialog.open || video.hasAttribute('src') ||
        document.documentElement.hasAttribute('data-loading') || getQuality(5) === 'liteSrc') return;
    // Warm the same element the click will play. The browser can stop at metadata.
    video.preload = 'metadata';
    prepareSources();
  };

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
      preview.pause();
      if (appleMobile) {
        // Release the inline video's decoder and media session before the audible player starts.
        const formats = preview.querySelectorAll('source[src]');
        if (formats.length) {
          for (const format of formats) format.removeAttribute('src');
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
    });
  }
  const trackPointer = event => {
    if (event.pointerType === 'touch' || reducedMotion.matches) return;
    const { clientX, clientY } = event;
    watchPointer ??= {
      x: clientX, y: clientY, targetX: clientX, targetY: clientY,
      displayX: clientX, displayY: clientY, displayVX: 0, displayVY: 0,
      liquidX: 0, liquidY: 0, liquidVX: 0, liquidVY: 0,
      orbit: 0, orbitVelocity: 0, orbitTarget: 0, orbitUntil: 0,
      dropAxis: 0, dropStretch: 0, dropVelocity: 0
    };
    const dx = clientX - watchPointer.targetX;
    const dy = clientY - watchPointer.targetY;
    const distance = Math.hypot(dx, dy);
    if (distance >= 2) {
      watchPointer.orbitTarget = Math.atan2(dy, dx) * 180 / Math.PI - 90;
      watchPointer.orbitUntil = performance.now() + 320;
    }
    // Give abrupt moves a kick while leaving small pointer movements to the spring.
    const impulse = Math.min(3.2, 200 / Math.max(distance, 1)) * clampProgress((distance - 10) / 25);
    watchPointer.liquidVX -= dx * impulse;
    watchPointer.liquidVY -= dy * impulse;
    watchPointer.targetX = clientX;
    watchPointer.targetY = clientY;
    scheduleFrame();
  };
  watch.addEventListener('pointerenter', trackPointer);
  watch.addEventListener('pointermove', trackPointer, { passive: true });
  const resetPointer = () => {
    watchPointer = null;
    pointerFrameTime = 0;
    for (const property of [
      '--watch-x', '--watch-y', '--watch-liquid-x', '--watch-liquid-y', '--watch-liquid-angle',
      '--watch-drop-stretch', '--watch-drop-axis'
    ]) {
      watch.style.removeProperty(property);
    }
  };
  watch.addEventListener('pointerleave', resetPointer);

  paintFrame();
  scrollMotion.addEventListener('change', scheduleFrame);
  wideLayout.addEventListener('change', scheduleFrame);
  reducedMotion.addEventListener('change', () => {
    resetPointer();
    syncPreview();
  });
  window.addEventListener('scroll', scheduleFrame, { passive: true });
  window.addEventListener('resize', scheduleFrame, { passive: true });
  document.addEventListener('visibilitychange', syncPreview);
  document.addEventListener('site-loader-ready', syncPreview);
  document.addEventListener('visibilitychange', preloadShowreel);
  document.addEventListener('site-loader-ready', preloadShowreel);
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
    }, { threshold: .25 });
    videoVisibility.observe(card);
    if (typeof dialog.showModal === 'function') {
      const preloadVisibility = new IntersectionObserver(([entry]) => {
        preloadNear = entry.isIntersecting;
        preloadShowreel();
      }, { rootMargin: '640px 0px' });
      preloadVisibility.observe(videoLayout);
    }
  }
})();
