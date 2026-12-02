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

function parseCommandMessage(text, userId, filePath = DEFAULT_CONFIG_PATH) {
    const normalized = String(text || '').trim().toLowerCase();
    const prefix = getPrefix(userId, filePath);
    const compacted = normalized.replace(new RegExp(`^${escapeRegExp(prefix)}\\s+`, 'u'), prefix);
    const isCommand = compacted.startsWith(prefix) && compacted.length > prefix.length;

    // Only a message beginning with this user's current prefix is a command.
    // Once customized, the default dot prefix is ordinary text for that user.
    const commandText = isCommand && prefix !== DEFAULT_PREFIX
        ? `${DEFAULT_PREFIX}${compacted.slice(prefix.length)}`
        : compacted;
    return { isCommand, commandText, prefix };
}

function normalizeCommandText(text, userId, filePath = DEFAULT_CONFIG_PATH) {
    return parseCommandMessage(text, userId, filePath).commandText;
}

function isCommandMessage(text, userId, filePath = DEFAULT_CONFIG_PATH) {
    return parseCommandMessage(text, userId, filePath).isCommand;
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
            text: `Your prefix is currently “${currentPrefix}”.\nSet one with ${currentPrefix}prefix <symbol> (1–4 symbols), or use ${currentPrefix}prefix reset.\nOnly your selected prefix works for you.`
        }, { quoted: message });
        return;
    }

    const nextPrefix = /^reset$/i.test(requestedPrefix) ? DEFAULT_PREFIX : requestedPrefix;
    if (!isValidPrefix(nextPrefix)) {
        await sock.sendMessage(chatId, {
            text: `Choose 1–4 punctuation or emoji symbols with no spaces or letters/numbers. Example: ${currentPrefix}prefix !`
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
            : `Your personal prefix is now “${nextPrefix}”. Use ${nextPrefix}menu or any command with it. Only “${nextPrefix}” works for you now.`
    }, { quoted: message });
}

module.exports = {
    DEFAULT_PREFIX,
    getPrefix,
    isCommandMessage,
    isValidPrefix,
    normalizeCommandText,
    parseCommandMessage,
    prefixCommand,
    setPrefix
};
