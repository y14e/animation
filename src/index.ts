const unregisters = new WeakMap<HTMLElement, () => void>();

export async function onAnimationsEnd(
  element: HTMLElement,
  callback: (_: HTMLElement) => void,
  signal?: AbortSignal,
): Promise<void> {
  unregisters.get(element)?.();
  let isRegistered = true;

  function runCallback() {
    if (isRegistered) {
      unregister();
      callback(element);
    }
  }

  function unregister() {
    isRegistered = false;
    unregisters.delete(element);
    signal?.removeEventListener('abort', runCallback);
  }

  unregisters.set(element, unregister);

  if (signal?.aborted) {
    runCallback();
    return;
  }

  signal?.addEventListener('abort', runCallback, { once: true });
  await Promise.race([
    Promise.allSettled([
      ...element.getAnimations().map((v) => v.finished),
      new Promise<void>((resolve) =>
        setTimeout(
          resolve,
          ...getComputedStyle(element)
            .transitionDuration.split(',')
            .map((v) => parseFloat(v.trim()) * 1000 || 0),
        ),
      ),
    ]),
    new Promise<void>((resolve) =>
      signal?.addEventListener('abort', () => resolve(), { once: true }),
    ),
  ]);
  runCallback();
}
