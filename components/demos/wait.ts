/** A pretend network delay for the demos. */
export const wait = (ms: number) =>
  // eslint-disable-next-line promise/avoid-new -- a timer has no promise API
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
