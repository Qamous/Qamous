import React from 'react';
import { render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import AdSenseWrapper from '../components/AdSenseWrapper';

afterEach(() => vi.unstubAllGlobals());

it('waits for space before requesting a responsive ad, then requests it only once', () => {
  let resized: ResizeObserverCallback;
  const disconnect = vi.fn();
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) { resized = callback; }
    observe() {}
    disconnect = disconnect;
  });
  const push = vi.fn();
  vi.stubGlobal('adsbygoogle', { push });
  const { container, unmount } = render(<AdSenseWrapper client="client" slot="slot" />);
  const setWidth = (width: number) => resized(
    [{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver,
  );

  setWidth(0);
  expect(container.querySelector('ins')).toBeNull();
  expect(push).not.toHaveBeenCalled();
  setWidth(300);
  setWidth(500);
  expect(container.querySelectorAll('ins')).toHaveLength(1);
  expect(container.querySelector('ins')).toHaveAttribute('data-full-width-responsive', 'true');
  expect(push).toHaveBeenCalledTimes(1);
  expect(disconnect).toHaveBeenCalled();
  unmount();
});

it('ignores a delayed resize notification after leaving a page with hidden slots', () => {
  let resized: ResizeObserverCallback;
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) { resized = callback; }
    observe() {}
    disconnect() {}
  });
  const push = vi.fn();
  vi.stubGlobal('adsbygoogle', { push });
  const { unmount } = render(<AdSenseWrapper client="client" slot="slot" />);
  unmount();
  resized!([{ contentRect: { width: 400 } } as ResizeObserverEntry], {} as ResizeObserver);
  expect(push).not.toHaveBeenCalled();
});
