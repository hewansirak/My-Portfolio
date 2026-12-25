const MONTHS = 'January February March April May June July August September October November December'.split(
  ' ',
);

/** "2026-03" becomes "March 2026", "2026" stays "2026". */
export function monthName(date: string) {
  const [year, month] = date.split('-');
  return month ? `${MONTHS[+month - 1]} ${year}` : year;
}

export function period({ from, to, now }: { from: string; to: string; now: boolean }) {
  if (now) return from ? `${monthName(from)} to now` : 'Now';
  if (!from || !to || from === to) return monthName(from || to);
  const sameYear = from.length === 7 && to.length === 7 && from.slice(0, 4) === to.slice(0, 4);
  return `${sameYear ? monthName(from).split(' ')[0] : monthName(from)} to ${monthName(to)}`;
}

/** Counts months, so dates can be compared and drawn. The end of a year is its December. */
export const monthCount = (date: string, end = false) => {
  const [year, month] = date.split('-').map(Number);
  return year * 12 + (month ? month - 1 : end ? 11 : 0);
};

export function howLong(months: number) {
  const say = (n: number, word: string) => (n ? [`${n} ${word}${n > 1 ? 's' : ''}`] : []);
  return [...say(Math.floor(months / 12), 'year'), ...say(months % 12, 'month')].join(' ');
}
