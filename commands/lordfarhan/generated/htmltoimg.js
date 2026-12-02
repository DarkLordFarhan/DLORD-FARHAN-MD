'use strict';

const https = require('node:https');
const dns = require('node:dns/promises');
const net = require('node:net');
const { URL } = require('node:url');

// Reuses the screenshot endpoint already used by commands/ss.js.
const API_ENDPOINT = 'https://api.siputzx.my.id/api/tools/ssweb';
const REQUEST_TIMEOUT_MS = 12000;
const DNS_TIMEOUT_MS = 4000;
const MAX_URL_LENGTH = 2048;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function isPublicIpv4(address) {
    const octets = address.split('.').map(Number);
    if (octets.length !== 4 || octets.some(value => !Number.isInteger(value) || value < 0 || value > 255)) return false;
    const [a, b, c] = octets;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && (b === 0 || b === 168)) return false;
    if (a === 192 && b === 88 && c === 99) return false;
    if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
    if (a === 203 && b === 0 && c === 113) return false;
    return true;
}

function isPublicIpv6(address) {
    // Allow globally routed unicast only; other allocations include loopback,
    // link-local, unique-local, multicast, and IPv4-mapped addresses.
    const normalized = address.toLowerCase().split('%')[0];
    if (normalized.includes('.')) return false;
    const halves = normalized.split('::');
    if (halves.length > 2) return false;
    const left = halves[0] ? halves[0].split(':') : [];
    const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
    const missing = 8 - left.length - right.length;
    if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return false;
    const groups = [...left, ...Array(missing).fill('0'), ...right];
    if (groups.length !== 8 || groups.some(group => !/^[0-9a-f]{1,4}$/.test(group))) return false;
    const value = groups.reduce((result, group) => (result << 16n) | BigInt(`0x${group}`), 0n);
    const globalStart = 0x20000000000000000000000000000000n; // 2000::/3
    const globalEnd = 0x40000000000000000000000000000000n;
    const specialStart = 0x20010000000000000000000000000000n; // IETF special-purpose 2001::/23
    const specialEnd = 0x20010200000000000000000000000000n;
    return value >= globalStart && value < globalEnd && !(value >= specialStart && value < specialEnd);
}

function isPublicAddress(address) {
    const version = net.isIP(address);
    return version === 4 ? isPublicIpv4(address) : version === 6 ? isPublicIpv6(address) : false;
}

async function validateTarget(value) {
    if (typeof value !== 'string' || value.length > MAX_URL_LENGTH) {
        throw new Error(`Provide one HTTPS webpage URL (maximum ${MAX_URL_LENGTH} characters).`);
    }
    let target;
    try {
        target = new URL(value);
    } catch {
        throw new Error('Usage: .htmltoimg <https://example.com/page>');
    }
    if (target.protocol !== 'https:' || !target.hostname || target.username || target.password || target.port && target.port !== '443') {
        throw new Error('Only public HTTPS webpage URLs on the standard port are supported.');
    }
    const hostname = target.hostname.toLowerCase().replace(/\.$/, '');
    if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') || net.isIP(hostname)) {
        throw new Error('Use a public DNS hostname, not a local or IP-literal address.');
    }
    let timer;
    try {
        const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('Target hostname lookup timed out.')), DNS_TIMEOUT_MS);
        });
        const addresses = await Promise.race([dns.lookup(hostname, { all: true, verbatim: true }), timeout]);
        if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) {
            throw new Error('The target must resolve only to public internet addresses.');
        }
    } finally {
        clearTimeout(timer);
    }
    return target;
}

