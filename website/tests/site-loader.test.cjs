const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync('website/site-loader.js', 'utf8');

function startLoader(navigationType, { reducedMotion = true, storage } = {}) {
  const dataset = {};
  const calls = [];
  const listeners = {};
  const location = {
    pathname: '/', search: '?preview=1', hash: '#work',
  };
  const addEventListener = (event, handler) => {
    (listeners[event] ??= []).push(handler);
  };
  const history = {
    scrollRestoration: 'auto',
    replaceState: (_state, _title, url) => {
      calls.push(url);
      location.hash = '';
    },
  };
  vm.runInNewContext(script, {
    document: { documentElement: { dataset, style: { setProperty() {} } }, addEventListener },
    location,
    performance: { getEntriesByType: () => [{ type: navigationType }], now: () => 0 },
    history,
    matchMedia: () => ({ matches: reducedMotion }),
    setTimeout: () => 1,
    window: {
      sessionStorage: storage,
      scrollTo: () => calls.push('top'),
      addEventListener,
    },
  });
  return { dataset, calls, history, location, listeners };
}

test('history returns preserve the section and scroll position without starting the loader', () => {
  const { dataset, calls, history, listeners } = startLoader('back_forward');
  assert.deepEqual(dataset, {});
  assert.deepEqual(calls, []);
  assert.equal(history.scrollRestoration, 'auto');
  assert.deepEqual(listeners, {});
});

test('the intro starts once per tab session and a separate session starts fresh', () => {
  function session() {
    const values = new Map();
    return {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    };
  }
  const options = { reducedMotion: false, storage: session() };
  assert.equal(startLoader('navigate', options).dataset.loading, 'active');
  assert.equal(startLoader('reload', options).dataset.loading, undefined);
  assert.equal(startLoader('navigate', options).dataset.loading, undefined);
  assert.equal(startLoader('navigate', { ...options, storage: session() }).dataset.loading, 'active');
});

test('blocked session storage leaves the page accessible', () => {
  const storage = {
    getItem() { throw new Error('Storage blocked'); },
  };
  assert.equal(startLoader('navigate', { reducedMotion: false, storage }).dataset.loading, undefined);
});

test('refresh resets the hero position and enables later history scroll restoration', () => {
  const { calls, history, listeners } = startLoader('reload');
  assert.deepEqual(calls, ['/?preview=1', 'top']);
  assert.equal(history.scrollRestoration, 'manual');
  listeners.pageshow.forEach(handler => handler());
  assert.deepEqual(calls, ['/?preview=1', 'top']);
  assert.equal(history.scrollRestoration, 'auto');
});

test('a section link selected during startup survives later loader callbacks', () => {
  const { calls, location, listeners } = startLoader('navigate');
  location.hash = '#services';
  for (const event of ['DOMContentLoaded', 'site-loader-ready', 'pageshow']) {
    listeners[event].forEach(handler => handler());
  }
  assert.deepEqual(calls, ['/?preview=1', 'top']);
});
