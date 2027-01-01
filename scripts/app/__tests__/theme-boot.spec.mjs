import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const html = readFileSync(new URL('../../../src/index.html', import.meta.url), 'utf8');
const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';

/** Runs the inline script against a fake page and returns the theme it set. */
function boot({ saved = null, dark = false, blocked = false } = {}) {
  const root = { attributes: {}, style: {} };
  root.setAttribute = (name, value) => (root.attributes[name] = value);
  runInNewContext(script, {
    document: { documentElement: root },
    window: { matchMedia: () => ({ matches: dark }) },
    sessionStorage: {
      getItem: (key) => {
        if (blocked) throw new Error('blocked');
        return key === 'randwise:theme' ? saved : null;
      },
    },
  });
  return [root.attributes['data-theme'], root.style.colorScheme];
}

describe('index.html theme script', () => {
  it('uses the saved theme over the system one', () => {
    expect(boot({ saved: 'dark' })).toEqual(['dark', 'dark']);
    expect(boot({ saved: 'light', dark: true })).toEqual(['light', 'light']);
  });

  it('follows the system when nothing usable is saved', () => {
    expect(boot({ dark: true })).toEqual(['dark', 'dark']);
    expect(boot({ saved: 'system' })).toEqual(['light', 'light']);
    expect(boot({ saved: 'purple', dark: true })).toEqual(['dark', 'dark']);
  });

  it('still sets a theme when storage is blocked', () => {
    expect(boot({ blocked: true, dark: true })).toEqual(['dark', 'dark']);
  });
});
