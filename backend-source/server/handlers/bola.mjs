// GET /api/bola?league=<idTheSportsDB>&date=YYYY-MM-DD -> [{ home, away, time, league }]
import { json, fail, wrap, getJson, param, rateLimit, tooMany, env } from '../lib/util.mjs';

export const config = { path: '/api/bola' };

export default wrap(async req => {
  const lg = param(req, 'league'), date = param(req, 'date');
  if (!/^\d{3,7}$/.test(lg)) return fail('Parameter league tidak valid.', 400);
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail('Format tanggal harus YYYY-MM-DD.', 400);
  const wait = rateLimit(req, 'bola', 40); if (wait) return tooMany(wait);
  const k = env('THESPORTSDB_KEY', '3');
  try {
    const d = await getJson(date
      ? `https://www.thesportsdb.com/api/v1/json/${k}/eventsday.php?d=${date}&s=Soccer`
      : `https://www.thesportsdb.com/api/v1/json/${k}/eventsnextleague.php?id=${lg}`);
    const items = (d.events || []).filter(e => !date || e.idLeague === lg).map(e => ({
      home: e.strHomeTeam, away: e.strAwayTeam, league: e.strLeague,
      time: e.strTimestamp ? e.strTimestamp + 'Z' : `${e.dateEvent}T${e.strTime || '00:00:00'}Z`
    }));
    return json(items, 200, { 'Cache-Control': 'public, max-age=300' });
  } catch (e) { return fail('Sumber jadwal tidak dapat dihubungi: ' + e.message, 502); }
});
