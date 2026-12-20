const unregisters = new WeakMap<HTMLElement, () => void>();

export async function onAnimationsEnd(
  element: HTMLElement,
  callback: (_: HTMLElement) => void,
): Promise<void> {
  unregisters.get(element)?.();
  let isRegistered = true;

  unregisters.set(element, () => {
    isRegistered = false;
    unregisters.delete(element);
  });

  await Promise.allSettled([
    ...element.getAnimations().map((v) => v.finished),
    new Promise((v) =>
      setTimeout(
        v,
        Math.max(
          ...getComputedStyle(element)
            .transitionDuration.split(',')
            .map((v) => parseFloat(v.trim()) * 1000 || 0),
        ),
      ),
    ),
  ]);

  if (isRegistered) {
    unregisters.delete(element);
    callback(element);
  }
}
