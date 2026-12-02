'use strict';

const LEAGUES = Object.freeze({
    bl: { code: 'ger.1', label: 'German Bundesliga' },
    cl: { code: 'uefa.champions', label: 'UEFA Champions League' },
    efl: { code: 'eng.2', label: 'English Championship' },
    el: { code: 'uefa.europa', label: 'UEFA Europa League' },
    epl: { code: 'eng.1', label: 'English Premier League' },
    l1: { code: 'fra.1', label: 'French Ligue 1' },
    ll: { code: 'esp.1', label: 'Spanish La Liga' },
    sa: { code: 'ita.1', label: 'Italian Serie A' },
    wc: { code: 'fifa.world', label: 'FIFA World Cup' }
});
const ALIASES = Object.freeze({
    blmatches: ['bl', 'matches'], blupcoming: ['bl', 'upcoming'],
    clmatches: ['cl', 'matches'], clupcoming: ['cl', 'upcoming'],
    eflmatches: ['efl', 'matches'], eflupcoming: ['efl', 'upcoming'],
    elmatches: ['el', 'matches'], elupcoming: ['el', 'upcoming'],
    eplmatches: ['epl', 'matches'], eplupcoming: ['epl', 'upcoming'],
    l1matches: ['l1', 'matches'], l1upcoming: ['l1', 'upcoming'],
    llmatches: ['ll', 'matches'], llupcoming: ['ll', 'upcoming'],
    samatches: ['sa', 'matches'], saupcoming: ['sa', 'upcoming'],
    wcmatches: ['wc', 'matches'], wcupcoming: ['wc', 'upcoming'],
    matches: ['epl', 'matches'], upcoming: ['epl', 'upcoming']
});
const TIMEOUT_MS = 9000;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_EVENTS = 10;

async function readJson(response) {
    if (!response.ok) throw new Error(`Sports data returned HTTP ${response.status}.`);
    if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) {
        throw new Error('Sports data returned an unexpected content type.');
    }
    const length = Number(response.headers.get('content-length'));
    if (Number.isFinite(length) && length > MAX_RESPONSE_BYTES) throw new Error('Sports data was too large.');
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_RESPONSE_BYTES) throw new Error('Sports data was too large.');
    return JSON.parse(text);
}

function clean(value, max = 80) {
    return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function formatEvent(event) {
    const competition = event?.competitions?.[0];
    const teams = competition?.competitors || [];
    const home = teams.find(team => team.homeAway === 'home') || teams[0];
    const away = teams.find(team => team.homeAway === 'away') || teams[1];
    const homeName = clean(home?.team?.displayName || home?.team?.name);
    const awayName = clean(away?.team?.displayName || away?.team?.name);
    if (!homeName || !awayName) return null;
    const dateValue = competition?.date || event?.date;
    const timestamp = dateValue ? new Date(dateValue) : null;
    const date = timestamp && Number.isFinite(timestamp.getTime())
        ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short' }).format(timestamp) + ' EAT'
        : 'time unavailable';
    const score = home?.score !== undefined && away?.score !== undefined ? ` — ${clean(String(home.score), 8)}–${clean(String(away.score), 8)}` : '';
    const status = clean(competition?.status?.type?.shortDetail || event?.status?.type?.shortDetail || event?.status?.type?.detail, 40);
    return `• ${homeName} vs ${awayName}${score}\n  ${date}${status ? ` · ${status}` : ''}`;
}

async function run(context, options = {}) {
    const command = String(context?.command || '').toLowerCase();
    const alias = ALIASES[command];
    if (!alias) return false;
    const [leagueKey, kind] = alias;
    const league = LEAGUES[leagueKey];
    const fetchImpl = options.fetchImpl || globalThis.fetch;
    const prefix = typeof context?.prefix === 'string' && context.prefix.length <= 8 ? context.prefix : '.';
    if (typeof fetchImpl !== 'function') return 'Live sports lookup is not available in this Node.js runtime.';
    try {
        const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(league.code)}/scoreboard`;
        const response = await fetchImpl(url, {
            headers: { accept: 'application/json', 'user-agent': 'LORD FARHAN BOT-sports/1.0' },
            signal: AbortSignal.timeout(TIMEOUT_MS),
            redirect: 'error'
        });
        const data = await readJson(response);
        if (!Array.isArray(data?.events)) throw new Error('Sports data did not include fixtures.');
        const fixtures = data.events.slice(0, MAX_EVENTS).map(formatEvent).filter(Boolean);
        if (!fixtures.length) return `No ${kind === 'upcoming' ? 'scheduled' : 'current or recent'} ${league.label} fixtures were returned.`;
        const heading = kind === 'upcoming' ? 'Fixtures' : 'Matches and current scores';
        return `⚽ ${league.label} — ${heading}\nTimes shown in East Africa Time.\n\n${fixtures.join('\n')}`;
    } catch (error) {
        if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'Sports data timed out. Please try again shortly.';
        return 'Could not retrieve live sports data right now. Please try again later.';
    }
}

module.exports = { ALIASES, LEAGUES, run, formatEvent };
