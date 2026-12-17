// The 21:30 owl: what it says, and which evenings to schedule. Same wording as the Android app.
import { myShareCents } from './model.js';
import { format } from './money.js';
import { wordsFor } from './words.js';
import { goalFor } from './goals.js';
import { goalProgress } from './summary.js';

export const HOUR = 21;
export const MINUTE = 30;

const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const sum = (list) => list.reduce((s, e) => s + myShareCents(e), 0);
const monthName = (month) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });

/** "December: €1,184.30", with ", 79% of your ward" when the whole month has a ward. */
function monthLine(expenses, month, goals, words) {
  const total = sum(expenses.filter((e) => e.date.startsWith(month)));
  const ward = goalFor(goals, null, month);
  return `${monthName(month)}: ${format(total)}${ward ? `, ${goalProgress(ward.cents, total).percent}% of your ${words.ward}` : ''}`;
}

/**
 * Title and body of the reminder for one day ("YYYY-MM-DD"): that day's count and total, then where its month
 * stands. Short enough for two lines on a lock screen. Same wording as the Android app.
 */
export function reminderMessage(expenses, day, words = wordsFor(true), goals = null) {
  const todays = expenses.filter((e) => e.date === day);
  const month = monthLine(expenses, day.slice(0, 7), goals, words);
  if (todays.length === 0) return { title: words.owlNothing, body: `No expenses today · ${month}` };
  const count = todays.length === 1 ? '1 expense' : `${todays.length} expenses`;
  return { title: words.owlSome, body: `Today: ${count}, ${format(sum(todays))} · ${month}` };
}

/**
 * Reminders for the coming evenings, starting today if 21:30 is still ahead of `now`, `days`
 * calendar days in all. The iPhone app re-schedules these whenever the data changes or the app
 * is opened, so each evening's text matches what has been recorded by then.
 */
export function upcomingReminders(expenses, now, days = 30, time = `${HOUR}:${MINUTE}`, words = wordsFor(true), goals = null) {
  const [hour, minute] = time.split(':').map(Number);
  const out = [];
  for (let i = 0; i < days; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour, minute);
    if (at <= now) continue;
    const date = isoDay(at);
    // A tap opens the app (the Ledger).
    out.push({ date, hour, minute, route: '#/', ...reminderMessage(expenses, date, words, goals) });
  }
  return out;
}
