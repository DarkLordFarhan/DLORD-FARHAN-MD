'use strict';

const https = require('node:https');
const { URL } = require('node:url');

// Public, keyless Apple iTunes Search API (docs: https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/Searching.html).
const API_URL = 'https://itunes.apple.com/search';
const REQUEST_TIMEOUT_MS = 7000;
const MAX_RESPONSE_BYTES = 256 * 1024;
const MAX_QUERY_LENGTH = 120;
const MAX_OUTPUT_LENGTH = 3000;
const RESULT_LIMIT = 5;

function requestJson(url) {
    return new Promise((resolve, reject) => {
        let settled = false;
        const finish = (error, value) => {
            if (settled) return;
            settled = true;
            if (error) reject(error);
            else resolve(value);
        };

        let request;
        try {
            request = https.get(url, {
                headers: {
                    accept: 'application/json',
                    'user-agent': 'LORD FARHAN BOT-soundsearch/1.0'
                }
            }, response => {
                if (response.statusCode !== 200) {
                    response.resume();
                    finish(new Error('Unexpected API status.'));
                    return;
                }

                const contentType = String(response.headers['content-type'] || '')
                    .split(';', 1)[0].trim().toLowerCase();
                if (!['application/json', 'text/javascript', 'application/javascript'].includes(contentType)) {
                    response.resume();
                    finish(new Error('Unexpected API content type.'));
                    return;
                }

                const declaredLength = Number(response.headers['content-length']);
                if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
                    response.destroy();
                    finish(new Error('API response exceeded the size limit.'));
                    return;
                }

                const chunks = [];
                let received = 0;
                response.on('data', chunk => {
                    received += chunk.length;
                    if (received > MAX_RESPONSE_BYTES) {
                        response.destroy();
                        finish(new Error('API response exceeded the size limit.'));
                        return;
                    }
                    chunks.push(chunk);
                });
                response.on('end', () => {
                    if (!received) return finish(new Error('API returned an empty response.'));
                    try {
                        finish(null, JSON.parse(Buffer.concat(chunks).toString('utf8')));
                    } catch {
                        finish(new Error('API returned invalid JSON.'));
                    }
                });
                response.on('aborted', () => finish(new Error('API response was interrupted.')));
                response.on('error', error => finish(error));
            });
        } catch (error) {
            finish(error);
            return;
        }

        request.setTimeout(REQUEST_TIMEOUT_MS, () => request.destroy(new Error('Request timed out.')));
        request.on('error', error => finish(error));
    });
}

function cleanText(value, maxLength) {
    if (typeof value !== 'string') return '';
    return value
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/[*_~`]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLength);
}

function trustedLink(value, hosts) {
    if (typeof value !== 'string' || value.length > 2048) return '';
    try {
        const parsed = new URL(value);
        if (parsed.protocol !== 'https:' || !hosts.includes(parsed.hostname.toLowerCase())) return '';
        return parsed.href;
    } catch {
        return '';
    }
}

function formatTrack(track, index) {
    if (!track || typeof track !== 'object') return null;
    const title = cleanText(track.trackName, 100);
    const artist = cleanText(track.artistName, 80);
    if (!title || !artist) return null;

    const album = cleanText(track.collectionName, 80);
    const preview = trustedLink(track.previewUrl, ['audio-ssl.itunes.apple.com']);
    const page = trustedLink(track.trackViewUrl, ['music.apple.com', 'itunes.apple.com']);
    const lines = [`${index + 1}. *${title}* — ${artist}`];
    if (album) lines.push(`   Album: ${album}`);
    if (preview) lines.push(`   Preview: ${preview}`);
    if (page) lines.push(`   Track: ${page}`);
    return lines.join('\n');
}

module.exports = {
    command: 'soundsearch',

    async run(context) {
        const prefix = typeof context?.prefix === 'string' && context.prefix.length <= 8
            ? context.prefix
            : '.';
        const query = typeof context?.args === 'string' ? context.args.trim() : '';
        if (!query) {
            return `Usage: ${prefix}soundsearch <song, artist, or album>\nExample: ${prefix}soundsearch Dreams Fleetwood Mac\nSearches the Apple Music/iTunes catalog; it does not identify an audio recording.`;
        }
        if (query.length < 2 || query.length > MAX_QUERY_LENGTH || /[\u0000-\u001f\u007f]/.test(query)) {
            return `Enter a song, artist, or album name between 2 and ${MAX_QUERY_LENGTH} characters.`;
        }

        try {
            const url = new URL(API_URL);
            url.searchParams.set('term', query);
            url.searchParams.set('entity', 'song');
            url.searchParams.set('limit', String(RESULT_LIMIT));
            const data = await requestJson(url);
            if (!data || !Number.isInteger(data.resultCount) || !Array.isArray(data.results)) {
                return '❌ The music catalog returned an unexpected response. Please try again later.';
            }

            const tracks = data.results.slice(0, RESULT_LIMIT)
                .map((track, index) => formatTrack(track, index))
                .filter(Boolean);
            if (!tracks.length) return `No catalog matches found for “${cleanText(query, MAX_QUERY_LENGTH)}”. Try a different search.`;

            const output = [
                `🎵 Apple Music/iTunes catalog results for “${cleanText(query, MAX_QUERY_LENGTH)}”`,
                'Search by song title, artist, or album; preview links are included when available.',
                '',
                ...tracks,
                '',
                'This searches the catalog and does not recognize music from an attached audio clip.'
            ].join('\n');
            return output.slice(0, MAX_OUTPUT_LENGTH);
        } catch {
            return '❌ Could not search the music catalog right now. Please try again later.';
        }
    }
};
