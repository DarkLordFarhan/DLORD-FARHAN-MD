const sharp = require('sharp');

const WIDTH = 1024;
const HEIGHT = 512;
const MAX_TEXT_GRAPHEMES = 72;
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function escapeXml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function graphemes(value) {
    return Array.from(segmenter.segment(value), item => item.segment);
}

function wrapText(value, maxPerLine = 20) {
    const words = value.split(/\s+/u).filter(Boolean);
    const lines = [];
    let line = '';

    for (const word of words) {
        const parts = graphemes(word);
        while (parts.length > maxPerLine) {
            const chunk = parts.splice(0, maxPerLine).join('');
            if (line) {
                lines.push(line);
                line = '';
            }
            lines.push(chunk);
        }
        const remaining = parts.join('');
        if (!remaining) continue;
        if (line && graphemes(`${line} ${remaining}`).length > maxPerLine) {
            lines.push(line);
            line = remaining;
        } else {
            line = line ? `${line} ${remaining}` : remaining;
        }
    }

    if (line) lines.push(line);
    return lines;
}

function getCommandText(message, rawText) {
    const source = String(
        rawText ||
        message?.message?.conversation ||
        message?.message?.extendedTextMessage?.text ||
        message?.message?.imageMessage?.caption ||
        message?.message?.videoMessage?.caption ||
        ''
    ).trim();
    return source.replace(/^\S+\s*/u, '').replace(/\s+/gu, ' ').trim();
}

function createGfxSvg(lines) {
    const fontSize = lines.length === 1 ? 92 : lines.length === 2 ? 76 : 60;
    const lineGap = Math.round(fontSize * 1.12);
    const firstY = Math.round(HEIGHT / 2 - ((lines.length - 1) * lineGap) / 2 + fontSize * 0.34);
    const text = lines.map((line, index) =>
        `<text x="512" y="${firstY + index * lineGap}" text-anchor="middle" class="title">${escapeXml(line)}</text>`
    ).join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#080b18"/>
      <stop offset="0.52" stop-color="#18244d"/>
      <stop offset="1" stop-color="#32154f"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff3b0"/>
      <stop offset="0.45" stop-color="#ffd15c"/>
      <stop offset="1" stop-color="#ff7b46"/>
    </linearGradient>
    <radialGradient id="glow">
      <stop offset="0" stop-color="#7f5dff" stop-opacity="0.52"/>
      <stop offset="1" stop-color="#7f5dff" stop-opacity="0"/>
    </radialGradient>
    <filter id="shadow" x="-30%" y="-50%" width="160%" height="200%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="blur"/>
      <feOffset dy="5" result="offset"/>
      <feComponentTransfer><feFuncA type="linear" slope="0.8"/></feComponentTransfer>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <style>
      .title { font-family: DejaVu Sans, Arial, sans-serif; font-weight: 900; font-size: ${fontSize}px; fill: url(#gold); stroke: #fff6d6; stroke-opacity: .72; stroke-width: 1.5px; paint-order: stroke fill; filter: url(#shadow); }
      .small { font-family: DejaVu Sans, Arial, sans-serif; font-size: 22px; font-weight: 700; letter-spacing: 6px; fill: #e5e9ff; }
    </style>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" rx="32" fill="url(#bg)"/>
  <ellipse cx="185" cy="115" rx="350" ry="250" fill="url(#glow)"/>
  <ellipse cx="900" cy="430" rx="330" ry="240" fill="url(#glow)"/>
  <path d="M0 392 L260 512 H0 Z M1024 0 H835 L1024 128 Z" fill="#d74fff" opacity=".11"/>
  <path d="M62 68 H962 V444 H62 Z" fill="none" stroke="#c9c5ff" stroke-opacity=".68" stroke-width="2"/>
  <path d="M78 84 H946 V428 H78 Z" fill="none" stroke="#ffd15c" stroke-opacity=".34" stroke-width="1"/>
  <path d="M62 112 H150 M874 400 H962" stroke="#ffd15c" stroke-width="5" stroke-linecap="round"/>
  <circle cx="512" cy="124" r="5" fill="#fff2b2"/>
  <circle cx="512" cy="388" r="5" fill="#fff2b2"/>
  ${text}
  <text x="512" y="${HEIGHT - 34}" text-anchor="middle" class="small">LORD FARHAN • GRAPHIC DESIGN</text>
</svg>`;
}

async function gfxCommand(sock, chatId, message, rawText) {
    try {
        const input = getCommandText(message, rawText);
        if (!input) {
            await sock.sendMessage(chatId, {
                text: 'Send a name or short phrase. Example: .gfx Korrih Chizzy'
            }, { quoted: message });
            return;
        }

        if (graphemes(input).length > MAX_TEXT_GRAPHEMES) {
            await sock.sendMessage(chatId, {
                text: `Keep the GFX text to ${MAX_TEXT_GRAPHEMES} characters or fewer.`
            }, { quoted: message });
            return;
        }

        const lines = wrapText(input);
        const image = await sharp(Buffer.from(createGfxSvg(lines)))
            .png({ compressionLevel: 9 })
            .toBuffer();
        await sock.sendMessage(chatId, {
            image,
            mimetype: 'image/png',
            caption: `🎨 GFX created: ${input}`
        }, { quoted: message });
    } catch (error) {
        console.error('[GFX] Graphic render failed:', error?.stack || error);
        await sock.sendMessage(chatId, {
            text: `❌ Could not create the GFX image: ${String(error?.message || error).slice(0, 160)}`
        }, { quoted: message });
    }
}

module.exports = gfxCommand;
module.exports.createGfxSvg = createGfxSvg;
module.exports.escapeXml = escapeXml;
module.exports.wrapText = wrapText;
