const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup({ fine = true, reduced = false, withVideo = false, mobile = false, connection } = {}) {
  const events = {}, windowEvents = {};
  const label = { style: { removeProperty(key) { delete this[key]; } } };
  const video = {
    preload: 'none', paused: true, addEventListener() {},
    play() { this.paused = false; return Promise.resolve(); },
    pause() { this.paused = true; }
  };
  const screen = withVideo ? { querySelector: () => video, removeAttribute() {} } : null;
  const preview = {
    dataset: {}, querySelector: selector => selector === '.portfolio-project__hover' ? label : screen,
    getBoundingClientRect: () => ({ left: 100, top: 200, width: 400, height: 225 }),
    addEventListener: (name, callback) => { events[name] = callback; }
  };
  const media = [fine, reduced, mobile].map(matches => ({ matches, addEventListener(_name, fn) {
    const previous = this.change;
    this.change = () => { previous?.(); fn(); };
  } }));
  let index = 0, warmup, viewport;
  vm.runInNewContext(fs.readFileSync('website/portfolio-hover.js', 'utf8'), {
    matchMedia: () => media[index++], document: { querySelectorAll: () => [preview], addEventListener() {} },
    navigator: { connection },
    IntersectionObserver: class {
      constructor(callback, options) { if (options?.rootMargin) warmup = callback; else viewport = callback; }
      observe() {}
    },
    window: { addEventListener: (name, fn) => { windowEvents[name] = fn; } }
  });
  return { events, windowEvents, label, preview, media, video,
    notifyWarmup: isIntersecting => warmup([{ isIntersecting, target: screen }]),
    notifyViewport: intersectionRatio => viewport([{ intersectionRatio, isIntersecting: intersectionRatio > 0, target: preview }]) };
}
test('mobile previews loop in view, pause offscreen, and honor reduced motion', () => {
  const { video, media, notifyViewport } = setup({ fine: false, withVideo: true, mobile: true });
  notifyViewport(.2);
  assert.equal(video.paused, true);
  notifyViewport(.75);
  assert.equal(video.paused, false);
  assert.equal(video.loop, true);
  notifyViewport(0);
  assert.equal(video.paused, true);
  notifyViewport(1);
  media[1].matches = true;
  media[1].change();
  assert.equal(video.paused, true);
});
test('only approaching hover-capable cards warm video metadata', () => {
  const enabled = setup({ withVideo: true });
  enabled.notifyWarmup(false);
  assert.equal(enabled.video.preload, 'none');
  enabled.notifyWarmup(true);
  assert.equal(enabled.video.preload, 'metadata');
  for (const options of [{ fine: false }, { reduced: true }, { connection: { saveData: true } }, { connection: { effectiveType: '2g' } }]) {
    const disabled = setup({ withVideo: true, ...options });
    disabled.notifyWarmup(true);
    assert.equal(disabled.video.preload, 'none');
  }
});
test('the hover label tracks within image bounds and restores the pointer on exit', () => {
  const h = setup();
  h.events.pointerenter({ pointerType: 'mouse', clientX: 101, clientY: 201 });
  assert.equal(h.label.style.left, '46px');
  assert.equal(h.label.style.top, '46px');
  h.events.pointermove({ pointerType: 'mouse', clientX: 499, clientY: 424 });
  assert.equal(h.label.style.left, '354px');
  assert.equal(h.label.style.top, '179px');
  assert.equal(h.preview.dataset.hoverTracking, 'true');
  h.events.pointerleave();
  assert.equal(h.preview.dataset.hoverTracking, 'false');
  assert.equal(h.preview.dataset.hoverActive, 'false');
});
test('touch and reduced motion never enable a moving custom cursor', () => {
  for (const options of [{ fine: false }, { reduced: true }]) {
    const h = setup(options);
    h.events.pointerenter({ pointerType: 'mouse', clientX: 300, clientY: 300 });
    assert.notEqual(h.preview.dataset.hoverTracking, 'true');
    assert.equal(h.label.style.left, undefined);
  }
  const h = setup();
  h.events.pointerenter({ pointerType: 'touch', clientX: 300, clientY: 300 });
  assert.notEqual(h.preview.dataset.hoverActive, 'true');
});
test('scroll, focus loss and motion preference changes reset the hover state', () => {
  const h = setup();
  for (const reset of [h.windowEvents.scroll, h.windowEvents.blur, h.media[1].change]) {
    h.events.pointerenter({ pointerType: 'mouse', clientX: 300, clientY: 300 });
    reset();
    assert.equal(h.preview.dataset.hoverTracking, 'false');
    assert.equal(h.label.style.left, undefined);
  }
});
