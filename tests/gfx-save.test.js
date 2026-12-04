const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const test = require('node:test');
const sharp = require('sharp');

const gfxCommand = require('../commands/gfx');
const saveCommand = require('../commands/save');
const { collectBoundedStream } = saveCommand;
const { GFX_STYLES, parseGfxRequest, createGfxSvg } = gfxCommand;

function makeStatusReply(quotedMessage, extraContext = {}) {
    return {
        key: { id: 'save-command', remoteJid: 'contact@s.whatsapp.net', fromMe: false },
        message: {
            extendedTextMessage: {
                text: '.save',
                contextInfo: {
                    stanzaId: 'status-message-id',
                    participant: 'status-author@s.whatsapp.net',
                    remoteJid: 'status@broadcast',
                    quotedMessage,
                    ...extraContext
                }
            }
        }
    };
}

test('`.gfx` creates a standalone PNG graphic and escapes user-supplied text', async () => {
    const sent = [];
    const message = {
        key: { id: 'gfx-command' },
        message: { conversation: '.gfx Korrih & Chizzy' }
    };

    await gfxCommand({ sendMessage: async (...args) => sent.push(args) }, 'chat@s.whatsapp.net', message, '.gfx Korrih & Chizzy');

    const payload = sent[0][1];
    assert.equal(payload.mimetype, 'image/png');
    assert.ok(Buffer.isBuffer(payload.image));
    assert.equal(payload.image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.match(payload.caption, /Korrih & Chizzy/);
    const metadata = await sharp(payload.image).metadata();
    assert.equal(metadata.width, 1024);
    assert.equal(metadata.height, 512);
    assert.match(gfxCommand.createGfxSvg(['A & <B>']), /A &amp; &lt;B&gt;/);
});

test('`.gfx` renders ten distinct styles and accepts named or numbered style selectors', async () => {
    assert.equal(GFX_STYLES.length, 10);
    const rendered = await Promise.all(GFX_STYLES.map(async style => {
        const svg = createGfxSvg(['Korrih Chizzy'], style.name);
        const png = await sharp(Buffer.from(svg)).png().toBuffer();
        assert.match(svg, new RegExp(style.label.toUpperCase()));
        assert.equal((await sharp(png).metadata()).width, 1024);
        return png.toString('base64');
    }));
    assert.equal(new Set(rendered).size, 10, 'each style should produce a distinct graphic');
    assert.equal(parseGfxRequest('neon Korrih Chizzy').style.name, 'neon');
    assert.equal(parseGfxRequest('10 Korrih Chizzy').style.name, 'galaxy');
    assert.equal(parseGfxRequest('Korrih Chizzy').style.name, 'royal');
});

test('`.gfx styles` lists the available designs and named-style use returns the selected design', async () => {
    const sent = [];
    const sock = { sendMessage: async (...args) => sent.push(args) };
    const stylesMessage = { key: {}, message: { conversation: '.gfx styles' } };
    await gfxCommand(sock, 'chat', stylesMessage, '.gfx styles');
    assert.match(sent[0][1].text, /1\. Royal Gold/);
    assert.match(sent[0][1].text, /10\. Galaxy Dream/);

    sent.length = 0;
    const neonMessage = { key: {}, message: { conversation: '.gfx neon Korrih Chizzy' } };
    await gfxCommand(sock, 'chat', neonMessage, '.gfx neon Korrih Chizzy');
    assert.match(sent[0][1].caption, /Neon Glow style/);
    assert.ok(Buffer.isBuffer(sent[0][1].image));
});

test('`.gfx` asks for text and rejects overlong input without sending an image', async () => {
    const sent = [];
    const sock = { sendMessage: async (...args) => sent.push(args) };
    await gfxCommand(sock, 'chat', { key: {}, message: { conversation: '.gfx' } }, '.gfx');
    assert.match(sent[0][1].text, /example: \.gfx/i);
    assert.equal(sent[0][1].image, undefined);

    sent.length = 0;
    const longName = 'x'.repeat(73);
    await gfxCommand(sock, 'chat', { key: {}, message: { conversation: `.gfx ${longName}` } }, `.gfx ${longName}`);
    assert.match(sent[0][1].text, /72 characters or fewer/i);
    assert.equal(sent[0][1].image, undefined);
});

test('`.save` restores a cached status photo and sends a normal image into the current chat', async () => {
    const sent = [];
    const lookups = [];
    const downloaded = Buffer.from('test-status-image');
    const cachedStatus = {
        key: {
            id: 'status-message-id',
            remoteJid: 'status@broadcast',
            participant: 'status-author@s.whatsapp.net',
            fromMe: false
        },
        message: {
            imageMessage: {
                url: 'https://media.example.test/status',
                mimetype: 'image/jpeg',
                caption: 'A saved status'
            }
        }
    };
    const message = makeStatusReply({ imageMessage: { mimetype: 'image/jpeg' } });
    const sock = {
        loadMessage: async (jid, id) => {
            lookups.push([jid, id]);
            return jid === 'status@broadcast' ? cachedStatus : null;
        },
        sendMessage: async (...args) => sent.push(args)
    };

    await saveCommand(sock, 'chat@s.whatsapp.net', message, {
        downloadMediaMessage: async (target, mode) => {
            assert.equal(mode, 'stream');
            assert.equal(target, cachedStatus);
            return Readable.from([downloaded]);
        }
    });

    assert.equal(lookups[0][0], 'status@broadcast');
    assert.equal(lookups[0][1], 'status-message-id');
    assert.equal(sent[0][0], 'chat@s.whatsapp.net');
    assert.deepEqual(sent[0][1], {
        image: downloaded,
        mimetype: 'image/jpeg',
        caption: 'A saved status'
    });
    assert.equal(sent[0][2].quoted, message);
});

test('`.save` loads the original status by stanza ID when the reply omits quotedMessage', async () => {
    const sent = [];
    const downloaded = Buffer.from('cached-status-video');
    const cachedStatus = {
        key: { id: 'status-message-id', remoteJid: 'status@broadcast', participant: 'status-author@s.whatsapp.net' },
        message: { videoMessage: { mimetype: 'video/mp4', caption: 'Saved from cache' } }
    };
    const messageWithoutQuotePayload = {
        key: { id: 'save-command', remoteJid: 'contact@s.whatsapp.net' },
        message: { extendedTextMessage: { text: '.save', contextInfo: {
            stanzaId: 'status-message-id',
            participant: 'status-author@s.whatsapp.net',
            remoteJid: 'status@broadcast'
        } } }
    };
    const sock = {
        loadMessage: async (jid, id) => jid === 'status@broadcast' && id === cachedStatus.key.id ? cachedStatus : null,
        sendMessage: async (...args) => sent.push(args)
    };

    await saveCommand(sock, 'contact@s.whatsapp.net', messageWithoutQuotePayload, {
        downloadMediaMessage: async target => {
            assert.equal(target, cachedStatus);
            return Readable.from([downloaded]);
        }
    });

    assert.deepEqual(sent[0][1].video, downloaded);
    assert.equal(sent[0][1].caption, 'Saved from cache');
});

test('`.save` falls back to Baileys content streaming when cached-message download fails', async () => {
    const sent = [];
    const message = makeStatusReply({
        videoMessage: { mimetype: 'video/mp4', caption: 'Morning update' }
    });
    let fallbackCalls = 0;
    const video = Buffer.from('status-video-bytes');
    const sock = {
        loadMessage: async () => null,
        sendMessage: async (...args) => sent.push(args)
    };

    await saveCommand(sock, 'chat@s.whatsapp.net', message, {
        downloadMediaMessage: async () => { throw new Error('primary download unavailable'); },
        downloadContentFromMessage: async (media, type) => {
            fallbackCalls++;
            assert.equal(type, 'video');
            assert.equal(media.caption, 'Morning update');
            return Readable.from([video]);
        }
    });

    assert.equal(fallbackCalls, 1);
    assert.deepEqual(sent[0][1].video, video);
    assert.equal(sent[0][1].caption, 'Morning update');
});

test('`.save` copies text-only status content and reports when no media or quote exists', async () => {
    const sent = [];
    const sock = { sendMessage: async (...args) => sent.push(args) };
    await saveCommand(sock, 'chat@s.whatsapp.net', makeStatusReply({ conversation: 'Keep moving forward.' }));
    assert.match(sent[0][1].text, /Saved status text:\nKeep moving forward\./);

    sent.length = 0;
    await saveCommand(sock, 'chat@s.whatsapp.net', {
        key: { id: 'no-quote' },
        message: { conversation: '.save' }
    });
    assert.match(sent[0][1].text, /reply to a status photo, video, or text/i);
});

test('`.save` bounds downloaded media size', async () => {
    await assert.rejects(
        collectBoundedStream(Readable.from([Buffer.from('1234')]), 3),
        /too large to save/i
    );
});
