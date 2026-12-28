import { dayKey, hash } from '@/services/feed';

/** Freezes only `Date` (timers keep working) at the given local date and time. */
export function freezeDate(d: Date) {
  jest.useFakeTimers({
    now: d,
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'hrtime', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback'],
  });
}

export function unfreezeDate() {
  jest.useRealTimers();
}

/** A date on which the Feed's tip of the day is a note (`true`) or a command (`false`). */
export function dayWithTip(note: boolean): Date {
  for (let i = 0; i < 60; i++) {
    const d = new Date(2026, 5, 1 + i, 10);
    if ((hash(dayKey(d)) % 2 === 0) === note) return d;
  }
  throw new Error('no such day');
}
