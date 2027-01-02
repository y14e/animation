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
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;

  try {
    await Promise.race([
      Promise.allSettled([
        ...element.getAnimations().map((v) => v.finished),
        new Promise<void>((resolve) => {
          timer = setTimeout(
            resolve,
            Math.max(
              ...getComputedStyle(element)
                .transitionDuration.split(',')
                .map((v) => parseFloat(v.trim()) * 1000 || 0),
              0,
            ),
          );
        }),
      ]),
      new Promise<void>((resolve) => {
        if (signal?.aborted) {
          resolve();
          return;
        }

        onAbort = () => resolve();
        signal?.addEventListener('abort', onAbort, { once: true });
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }

    onAbort && signal?.removeEventListener('abort', onAbort);
  }

  runCallback();
}
