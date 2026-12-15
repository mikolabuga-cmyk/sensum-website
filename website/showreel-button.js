const pointerMotion = matchMedia('(width > 767px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
const clampProgress = value => Math.min(1, Math.max(0, value));

function attachShowreelButton(watch) {
  let frame = 0;
  let watchPointer = null;
  let pointerFrameTime = 0;
  let easing = false;
  let positionX;
  let positionY;

  const paintFrame = time => {
    frame = 0;
    if (!watchPointer) return;
    const pointer = watchPointer;
    const { left, top } = watch.getBoundingClientRect();
    // Scroll only changes the card's position. Keep the droplet and its glow at rest.
    if (easing) animateDroplet(pointer, time);
    const x = pointer.displayX - left;
    const y = pointer.displayY - top;
    if (x !== positionX) watch.style.setProperty('--watch-x', `${x}px`);
    if (y !== positionY) watch.style.setProperty('--watch-y', `${y}px`);
    positionX = x;
    positionY = y;
    if (easing) scheduleFrame();
  };

  const animateDroplet = (pointer, time) => {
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
    easing = !settled;
    pointerFrameTime = settled ? 0 : time;
  };
  const scheduleFrame = () => {
    if (!frame && watchPointer) frame = requestAnimationFrame(paintFrame);
  };

  const trackPointer = event => {
    if (event.pointerType === 'touch' || !pointerMotion.matches) return;
    if (!watch.hasAttribute('data-showreel-tracking')) watch.setAttribute('data-showreel-tracking', '');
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
    easing ||= distance > 0;
    scheduleFrame();
  };
  watch.addEventListener('pointerenter', trackPointer);
  watch.addEventListener('pointermove', trackPointer, { passive: true });
  const resetPointer = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    watchPointer = null;
    pointerFrameTime = 0;
    easing = false;
    positionX = positionY = undefined;
    watch.removeAttribute('data-showreel-tracking');
    for (const property of [
      '--watch-x', '--watch-y', '--watch-liquid-x', '--watch-liquid-y', '--watch-liquid-angle',
      '--watch-drop-stretch', '--watch-drop-axis'
    ]) {
      watch.style.removeProperty(property);
    }
  };
  watch.addEventListener('pointerleave', resetPointer);

  watch.addEventListener('pointercancel', resetPointer);
  pointerMotion.addEventListener('change', resetPointer);
  window.addEventListener('scroll', scheduleFrame, { passive: true });
  window.addEventListener('resize', scheduleFrame, { passive: true });
}

document.querySelectorAll('.showreel-button').forEach(attachShowreelButton);
