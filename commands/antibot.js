const fs = require('fs');
const path = require('path');
const normalizeJid = require('../lib/normalize-jid');

const DEFAULT_CONFIG_PATH = path.join(__dirname, '..', 'data', 'antibotSettings.json');
const COMMAND_PREFIX_PATTERN = /^\s*[.!/][a-z][a-z0-9_-]*(?:\s|$)/i;

function readAllSettings(filePath = DEFAULT_CONFIG_PATH) {
    try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
        if (error.code !== 'ENOENT') console.error('[ANTIBOT] Could not read settings:', error.message);
        return {};
    }
}

function normalizeBotList(value) {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.map(normalizeJid).filter(jid => /@(s\.whatsapp\.net|lid)$/.test(jid)))];
}

function getGroupSettings(groupId, filePath = DEFAULT_CONFIG_PATH) {
    const entry = readAllSettings(filePath)[groupId] || {};
    return {
        enabled: entry.enabled === true,
        bots: normalizeBotList(entry.bots)
    };
}

function saveGroupSettings(groupId, settings, filePath = DEFAULT_CONFIG_PATH) {
    const allSettings = readAllSettings(filePath);
    allSettings[groupId] = {
        enabled: settings.enabled === true,
        bots: normalizeBotList(settings.bots)
    };
    try {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        const tempPath = `${filePath}.tmp`;
        fs.writeFileSync(tempPath, JSON.stringify(allSettings, null, 2));
        fs.renameSync(tempPath, filePath);
        return true;
    } catch (error) {
        console.error('[ANTIBOT] Could not save settings:', error.message);
        try { fs.unlinkSync(`${filePath}.tmp`); } catch {}
        return false;
    }
}

function getMessageContext(message) {
    return message?.message?.extendedTextMessage?.contextInfo ||
        message?.message?.imageMessage?.contextInfo ||
        message?.message?.videoMessage?.contextInfo || {};
}

function getTargetJids(message) {
    const context = getMessageContext(message);
    const mentioned = Array.isArray(context.mentionedJid) ? context.mentionedJid : [];
    const targets = mentioned.length ? mentioned : [context.participant].filter(Boolean);
    return normalizeBotList(targets);
}

function getBotJids(sock) {
    return new Set([sock?.user?.id, sock?.user?.lid].map(normalizeJid).filter(Boolean));
}

function getCommandText(message, suppliedText) {
    return String(suppliedText || message?.message?.conversation || message?.message?.extendedTextMessage?.text || '').trim();
}

function formatStatus(settings) {
    const bots = settings.bots.length
        ? settings.bots.map(jid => `• ${jid}`).join('\n')
        : '• No bot accounts listed yet';
    return `*AntiBot: ${settings.enabled ? 'ON' : 'OFF'}*\nListed bot accounts:\n${bots}`;
}