function hasImageSignature(buffer, contentType) {
    if (contentType === 'image/png') return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (contentType === 'image/jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (contentType === 'image/gif') return buffer.length >= 6 && (buffer.subarray(0, 6).toString('ascii') === 'GIF87a' || buffer.subarray(0, 6).toString('ascii') === 'GIF89a');
    if (contentType === 'image/webp') return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    return false;
}

function requestScreenshot(target) {
    return new Promise((resolve, reject) => {
        const endpoint = new URL(API_ENDPOINT);
        endpoint.searchParams.set('url', target.href);
        endpoint.searchParams.set('theme', 'light');
        endpoint.searchParams.set('device', 'desktop');

        let settled = false;
        const finish = (error, value) => {
            if (settled) return;
            settled = true;
            if (error) reject(error);
            else resolve(value);
        };

        let request;
        try {
            request = https.get(endpoint, {
                headers: { accept: 'image/png,image/jpeg,image/webp,image/gif', 'user-agent': 'LORD FARHAN BOT-htmltoimg/1.0' }
            }, response => {
                if (response.statusCode !== 200) {
                    response.resume();
                    finish(new Error('Screenshot service returned an unsuccessful response.'));
                    return;
                }
                const contentType = String(response.headers['content-type'] || '').split(';', 1)[0].trim().toLowerCase();
                if (!IMAGE_TYPES.has(contentType)) {
                    response.resume();
                    finish(new Error('Screenshot service did not return an image.'));
                    return;
                }
                const declaredLength = Number(response.headers['content-length']);
                if (Number.isFinite(declaredLength) && declaredLength > MAX_IMAGE_BYTES) {
                    response.destroy();
                    finish(new Error('Screenshot exceeded the 5 MB image limit.'));
                    return;
                }
                const chunks = [];
                let received = 0;
                response.on('data', chunk => {
                    received += chunk.length;
                    if (received > MAX_IMAGE_BYTES) {
                        response.destroy();
                        finish(new Error('Screenshot exceeded the 5 MB image limit.'));
                        return;
                    }
                    chunks.push(chunk);
                });
                response.on('end', () => {
                    const image = Buffer.concat(chunks, received);
                    if (!hasImageSignature(image, contentType)) {
                        finish(new Error('Screenshot service returned invalid image data.'));
                        return;
                    }
                    finish(null, { image, contentType });
                });
                response.on('error', error => finish(error));
            });
        } catch (error) {
            finish(error);
            return;
        }
        request.setTimeout(REQUEST_TIMEOUT_MS, () => request.destroy(new Error('Screenshot request timed out.')));
        request.on('error', error => finish(error));
    });
}

function safePrefix(value) {
    return typeof value === 'string' && value.length > 0 && value.length <= 8 ? value : '.';
}

module.exports = {
    // The LORD FARHAN BOT loader requires an exact filename/command match (no leading whitespace).
    command: 'htmltoimg',

    async run(context) {
        const prefix = safePrefix(context?.prefix);
        const input = typeof context?.args === 'string' ? context.args.trim() : '';
        if (!input) return `Usage: ${prefix}htmltoimg <https://example.com/page>\nRenders a public webpage as an image.`;
        if (!context?.message || !context?.sock || typeof context.sock.sendMessage !== 'function' || !context.chatId) {
            return 'I could not read this chat message. Please try again.';
        }

        try {
            const target = await validateTarget(input);
            const { image, contentType } = await requestScreenshot(target);
            return { payload: { image, mimetype: contentType, caption: `Webpage screenshot: ${target.hostname}` } };
        } catch (error) {
            const message = error?.message || '';
            if (/^(Provide one HTTPS|Usage:|Only public HTTPS|Use a public DNS|The target must resolve|Target hostname lookup)/.test(message)) {
                return message;
            }
            if (/Screenshot service returned an unsuccessful response/.test(message)) return 'The screenshot service is temporarily unavailable for that page.';
            if (/did not return an image|invalid image data|5 MB image limit/.test(message)) return `The page could not be converted to a supported image (maximum 5 MB).`;
            if (/timed out/i.test(message)) return 'The screenshot service timed out. Please try again later.';
            return 'The webpage could not be rendered right now. Check the URL and try again later.';
        }
    }
};
