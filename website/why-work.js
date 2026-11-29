import { createCardSurfaces } from './why-work-surface.js?v=20261127-showreel-corner';
import { cardOrbitPose, cardPointerPose, cardFloatPose } from './why-work-orbit.js?v=20261105-gallery-exit';

(async () => {
  const section = document.querySelector('.why-work');
  if (!section) return;
  const narrative = section.closest('.narrative');
  const scene = section.querySelector('.why-work__scene');
  const cards = [...section.querySelectorAll('.benefit-card')];
  const video = cards.at(-1)?.querySelector('video');
  const motionControl = document.querySelector('.motion-toggle');
  const controls = section.querySelector('.why-work__video-controls');
  let playbackPreference;
  let togglePlayback;
  if (video && controls) {
    const soundButton = controls.querySelector('[data-video-control="sound"]');
    const playbackButton = controls.querySelector('[data-video-control="playback"]');
    const progressRing = playbackButton.querySelector('.why-work__video-progress circle');
    const updateProgress = () => {
      const progress = Number.isFinite(video.duration) && video.duration > 0
        ? Math.min(1, Math.max(0, video.currentTime / video.duration))
        : 0;
      progressRing.setAttribute('stroke-dashoffset', 100 * (1 - progress));
    };
    const updateControls = () => {
      controls.toggleAttribute('data-audible', !video.muted);
      controls.toggleAttribute('data-playing', !video.paused);
      soundButton.setAttribute('aria-label', video.muted ? 'Unmute showreel' : 'Mute showreel');
      playbackButton.setAttribute('aria-label', video.paused ? 'Play showreel' : 'Pause showreel');
    };
    soundButton.addEventListener('click', () => { video.muted = !video.muted; });
    togglePlayback = () => {
      playbackPreference = video.paused;
      if (playbackPreference) video.play().catch(updateControls);
      else video.pause();
    };
    playbackButton.addEventListener('click', togglePlayback);
    video.addEventListener('click', togglePlayback);
    for (const event of ['play', 'pause', 'volumechange', 'ended']) video.addEventListener(event, updateControls);
    for (const event of ['timeupdate', 'durationchange', 'seeked', 'pause', 'ended', 'emptied']) {
      video.addEventListener(event, updateProgress);
    }
    motionControl?.addEventListener('click', () => { playbackPreference = undefined; });
    updateControls();
    updateProgress();
    video.parentElement.append(controls);
    video.controls = false;
    controls.hidden = false;
  }
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const finalCenter = (cards.length - 1 + 1.8) / (cards.length - 1 + 3.6);
  await document.fonts.ready;
  // Decode before creating GPU textures; a failed asset leaves the normal image layout.
  try {
    await Promise.all(cards.map(card => card.querySelector('img')?.decode()));
  } catch { return; }
  const media = gsap.matchMedia();
  media.add('screen and (min-width: 1024px) and (min-height: 760px) and (prefers-reduced-motion: no-preference)', () => {
    if (video && controls) {
      controls.hidden = true;
      scene.append(controls);
    }
    const surfaces = createCardSurfaces(scene, cards, () => media.revert());
    if (!surfaces) {
      if (video && controls) {
        video.parentElement.append(controls);
        controls.hidden = false;
      }
      return;
    }
    section.dataset.floating = '';
    section.dataset.curved = '';
    if (video) section.dataset.videoExpansion = '';
    const heading = section.querySelector('.why-work__heading');
    // The homepage shares the opening paragraph's sticky viewport. Standalone
    // previews retain their own pin; never nest one pin inside another.
    if (narrative) narrative.dataset.gallery = 'active';
    if (narrative) gsap.fromTo(scene, { autoAlpha: 0 }, {
      autoAlpha: 1, ease: 'none',
      scrollTrigger: {
        trigger: narrative || section,
        start: narrative ? () => `top+=${innerHeight * .81} top` : 'top bottom',
        end: narrative ? () => `top+=${innerHeight * .96} top` : 'top 65%',
        scrub: .25, invalidateOnRefresh: true,
      },
    });
    const motion = window.SensumTextMotion;
    const headingMarkup = heading.innerHTML;
    let paintHeadingFrame = () => {};
    if (motion) {
      const chars = motion.split(heading, 'text-reveal');
      // distance = 0 is the final image's foreground position on the finite orbit.
      const reveal = { progress: 0 };
      heading.dataset.reveal = 'active';
      // Match the preceding paragraph: narrow letter feather, 60vh sweep,
      // and the same exponential damping rather than the faster title preset.
      let current = 0;
      motion.paint(chars, current);
      paintHeadingFrame = (time, previousTime) => {
        current += (reveal.progress - current) * motion.damping(time, previousTime);
        if (Math.abs(reveal.progress - current) < motion.tokens.epsilon) current = reveal.progress;
        const exit = motion.clamp((orbit.progress - finalCenter) / .035);
        motion.paint(chars, current * (1 - exit));

      };
      gsap.to(reveal, {
        progress: 1, ease: 'none',
        scrollTrigger: {
          trigger: narrative || section,
          start: narrative ? () => `top+=${innerHeight * .81} top` : 'top bottom',
          end: narrative ? () => `top+=${innerHeight * (.81 + motion.tokens.viewportSpan)} top` : 'top 5%',
          scrub: true, invalidateOnRefresh: true,
        },
      });
    }
    const orbit = { progress: 0 };
    const pointer = { x: 0, y: 0 };
    const lifts = cards.map(() => ({ amount: 0 }));
    let hovered = -1;
    const clamp = gsap.utils.clamp;
    let spacing, rise, sceneWidth, sceneHeight, active = true, visible = false;
    const measure = () => {
      sceneWidth = scene.clientWidth;
      sceneHeight = scene.clientHeight;
      spacing = sceneWidth * .60;
      rise = Math.max(340, Math.min(sceneWidth * .33, 600)) / 1.45 * .42;
      surfaces.resize(sceneWidth, sceneHeight);
    };
    measure();
    let frame = 0, elapsed = 0, lastTime = 0;
    let playing = false;
    const syncVideo = shouldPlay => {
      if (!video || (shouldPlay === playing && (shouldPlay || video.paused))) return;
      playing = shouldPlay;
      if (shouldPlay) video.play().catch(() => { /* Retain the poster if autoplay is unavailable. */ });
      else video.pause();
    };
    const draw = () => {
      const rawExpansion = clamp(0, 1, (orbit.progress - finalCenter) / (.90 - finalCenter));
      const expansion = rawExpansion * rawExpansion * (3 - 2 * rawExpansion);
      cards.forEach((card, index) => {
        const finalVideo = video && index === cards.length - 1;
        const pose = cardOrbitPose(finalVideo ? Math.min(orbit.progress, finalCenter) : orbit.progress, index, cards.length, spacing, rise);
        const drift = cardFloatPose(elapsed, index, pose.opacity);
        for (const key of Object.keys(drift)) pose[key] += drift[key] * (finalVideo ? 1 - expansion : 1);
        const interaction = cardPointerPose(pointer, pose.foreground, lifts[index].amount);
        if (finalVideo) {
          for (const key of Object.keys(interaction)) interaction[key] *= 1 - expansion;
          surfaces.expand(index, expansion);
          const wantsPlayback = playbackPreference ?? (motionControl?.dataset.paused !== 'true');
          syncVideo(visible && !document.hidden && pose.opacity > .01 && wantsPlayback);
        }
        surfaces.set(index, pose, interaction);
        if (finalVideo && controls) {
          controls.hidden = pose.opacity <= .7 || pose.foreground < .85;
          controls.toggleAttribute('data-expanded', expansion >= .99);
          if (!controls.hidden) {
            const corner = surfaces.bottomRight(index);
            const inset = 16 + 8 * expansion;
            controls.style.right = `max(${Math.max(inset, sceneWidth - corner.x + inset)}px, env(safe-area-inset-right))`;
            controls.style.bottom = `max(${Math.max(inset, sceneHeight - corner.y + inset)}px, env(safe-area-inset-bottom))`;
          }
        }
      });
      surfaces.draw();
    };
    // One visible-only loop composes scroll, hover, pointer and gentle idle drift.
    const render = () => {
      if (visible && !document.hidden && !frame) frame = requestAnimationFrame(time => {
        frame = 0;
        if (!visible || document.hidden) { lastTime = 0; return; }
        if (lastTime) elapsed += Math.min((time - lastTime) / 1000, .05);
        paintHeadingFrame(time, lastTime);
        lastTime = time;
        draw();
        render();
      });
    };
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) render();
      else {
        cancelAnimationFrame(frame); frame = 0; lastTime = 0; syncVideo(false);
        if (controls) controls.hidden = true;
      }
    });
    visibility.observe(scene);
    const tabVisibility = () => {
      cancelAnimationFrame(frame); frame = 0; lastTime = 0;
      if (document.hidden) syncVideo(false);
      if (!document.hidden) render();
    };
    document.addEventListener('visibilitychange', tabVisibility);
    const hover = index => {
      if (index === hovered) return;
      hovered = index;
      lifts.forEach((lift, i) => gsap.to(lift, { amount: i === index ? 1 : 0, duration: .35, ease: 'power2.out', overwrite: true, onUpdate: render }));
    };
    const move = event => {
      if (!active || event.pointerType === 'touch') return;
      const bounds = scene.getBoundingClientRect();
      const index = surfaces.hit((event.clientX - bounds.left) / bounds.width * 2 - 1, (event.clientY - bounds.top) / bounds.height * 2 - 1);
      hover(index);
      scene.classList.toggle('is-showreel-hovered', index === cards.length - 1 && controls?.hidden === false);
      gsap.to(pointer, {
        x: clamp(-1, 1, (event.clientX - bounds.left) / bounds.width * 2 - 1),
        y: clamp(-1, 1, (event.clientY - bounds.top) / bounds.height * 2 - 1),
        duration: .5, ease: 'power2.out', overwrite: true, onUpdate: render,
      });
    };
    const leave = () => {
      scene.classList.remove('is-showreel-hovered');
      hover(-1);
      gsap.to(pointer, { x: 0, y: 0, duration: .5, overwrite: true, onUpdate: render });
    };
    const clickVideo = event => {
      if (!togglePlayback || controls.hidden || event.target !== scene) return;
      const bounds = scene.getBoundingClientRect();
      const index = surfaces.hit((event.clientX - bounds.left) / bounds.width * 2 - 1, (event.clientY - bounds.top) / bounds.height * 2 - 1);
      if (index === cards.length - 1) togglePlayback();
    };
    scene.addEventListener('click', clickVideo);
    scene.addEventListener('pointermove', move);
    scene.addEventListener('pointerleave', leave);
    render();
    gsap.fromTo(orbit, { progress: 0 }, {
      progress: 1, ease: 'none', onUpdate: render,
      scrollTrigger: {
        trigger: narrative || section,
        start: narrative ? () => `top+=${innerHeight * .96} top` : 'top top',
        end: () => `+=${innerHeight * 6}`,
        pin: narrative ? false : scene, pinType: 'fixed', scrub: .25, invalidateOnRefresh: true,
        onRefresh: () => { measure(); render(); },
        onToggle: self => {
          active = self.isActive;
          if (!active) {
            gsap.killTweensOf([pointer, ...lifts]);
            hovered = -1;
            pointer.x = pointer.y = 0;
            lifts.forEach(lift => { lift.amount = 0; });
            render();
          }
        },
      },
    });
    ScrollTrigger.refresh();
    return () => {
      if (motion) {
        delete heading.dataset.reveal;
        heading.innerHTML = headingMarkup;
      }
      if (narrative) delete narrative.dataset.gallery;
      delete section.dataset.floating;
      delete section.dataset.curved;
      delete section.dataset.videoExpansion;
      syncVideo(false);
      if (video && controls) {
        video.parentElement.append(controls);
        controls.hidden = false;
        controls.removeAttribute('data-expanded');
        controls.style.removeProperty('right');
        controls.style.removeProperty('bottom');
      }
      scene.classList.remove('is-showreel-hovered');
      scene.removeEventListener('click', clickVideo);
      scene.removeEventListener('pointermove', move);
      scene.removeEventListener('pointerleave', leave);
      gsap.killTweensOf([pointer, ...lifts]);
      visibility.disconnect();
      document.removeEventListener('visibilitychange', tabVisibility);
      cancelAnimationFrame(frame);
      surfaces.dispose();
    };
  });
})();
