const {
    downloadMediaMessage,
    downloadContentFromMessage
} = require('@whiskeysockets/baileys');
const { getPrefix } = require('./prefix');
const { withTimeout } = require('../lib/with-timeout');

const MAX_MEDIA_BYTES = 100 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 25_000;
const MEDIA_TYPES = [
    ['imageMessage', 'image'],
    ['videoMessage', 'video'],
    ['audioMessage', 'audio'],
    ['documentMessage', 'document'],
    ['stickerMessage', 'sticker']
];

function getQuotedContext(message) {
    function search(value, depth = 0) {
        if (!value || typeof value !== 'object' || depth > 15) return null;
        if (value.contextInfo?.quotedMessage || value.contextInfo?.stanzaId) return value.contextInfo;
        for (const child of Object.values(value)) {
            if (child && typeof child === 'object') {
                const found = search(child, depth + 1);
                if (found) return found;
            }
        }
        return null;
    }
    return search(message?.message);
}

function unwrapMessage(message) {
    let current = message;
    let depth = 0;
    while (current && depth++ < 15) {
        const wrapper = current.ephemeralMessage ||
            current.documentWithCaptionMessage ||
            current.viewOnceMessage ||
            current.viewOnceMessageV2 ||
            current.viewOnceMessageV2Extension;
        if (!wrapper?.message) break;
        current = wrapper.message;
    }
    return current;
}

function findMedia(message, depth = 0) {
    if (!message || typeof message !== 'object' || depth > 15) return null;
    const content = unwrapMessage(message);
    for (const [field, type] of MEDIA_TYPES) {
        if (content[field]) return { type, media: content[field] };
    }
    for (const child of Object.values(content)) {
        if (child && typeof child === 'object') {
            const found = findMedia(child, depth + 1);
            if (found) return found;
        }
    }
    return null;
}

function findText(message, depth = 0) {
    if (!message || typeof message !== 'object' || depth > 15) return '';
    const content = unwrapMessage(message);
    if (typeof content.conversation === 'string') return content.conversation;
    if (typeof content.extendedTextMessage?.text === 'string') return content.extendedTextMessage.text;
    for (const field of ['imageMessage', 'videoMessage', 'documentMessage']) {
        if (typeof content[field]?.caption === 'string' && content[field].caption) return content[field].caption;
    }
    for (const child of Object.values(content)) {
        if (child && typeof child === 'object') {
            const found = findText(child, depth + 1);
            if (found) return found;
        }
    }
    return '';
}

async function collectBoundedStream(stream, maxBytes = MAX_MEDIA_BYTES) {
    if (Buffer.isBuffer(stream) || stream instanceof Uint8Array) {
        const buffer = Buffer.from(stream);
        if (buffer.length > maxBytes) {
            const error = new Error('The media is too large to save (100 MB maximum).');
            error.code = 'MEDIA_TOO_LARGE';
            throw error;
        }
        return buffer;
    }
    if (!stream || typeof stream[Symbol.asyncIterator] !== 'function') {
        throw new Error('WhatsApp did not return a readable media stream.');
    }

    const chunks = [];
    let totalBytes = 0;
    try {
        for await (const chunk of stream) {
            const buffer = Buffer.from(chunk);
            totalBytes += buffer.length;
            if (totalBytes > maxBytes) {
                const error = new Error('The media is too large to save (100 MB maximum).');
                error.code = 'MEDIA_TOO_LARGE';
                stream.destroy?.(error);
                throw error;
            }
            chunks.push(buffer);
        }
    } catch (error) {
        stream.destroy?.();
        throw error;
    }
    if (!totalBytes) throw new Error('WhatsApp returned an empty media file.');
    return Buffer.concat(chunks, totalBytes);
}

async function downloadQuotedMedia(sock, targetMessage, media, type, options = {}) {
    const highLevelDownload = options.downloadMediaMessage ||
        sock.downloadMediaMessage || downloadMediaMessage;
    const lowLevelDownload = options.downloadContentFromMessage || downloadContentFromMessage;
    const logger = sock.logger && typeof sock.logger.info === 'function'
        ? sock.logger
        : { info() {} };
    const downloadContext = {
        logger,
        ...(typeof sock.updateMediaMessage === 'function'
            ? { reuploadRequest: sock.updateMediaMessage }
            : {})
    };

    let stream;
    if (typeof highLevelDownload === 'function') {
        try {
            stream = await withTimeout(
                () => highLevelDownload(targetMessage, 'stream', {}, downloadContext),
                DOWNLOAD_TIMEOUT_MS,
                'WhatsApp did not start the status download in time.'
            );
            return await withTimeout(
                () => collectBoundedStream(stream),
                DOWNLOAD_TIMEOUT_MS,
                'Status download timed out.'
            );
        } catch (error) {
            stream?.destroy?.();
            if (error.code === 'MEDIA_TOO_LARGE' || error.code === 'COMMAND_TIMEOUT') throw error;
            if (typeof lowLevelDownload !== 'function') throw error;
            console.warn('[SAVE] Baileys message download failed; trying content-stream fallback:', error?.message || error);
        }
    }

    if (typeof lowLevelDownload !== 'function') {
        throw new Error('This Baileys build does not expose a supported media download helper.');
    }
    const fallbackStream = await withTimeout(
        () => lowLevelDownload(media, type),
        DOWNLOAD_TIMEOUT_MS,
        'WhatsApp did not start the status download in time.'
    );
    return withTimeout(
        () => collectBoundedStream(fallbackStream),
        DOWNLOAD_TIMEOUT_MS,
        'Status download timed out.'
    );
}

