'use strict';

// API documentation: https://docs.nekos.best/getting-started/api-endpoints.html
// NekosBest documents https://nekos.best/api/v2/:category for random SFW images/GIFs.
const API_BASE = 'https://nekos.best/api/v2';
const API_HOST = 'nekos.best';
const TIMEOUT_MS = 10_000;
const MAX_JSON_BYTES = 64 * 1024;
const MAX_GIF_BYTES = 8 * 1024 * 1024;
const MAX_STICKER_BYTES = 500 * 1024;
const MAX_PIXELS = 25_000_000;
const CATEGORIES = Object.freeze([
    'baka', 'bite', 'blush', 'bored', 'cry', 'cuddle', 'dance', 'facepalm',
    'feed', 'handhold', 'happy', 'highfive', 'hug', 'kick', 'kiss', 'laugh',
    'pat', 'poke', 'pout', 'punch', 'shoot', 'shrug', 'slap', 'sleep', 'smile',
    'smug', 'stare', 'think', 'thumbsup', 'wave', 'wink', 'yeet'
]);

async function readBounded(response, maxBytes) {
    const declaredLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
        throw new Error('The API response exceeded the size limit.');
    }
    if (!response.body) throw new Error('The API returned an empty response.');

    const chunks = [];
    let total = 0;
    for await (const chunk of response.body) {
        const part = Buffer.from(chunk);
        total += part.length;
        if (total > maxBytes) throw new Error('The API response exceeded the size limit.');
        chunks.push(part);
    }
    if (!total) throw new Error('The API returned an empty response.');
    return Buffer.concat(chunks, total);
}

async function fetchJson(url) {
    const response = await fetch(url, {
        headers: { accept: 'application/json', 'user-agent': 'LORD FARHAN BOT-animegif/1.0' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: 'error'
    });
    if (!response.ok) throw new Error(`The anime GIF service returned HTTP ${response.status}.`);
    if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) {
        throw new Error('The anime GIF service returned an unexpected response type.');
    }
    return JSON.parse((await readBounded(response, MAX_JSON_BYTES)).toString('utf8'));
}

function validateMediaUrl(value, category) {
    let url;
    try {
        url = new URL(value);
    } catch {
        throw new Error('The anime GIF service returned an invalid media URL.');
    }
    if (url.protocol !== 'https:' || url.hostname !== API_HOST || url.port || url.username || url.password ||
        url.search || url.hash || !new RegExp(`^/api/v2/${category}/[a-z0-9-]+\\.gif$`, 'i').test(url.pathname)) {
        throw new Error('The anime GIF service returned an untrusted media URL.');
    }
    return url;
}

async function fetchGif(url) {
    const response = await fetch(url, {
        headers: { accept: 'image/gif', 'user-agent': 'LORD FARHAN BOT-animegif/1.0' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: 'error'
    });
    if (!response.ok) throw new Error(`The anime GIF media returned HTTP ${response.status}.`);
    if (!/^image\/gif(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) {
        throw new Error('The anime GIF service returned a non-GIF media file.');
    }
    return readBounded(response, MAX_GIF_BYTES);
}

async function toAnimatedSticker(gifBuffer) {
    const sharp = require('sharp');
    const image = sharp(gifBuffer, {
        animated: true,
        limitInputPixels: MAX_PIXELS,
        failOn: 'warning'
    });
    const metadata = await image.metadata();
    if (metadata.format !== 'gif' || !Number.isInteger(metadata.pages) || metadata.pages < 2 ||
        !Number.isInteger(metadata.width) || !Number.isInteger(metadata.height) ||
        metadata.width * metadata.height > MAX_PIXELS || metadata.pages > 120) {
        throw new Error('The API did not return a supported animated GIF.');
    }
    return image
        .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 55, effort: 6, loop: 0 })
        .toBuffer();
}

module.exports = {
    command: 'animegif',
    async run(context) {
        const input = String(context.args || '').trim().toLowerCase();
        if (input && !/^[a-z]{2,24}$/.test(input)) {
            return `Usage: ${context.prefix || '.'}animegif [${CATEGORIES.join('|')}]`;
        }
        const category = input || CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
        if (!CATEGORIES.includes(category)) {
            return `Unknown anime GIF category. Choose one of: ${CATEGORIES.join(', ')}.`;
        }

        try {
            const data = await fetchJson(`${API_BASE}/${encodeURIComponent(category)}`);
            const asset = data?.results?.[0];
            if (!asset || typeof asset.url !== 'string') return `No anime GIF was found for “${category}”.`;
            const mediaUrl = validateMediaUrl(asset.url, category);
            const gif = await fetchGif(mediaUrl);
            const sticker = await toAnimatedSticker(gif);
            if (!Buffer.isBuffer(sticker) || sticker.length === 0 || sticker.length > MAX_STICKER_BYTES) {
                throw new Error('The converted animation is empty or too large for a WhatsApp sticker.');
            }
            return { payload: { sticker } };
        } catch (error) {
            const message = error?.name === 'TimeoutError' || error?.name === 'AbortError'
                ? 'The anime GIF request timed out. Please try again.'
                : 'Could not retrieve an anime GIF right now. Please try again later.';
            return message;
        }
    }
};
