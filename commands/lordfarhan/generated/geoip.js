'use strict';

const net = require('node:net');

const API_BASE = 'https://ipwho.is/';
const REQUEST_TIMEOUT_MS = 5000;
const MAX_RESPONSE_BYTES = 16 * 1024;

function ipv4ToNumber(ip) {
    return ip.split('.').reduce((value, octet) => (value * 256) + Number(octet), 0);
}

function isPublicIpv4(ip) {
    const value = ipv4ToNumber(ip);
    // Exclude private, loopback, link-local, shared, documentation, benchmarking,
    // multicast, and other special-use IPv4 allocations (IANA special-purpose registry).
    const blocked = [
        ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
        ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24],
        ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
        ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
        ['224.0.0.0', 4], ['240.0.0.0', 4]
    ];
    return !blocked.some(([network, prefix]) => {
        const mask = (0xffffffff << (32 - prefix)) >>> 0;
        return ((value >>> 0) & mask) === ((ipv4ToNumber(network) >>> 0) & mask);
    });
}

function ipv6ToBigInt(ip) {
    let address = ip.toLowerCase();
    if (address.includes('.')) {
        const lastColon = address.lastIndexOf(':');
        const embedded = address.slice(lastColon + 1);
        if (net.isIP(embedded) !== 4) return null;
        const octets = embedded.split('.').map(Number);
        const high = ((octets[0] << 8) | octets[1]).toString(16);
        const low = ((octets[2] << 8) | octets[3]).toString(16);
        address = `${address.slice(0, lastColon)}:${high}:${low}`;
    }

    const halves = address.split('::');
    if (halves.length > 2) return null;
    const left = halves[0] ? halves[0].split(':') : [];
    const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
    const missing = 8 - left.length - right.length;
    if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null;
    const groups = [...left, ...Array(missing).fill('0'), ...right];
    if (groups.length !== 8 || groups.some(group => !/^[0-9a-f]{1,4}$/.test(group))) return null;
    return groups.reduce((value, group) => (value << 16n) | BigInt(`0x${group}`), 0n);
}

function isPublicIpv6(ip) {
    const value = ipv6ToBigInt(ip);
    if (value === null) return false;
    // GeoIP is limited to globally allocated unicast 2000::/3. Exclude the
    // IETF special-purpose 2001::/23 block, which includes documentation/tunnels.
    const globalUnicastStart = 0x20000000000000000000000000000000n;
    const globalUnicastEnd = 0x40000000000000000000000000000000n;
    const ietfSpecialStart = 0x20010000000000000000000000000000n;
    const ietfSpecialEnd = 0x20010200000000000000000000000000n;
    return value >= globalUnicastStart && value < globalUnicastEnd &&
        !(value >= ietfSpecialStart && value < ietfSpecialEnd);
}

function isPublicIp(ip) {
    const version = net.isIP(ip);
    return version === 4 ? isPublicIpv4(ip) : version === 6 ? isPublicIpv6(ip) : false;
}

function cleanField(value, maxLength = 100) {
    if (typeof value !== 'string') return '';
    return value.replace(/[\r\n\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

async function readBoundedJson(response) {
    const contentType = response.headers?.get?.('content-type') || '';
    if (!/^application\/(?:[a-z0-9.+-]*\+)?json(?:\s*;|$)/i.test(contentType)) {
        throw new Error('The lookup service returned an unexpected response type.');
    }

    const declaredLength = Number(response.headers?.get?.('content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
        throw new Error('The lookup service response was too large.');
    }
    if (!response.body || typeof response.body.getReader !== 'function') {
        throw new Error('The lookup service returned an unreadable response.');
    }

    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > MAX_RESPONSE_BYTES) {
                await reader.cancel().catch(() => {});
                throw new Error('The lookup service response was too large.');
            }
            chunks.push(Buffer.from(value));
        }
    } finally {
        reader.releaseLock();
    }
    return JSON.parse(Buffer.concat(chunks, total).toString('utf8'));
}

async function lookupIp(ip) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
        // Free, keyless HTTPS GeoIP endpoint: https://ipwho.is/
        const response = await fetch(`${API_BASE}${encodeURIComponent(ip)}`, {
            method: 'GET',
            headers: { accept: 'application/json' },
            redirect: 'error',
            signal: controller.signal
        });
        if (!response.ok) throw new Error('The lookup service is temporarily unavailable.');
        return await readBoundedJson(response);
    } catch (error) {
        if (error.name === 'AbortError') throw new Error('The lookup request timed out. Please try again.');
        if (error instanceof SyntaxError) throw new Error('The lookup service returned invalid data.');
        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

module.exports = {
    command: 'geoip',
    async run(context) {
        const input = String(context?.args || '').trim();
        if (!input || input.length > 45 || /\s/.test(input)) {
            return { text: `Usage: ${context?.prefix || '.'}geoip <public IP address>\nOnly public IPv4/IPv6 literals are accepted; no domains or private addresses.` };
        }
        if (!isPublicIp(input)) {
            return { text: 'Enter a valid globally routable public IPv4 or IPv6 address. Private, reserved, and malformed addresses are not looked up.' };
        }

        try {
            const data = await lookupIp(input);
            if (!data || data.success !== true || typeof data.ip !== 'string' || net.isIP(data.ip) === 0) {
                return { text: 'No GeoIP result was available for that address.' };
            }
            const country = cleanField(data.country);
            const region = cleanField(data.region);
            if (!country && !region) return { text: 'No coarse location result was available for that address.' };

            const connection = data.connection && typeof data.connection === 'object' ? data.connection : {};
            const isp = cleanField(connection.isp, 100);
            const lines = [
                `🌐 Public IP: ${cleanField(data.ip, 45)}`,
                `Approximate network region: ${[region, country].filter(Boolean).join(', ') || country}`
            ];
            if (isp) lines.push(`Network provider: ${isp}`);
            lines.push('This is coarse network geolocation, not a person or device locator; it may be inaccurate.');
            return { text: lines.join('\n') };
        } catch (error) {
            return { text: `GeoIP lookup failed: ${cleanField(error.message, 150) || 'please try again later.'}` };
        }
    }
};
