const fs = require('fs');
const path = require('path');
const normalizeJid = require('../lib/normalize-jid');

const DEFAULT_PREFIX = '.';
const DEFAULT_CONFIG_PATH = path.join(__dirname, '..', 'data', 'userPrefixes.json');
const PREFIX_PATTERN = /^[^\p{L}\p{N}\s]{1,4}$/u;

function readSettings(filePath = DEFAULT_CONFIG_PATH) {
    try {
        const value = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch (error) {
        if (error.code !== 'ENOENT') console.error('[PREFIX] Could not read settings:', error.message);
        return {};
    }
}

function getPrefix(userId, filePath = DEFAULT_CONFIG_PATH) {
    const jid = normalizeJid(userId);
    if (!jid) return DEFAULT_PREFIX;
    const value = readSettings(filePath)[jid];
    return isValidPrefix(value) ? value : DEFAULT_PREFIX;
}

function isValidPrefix(prefix) {
    return typeof prefix === 'string' && PREFIX_PATTERN.test(prefix);
}

function setPrefix(userId, prefix, filePath = DEFAULT_CONFIG_PATH) {
    const jid = normalizeJid(userId);
    if (!jid || !isValidPrefix(prefix)) return false;
    const settings = readSettings(filePath);
    settings[jid] = prefix;
    try {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        const temporaryFile = `${filePath}.tmp`;
        fs.writeFileSync(temporaryFile, JSON.stringify(settings, null, 2));
        fs.renameSync(temporaryFile, filePath);
        return true;
    } catch (error) {
        console.error('[PREFIX] Could not save settings:', error.message);
        try { fs.unlinkSync(`${filePath}.tmp`); } catch {}
        return false;
    }
}

function normalizeCommandText(text, userId, filePath = DEFAULT_CONFIG_PATH) {
    const normalized = String(text || '').trim().toLowerCase();
    const prefix = getPrefix(userId, filePath);
    const compacted = normalized.replace(new RegExp(`^${escapeRegExp(prefix)}\\s+`, 'u'), prefix);

    // Keep the default prefix available for backwards compatibility; translate a
    // sender's personal prefix to the canonical dot prefix used by dispatch.
    if (prefix !== DEFAULT_PREFIX && compacted.startsWith(prefix) && compacted.length > prefix.length) {
        return `${DEFAULT_PREFIX}${compacted.slice(prefix.length)}`;
    }
    if (compacted.startsWith(DEFAULT_PREFIX)) return compacted;
    return compacted;
}

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function prefixCommand(sock, chatId, message, userMessage, userId, options = {}) {
    const filePath = options.filePath || DEFAULT_CONFIG_PATH;
    const currentPrefix = getPrefix(userId, filePath);
    const requestedPrefix = String(userMessage || '').trim().split(/\s+/).slice(1).join(' ');

    if (!requestedPrefix) {
        await sock.sendMessage(chatId, {
            text: `Your prefix is currently “${currentPrefix}”.\nSet one with .prefix <symbol> (1–4 symbols), or use .prefix reset.\nYour current prefix remains supported, and . still works.`
        }, { quoted: message });
        return;
    }

    const nextPrefix = /^reset$/i.test(requestedPrefix) ? DEFAULT_PREFIX : requestedPrefix;
    if (!isValidPrefix(nextPrefix)) {
        await sock.sendMessage(chatId, {
            text: 'Choose 1–4 punctuation or emoji symbols with no spaces or letters/numbers. Example: .prefix !'
        }, { quoted: message });
        return;
    }
    if (!setPrefix(userId, nextPrefix, filePath)) {
        await sock.sendMessage(chatId, { text: 'Could not save your prefix. Please try again.' }, { quoted: message });
        return;
    }

    await sock.sendMessage(chatId, {
        text: nextPrefix === DEFAULT_PREFIX
            ? 'Your prefix has been reset to “.”. Your commands are ready to use.'
            : `Your personal prefix is now “${nextPrefix}”. Use ${nextPrefix}menu or any command with it. The default “.” prefix still works too.`
    }, { quoted: message });
}

module.exports = {
    DEFAULT_PREFIX,
    getPrefix,
    isValidPrefix,
    normalizeCommandText,
    prefixCommand,
    setPrefix
};
