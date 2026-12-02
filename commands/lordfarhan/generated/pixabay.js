'use strict';

const https = require('node:https');
const { URL } = require('node:url');

// Official Pixabay API documentation: https://pixabay.com/api/docs/
const API_URL = 'https://pixabay.com/api/';
const REQUEST_TIMEOUT_MS = 8000;
const MAX_JSON_BYTES = 128 * 1024;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_QUERY_LENGTH = 100;

function getHttpsResponse(url, { maxBytes, accept, validateType }) {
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
                    accept,
                    'user-agent': 'LORD FARHAN BOT-pixabay-command/1.0'
                }
            }, response => {
                if (response.statusCode !== 200) {
                    response.resume();
                    finish(new Error('Unexpected response status.'));
                    return;
                }

                const contentType = String(response.headers['content-type'] || '')
                    .split(';', 1)[0]
                    .trim()
                    .toLowerCase();
                if (!validateType(contentType)) {
                    response.resume();
                    finish(new Error('Unexpected response type.'));
                    return;
                }

                const declaredLength = Number(response.headers['content-length']);
                if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
                    response.destroy();
                    finish(new Error('Response exceeded its size limit.'));
                    return;
                }

                const chunks = [];
                let received = 0;
                response.on('data', chunk => {
                    received += chunk.length;
                    if (received > maxBytes) {
                        response.destroy(new Error('Response exceeded its size limit.'));
                        finish(new Error('Response exceeded its size limit.'));
                        return;
                    }
                    chunks.push(chunk);
                });
                response.on('end', () => {
                    if (received === 0) {
                        finish(new Error('The API returned an empty response.'));
                        return;
                    }
                    finish(null, { body: Buffer.concat(chunks), contentType });
                });
                response.on('aborted', () => finish(new Error('The API response was interrupted.')));
                response.on('error', error => finish(error));
            });
        } catch (error) {
            finish(error);
            return;
        }

        request.setTimeout(REQUEST_TIMEOUT_MS, () => request.destroy(new Error('The API request timed out.')));
        request.on('error', error => finish(error));
    });
}

function validateImageUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return null;
    try {
        const url = new URL(value);
        const hostname = url.hostname.toLowerCase();
        if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
        if (hostname !== 'pixabay.com' && !hostname.endsWith('.pixabay.com')) return null;
        if (!url.pathname.startsWith('/get/')) return null;
        return url;
    } catch {
        return null;
    }
}

function getApiKey() {
    const key = typeof process.env.PIXABAY_API_KEY === 'string' ? process.env.PIXABAY_API_KEY.trim() : '';
    return /^[A-Za-z0-9_-]{8,256}$/.test(key) ? key : '';
}

function cleanCaption(value) {
    if (typeof value !== 'string') return '';
    return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

module.exports = {
    // Must match the filename exactly for the LORD FARHAN BOT loader to dispatch this command.
    command: 'pixabay',

    async run(context) {
        const prefix = typeof context?.prefix === 'string' && context.prefix.length <= 8
            ? context.prefix
            : '.';
        const query = typeof context?.args === 'string' ? context.args.trim() : '';
        if (!query) return `Usage: ${prefix}pixabay <image search terms>`;
        if (query.length > MAX_QUERY_LENGTH || /[\u0000-\u001f\u007f]/.test(query)) {
            return `Search terms must be plain text no longer than ${MAX_QUERY_LENGTH} characters.`;
        }

        const apiKey = getApiKey();
        if (!apiKey) {
            return '❌ .pixabay is unavailable until the owner configures a valid PIXABAY_API_KEY environment variable.';
        }

        try {
            const apiUrl = new URL(API_URL);
            apiUrl.search = new URLSearchParams({
                key: apiKey,
                q: query,
                image_type: 'photo',
                safesearch: 'true',
                order: 'popular',
                per_page: '3'
            }).toString();

            const apiResponse = await getHttpsResponse(apiUrl, {
                maxBytes: MAX_JSON_BYTES,
                accept: 'application/json',
                validateType: type => type === 'application/json'
            });

            let result;
            try {
                result = JSON.parse(apiResponse.body.toString('utf8'));
            } catch {
                return '❌ Pixabay returned invalid search data. Please try again later.';
            }

            if (!result || !Array.isArray(result.hits)) {
                return '❌ Pixabay did not return usable search results. Check the API key and try again.';
            }
            if (result.hits.length === 0) return `No Pixabay photos found for “${query}”.`;

            const hit = result.hits[0];
            const imageUrl = validateImageUrl(hit?.webformatURL || hit?.largeImageURL);
            if (!imageUrl) return '❌ Pixabay returned an invalid image link. Please try another search.';

            const imageResponse = await getHttpsResponse(imageUrl, {
                maxBytes: MAX_IMAGE_BYTES,
                accept: 'image/jpeg,image/png,image/webp',
                validateType: type => ALLOWED_IMAGE_TYPES.has(type)
            });
            const author = cleanCaption(hit.user);
            const caption = `🖼️ Pixabay photo for: ${query}${author ? `\nPhoto by ${author}` : ''}`;
            return {
                payload: {
                    image: imageResponse.body,
                    mimetype: imageResponse.contentType,
                    caption
                }
            };
        } catch {
            return '❌ Could not search Pixabay or download its photo right now. Please try again later.';
        }
    }
};
