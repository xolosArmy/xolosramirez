// Use the same civil date for the catalogue and WebMCP, even for visitors abroad.
const mexicoCity = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit'
});

export function profileAge(birthDate, lang = 'es', now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !Number.isFinite(now.getTime())) return '';
  const birth = new Date(birthDate + 'T00:00:00Z');
  if (!Number.isFinite(birth.getTime()) || birth.toISOString().slice(0, 10) !== birthDate) return '';

  // Use UTC only for arithmetic on calendar dates, never to determine today's date.
  const { year, month, day } = Object.fromEntries(
    mexicoCity.formatToParts(now).filter(part => part.type !== 'literal').map(({ type, value }) => [type, Number(value)])
  );
  const days = (Date.UTC(year, month - 1, day) - birth.getTime()) / 86400000;
  if (days < 0) return '';

  let months = (year - birth.getUTCFullYear()) * 12 + month - 1 - birth.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < Math.min(birth.getUTCDate(), lastDay)) months--;

  const english = lang.startsWith('en');
  if (months === 0) {
    if (days === 0) return english ? 'Less than a day' : 'Menos de un día';
    if (days === 1) return english ? '1 day' : '1 día';
    return days + (english ? ' days' : ' días');
  }
  if (months === 1) return english ? '1 month' : '1 mes';
  return months + (english ? ' months' : ' meses');
}
