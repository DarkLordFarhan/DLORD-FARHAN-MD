const fs = require('node:fs');
const path = require('node:path');

const generatedDirectory = path.join(__dirname, 'generated');
let handlersByName = null;
let cachedDirectoryMtime = -1;

function loadHandlers() {
    let directoryMtime = -1;
    try {
        directoryMtime = fs.statSync(generatedDirectory).mtimeMs;
    } catch {
        return new Map();
    }
    if (handlersByName && directoryMtime === cachedDirectoryMtime) return handlersByName;

    const next = new Map();
    for (const filename of fs.readdirSync(generatedDirectory).filter(name => /^[a-z0-9_-]+\.js$/i.test(name)).sort()) {
        const command = filename.slice(0, -3).toLowerCase();
        try {
            const exported = require(path.join(generatedDirectory, filename));
            if (exported && typeof exported.run === 'function' && (!exported.command || exported.command.toLowerCase() === command)) {
                next.set(command, exported);
            } else {
                console.error(`[LORD FARHAN BOT] Ignoring invalid command module: ${filename}`);
            }
        } catch (error) {
            console.error(`[LORD FARHAN BOT] Could not load ${filename}:`, error.message);
        }
    }
    handlersByName = next;
    cachedDirectoryMtime = directoryMtime;
    return handlersByName;
}

async function sendResult(sock, chatId, message, result) {
    if (result === false || result == null) return false;
    if (result === true || result.handled === true) return true;

    if (typeof result === 'string') {
        await sock.sendMessage(chatId, { text: result }, { quoted: message });
        return true;
    }

    if (typeof result !== 'object') throw new TypeError('Command handler returned an unsupported result.');
    if (result.handled === false) return false;

    const options = { ...(result.options || {}) };
    if (result.quoted !== false && options.quoted === undefined) options.quoted = message;
    if (result.payload && typeof result.payload === 'object') {
        await sock.sendMessage(chatId, result.payload, options);
        return true;
    }
    if (typeof result.text === 'string') {
        await sock.sendMessage(chatId, { text: result.text, ...(result.contextInfo ? { contextInfo: result.contextInfo } : {}) }, options);
        return true;
    }
    if (result.handled === true) return true;

    // Allow a Baileys sendMessage payload to be returned directly for media handlers.
    await sock.sendMessage(chatId, result, options);
    return true;
}

async function handleLordFarhanCommand(sock, chatId, message, userMessage, rawText, senderId, metadata = {}) {
    const match = String(userMessage || '').match(/^\.([a-z0-9_-]+)(?:\s+([\s\S]*))?$/i);
    if (!match) return false;
    const command = match[1].toLowerCase();
    const handler = loadHandlers().get(command);
    if (!handler) return false;

    const rawCommandToken = String(rawText || '').trim().split(/\s+/, 1)[0] || `.${command}`;
    const args = String(rawText || '').trim().replace(/^\S+\s*/, '');
    const prefix = rawCommandToken.slice(0, Math.max(0, rawCommandToken.length - command.length)) || '.';
    const context = {
        sock,
        chatId,
        message,
        senderId,
        command,
        args,
        rawText: String(rawText || ''),
        userMessage: String(userMessage || ''),
        prefix,
        ...metadata
    };

    try {
        const result = await handler.run(context);
        return await sendResult(sock, chatId, message, result);
    } catch (error) {
        console.error(`[LORD FARHAN BOT] ${command} failed:`, error.message);
        await sock.sendMessage(chatId, { text: `❌ .${command} could not complete. Please try again later.` }, { quoted: message });
        return true;
    }
}

module.exports = { handleLordFarhanCommand, loadHandlers, sendResult };