async function antibotCommand(sock, chatId, message, userMessage, isSenderAdmin, isBotAdmin, options = {}) {
    const filePath = options.filePath || DEFAULT_CONFIG_PATH;
    try {
        if (!String(chatId || '').endsWith('@g.us')) {
            await sock.sendMessage(chatId, { text: 'The .antibot command can only be used in a group.' }, { quoted: message });
            return;
        }
        if (!isSenderAdmin) {
            await sock.sendMessage(chatId, { text: 'Only group admins can configure .antibot.' }, { quoted: message });
            return;
        }

        const commandText = getCommandText(message, userMessage);
        const args = commandText.split(/\s+/).slice(1);
        const action = String(args[0] || 'help').toLowerCase();
        const settings = getGroupSettings(chatId, filePath);

        if (action === 'help') {
            await sock.sendMessage(chatId, {
                text: '*ANTIBOT SETUP*\n.antibot add @bot — mark a bot account\n.antibot remove @bot — unmark it\n.antibot list — show marked accounts\n.antibot on / off — enable or disable filtering\nOnly command messages from accounts you explicitly list are deleted.'
            }, { quoted: message });
            return;
        }

        if (action === 'on') {
            if (!settings.bots.length) {
                await sock.sendMessage(chatId, { text: 'List the other bot account(s) first with .antibot add @bot.' }, { quoted: message });
                return;
            }
            if (!isBotAdmin) {
                await sock.sendMessage(chatId, { text: 'I need to be a group admin to delete other bots’ command messages.' }, { quoted: message });
                return;
            }
            settings.enabled = true;
            const saved = saveGroupSettings(chatId, settings, filePath);
            await sock.sendMessage(chatId, { text: saved ? '*AntiBot is ON.* Commands from listed bot accounts will be deleted.' : 'Could not save AntiBot settings.' }, { quoted: message });
            return;
        }

        if (action === 'off') {
            settings.enabled = false;
            const saved = saveGroupSettings(chatId, settings, filePath);
            await sock.sendMessage(chatId, { text: saved ? '*AntiBot is OFF.*' : 'Could not save AntiBot settings.' }, { quoted: message });
            return;
        }

        if (action === 'status' || action === 'list') {
            await sock.sendMessage(chatId, { text: formatStatus(settings) }, { quoted: message });
            return;
        }

        if (action === 'add' || action === 'remove') {
            const targets = getTargetJids(message);
            if (!targets.length) {
                await sock.sendMessage(chatId, {
                    text: `Mention or reply to the bot account to ${action} it. Example: .antibot ${action} @bot`
                }, { quoted: message });
                return;
            }
            const ownJids = getBotJids(sock);
            if (action === 'add' && targets.some(jid => ownJids.has(jid))) {
                await sock.sendMessage(chatId, { text: 'I cannot add my own account to the restricted bot list.' }, { quoted: message });
                return;
            }
            const current = new Set(settings.bots);
            for (const target of targets) {
                if (action === 'add') current.add(target);
                else current.delete(target);
            }
            settings.bots = [...current];
            if (!settings.bots.length) settings.enabled = false;
            const saved = saveGroupSettings(chatId, settings, filePath);
            const verb = action === 'add' ? 'Added' : 'Removed';
            await sock.sendMessage(chatId, {
                text: saved ? `${verb} ${targets.join(', ')}.\n${formatStatus(settings)}` : 'Could not save AntiBot settings.'
            }, { quoted: message });
            return;
        }

        await sock.sendMessage(chatId, { text: 'Use .antibot to see the setup commands.' }, { quoted: message });
    } catch (error) {
        console.error('[ANTIBOT] Command failed:', error?.message || error);
        await sock.sendMessage(chatId, { text: 'AntiBot could not update its settings.' }, { quoted: message });
    }
}

async function handleAntiBotDetection(sock, chatId, message, userMessage, options = {}) {
    if (!String(chatId || '').endsWith('@g.us') || message?.key?.fromMe || !COMMAND_PREFIX_PATTERN.test(String(userMessage || ''))) {
        return false;
    }

    const settings = getGroupSettings(chatId, options.filePath || DEFAULT_CONFIG_PATH);
    if (!settings.enabled) return false;

    const senderJid = normalizeJid(message?.key?.participant || '');
    if (!senderJid || getBotJids(sock).has(senderJid) || !settings.bots.includes(senderJid)) return false;

    try {
        await sock.sendMessage(chatId, {
            delete: {
                remoteJid: chatId,
                fromMe: false,
                id: message.key.id,
                participant: senderJid
            }
        });
    } catch (error) {
        console.error('[ANTIBOT] Could not delete a listed bot command:', error?.message || error);
    }
    return true;
}

module.exports = {
    antibotCommand,
    formatStatus,
    getGroupSettings,
    handleAntiBotDetection,
    isCommandMessage: text => COMMAND_PREFIX_PATTERN.test(String(text || '')),
    saveGroupSettings
};
