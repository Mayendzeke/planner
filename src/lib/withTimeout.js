/**
 * Put a finite upper bound on a startup/auth request so the interface can
 * recover from a stalled connection instead of remaining in a loading state.
 * The underlying request is not cancelled; late completion is safely ignored
 * by the Promise.race-style settlement of this wrapper.
 * @template T
 * @param {PromiseLike<T>} operation
 * @param {number} timeoutMs
 * @param {string} message
 * @returns {Promise<T>}
 */
export function withTimeout(operation, timeoutMs, message) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), timeoutMs);
    Promise.resolve(operation).then(
      value => { clearTimeout(timer); resolve(value); },
      reason => { clearTimeout(timer); reject(reason); },
    );
  });
}