async function loadCachedQuote(sock, context, chatId) {
    if (!context?.stanzaId || typeof sock.loadMessage !== 'function') return null;
    const candidates = [...new Set(['status@broadcast', context.remoteJid, chatId].filter(Boolean))];
    for (const jid of candidates) {
        try {
            const cached = await sock.loadMessage(jid, context.stanzaId);
            if (cached?.key?.id === context.stanzaId && cached.message) return cached;
        } catch (error) {
            console.warn('[SAVE] Could not load quoted message from cache:', error?.message || error);
        }
    }
    return null;
}

function getTargetMessage(chatId, context, quotedMessage, cachedMessage) {
    if (cachedMessage?.message) return cachedMessage;
    return {
        key: {
            remoteJid: context.remoteJid || 'status@broadcast',
            id: context.stanzaId,
            ...(context.participant ? { participant: context.participant } : {}),
            ...(context.participantPn ? { participantPn: context.participantPn } : {}),
            fromMe: false
        },
        message: quotedMessage
    };
}

async function saveCommand(sock, chatId, message, options = {}) {
    const context = getQuotedContext(message);
    const prefix = getPrefix(message?.key?.participant || message?.key?.remoteJid);
    if (!context?.quotedMessage && !context?.stanzaId) {
        await sock.sendMessage(chatId, {
            text: `Reply to a status photo, video, or text with ${prefix}save.`
        }, { quoted: message });
        return;
    }

    try {
        const quotedMessage = context.quotedMessage;
        const cachedMessage = await loadCachedQuote(sock, context, chatId);
        const mediaSource = cachedMessage?.message || quotedMessage;
        if (!mediaSource) {
            await sock.sendMessage(chatId, {
                text: '❌ I could not retrieve that status. It may have expired or is no longer available.'
            }, { quoted: message });
            return;
        }
        const found = findMedia(mediaSource);

        if (!found) {
            const text = findText(mediaSource);
            if (text) {
                await sock.sendMessage(chatId, {
                    text: `📝 Saved status text:\n${text}`
                }, { quoted: message });
                return;
            }
            await sock.sendMessage(chatId, {
                text: '❌ I could not find savable text, photo, video, or audio in that reply.'
            }, { quoted: message });
            return;
        }

        const targetMessage = getTargetMessage(chatId, context, quotedMessage, cachedMessage);
        const mediaBuffer = await downloadQuotedMedia(sock, targetMessage, found.media, found.type, options);
        const caption = found.media.caption || '✅ Saved status media';
        let payload;
        switch (found.type) {
            case 'image':
                payload = { image: mediaBuffer, mimetype: found.media.mimetype || 'image/jpeg', caption };
                break;
            case 'video':
                payload = { video: mediaBuffer, mimetype: found.media.mimetype || 'video/mp4', caption };
                break;
            case 'audio':
                payload = { audio: mediaBuffer, mimetype: found.media.mimetype || 'audio/mpeg', ptt: false };
                break;
            case 'sticker':
                payload = { sticker: mediaBuffer };
                break;
            case 'document':
                payload = {
                    document: mediaBuffer,
                    mimetype: found.media.mimetype || 'application/octet-stream',
                    fileName: found.media.fileName || 'saved-status-file'
                };
                break;
            default:
                throw new Error('This media type cannot be saved.');
        }
        await sock.sendMessage(chatId, payload, { quoted: message });
    } catch (error) {
        console.error('[SAVE] Could not save replied media:', error?.stack || error);
        await sock.sendMessage(chatId, {
            text: `❌ Could not save that status: ${String(error?.message || error).slice(0, 180)}. Try again while the status is still available.`
        }, { quoted: message });
    }
}

module.exports = saveCommand;
module.exports.collectBoundedStream = collectBoundedStream;
module.exports.findMedia = findMedia;
module.exports.getQuotedContext = getQuotedContext;
