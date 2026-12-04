const sharp = require('sharp');

const WIDTH = 1024;
const HEIGHT = 512;
const MAX_TEXT_GRAPHEMES = 72;
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

const GFX_STYLES = [
    {
        name: 'royal', label: 'Royal Gold',
        background: ['#080b18', '#18244d', '#32154f'],
        title: ['#fff3b0', '#ffd15c', '#ff7b46'], accent: '#ffd15c', secondary: '#c9c5ff',
        motif: `<ellipse cx="185" cy="115" rx="350" ry="250" fill="url(#glow)"/><ellipse cx="900" cy="430" rx="330" ry="240" fill="url(#glow)"/><path d="M0 392 L260 512 H0 Z M1024 0 H835 L1024 128 Z" fill="#d74fff" opacity=".11"/><path d="M62 68 H962 V444 H62 Z" fill="none" stroke="#c9c5ff" stroke-opacity=".68" stroke-width="2"/><path d="M78 84 H946 V428 H78 Z" fill="none" stroke="#ffd15c" stroke-opacity=".34"/><path d="M62 112 H150 M874 400 H962" stroke="#ffd15c" stroke-width="5" stroke-linecap="round"/><circle cx="512" cy="124" r="5" fill="#fff2b2"/><circle cx="512" cy="388" r="5" fill="#fff2b2"/>`
    },
    {
        name: 'neon', label: 'Neon Glow',
        background: ['#050816', '#10183d', '#220a31'],
        title: ['#7df9ff', '#38bdf8', '#f0abfc'], accent: '#21f6ff', secondary: '#ff4fd8',
        motif: `<circle cx="125" cy="100" r="120" fill="url(#glow)"/><circle cx="910" cy="430" r="180" fill="url(#glow)"/><rect x="42" y="42" width="940" height="428" rx="30" fill="none" stroke="#21f6ff" stroke-width="3" opacity=".8"/><rect x="57" y="57" width="910" height="398" rx="24" fill="none" stroke="#ff4fd8" stroke-width="1.5" opacity=".8"/><path d="M70 128 H180 M844 384 H954" stroke="#21f6ff" stroke-width="5"/><circle cx="145" cy="385" r="7" fill="#ff4fd8"/><circle cx="884" cy="128" r="7" fill="#21f6ff"/>`
    },
    {
        name: 'fire', label: 'Fire',
        background: ['#130807', '#46120b', '#170912'],
        title: ['#fff3a1', '#ff9b32', '#ff3b24'], accent: '#ff7138', secondary: '#ffcf70',
        motif: `<path d="M0 430 Q80 365 128 440 Q185 315 250 440 Q325 350 380 445 L380 512 H0 Z" fill="#f04a24" opacity=".24"/><path d="M644 445 Q720 350 775 440 Q850 315 900 438 Q965 365 1024 430 V512 H644 Z" fill="#f04a24" opacity=".24"/><path d="M45 70 H979 V442 H45 Z" fill="none" stroke="#ff7138" stroke-opacity=".72" stroke-width="3"/><path d="M68 90 H956 V422 H68 Z" fill="none" stroke="#ffcf70" stroke-opacity=".3"/><path d="M0 0 L155 0 0 155 M1024 512 H869 L1024 357" fill="#ff7138" opacity=".12"/>`
    },
    {
        name: 'ocean', label: 'Ocean Blue',
        background: ['#041b35', '#075985', '#062f46'],
        title: ['#e0fbff', '#67e8f9', '#38bdf8'], accent: '#67e8f9', secondary: '#b5f5ff',
        motif: `<circle cx="140" cy="135" r="95" fill="url(#glow)"/><path d="M0 390 Q150 330 300 390 T600 390 T900 390 T1200 390 V512 H0 Z" fill="#22d3ee" opacity=".16"/><path d="M0 425 Q160 365 320 425 T640 425 T960 425 T1280 425" fill="none" stroke="#67e8f9" stroke-opacity=".48" stroke-width="4"/><path d="M52 62 H972 V448 H52 Z" fill="none" stroke="#b5f5ff" stroke-opacity=".62" stroke-width="2"/><circle cx="154" cy="320" r="9" fill="none" stroke="#b5f5ff" opacity=".7"/><circle cx="866" cy="180" r="13" fill="none" stroke="#b5f5ff" opacity=".6"/><circle cx="906" cy="338" r="5" fill="#67e8f9"/>`
    },
    {
        name: 'emerald', label: 'Emerald Luxe',
        background: ['#04150f', '#0a3927', '#071a20'],
        title: ['#f4ffe0', '#a3e635', '#34d399'], accent: '#a3e635', secondary: '#f4ffe0',
        motif: `<circle cx="512" cy="256" r="230" fill="none" stroke="#34d399" stroke-opacity=".16" stroke-width="2"/><circle cx="512" cy="256" r="205" fill="none" stroke="#a3e635" stroke-opacity=".2"/><path d="M512 44 L944 256 512 468 80 256 Z" fill="none" stroke="#a3e635" stroke-opacity=".44" stroke-width="2"/><path d="M78 82 H195 M829 430 H946" stroke="#f4ffe0" stroke-width="3"/><path d="M142 145 l8 15 17 2-12 12 3 17-16-8-15 8 3-17-13-12 18-2z M866 300 l6 12 13 2-9 9 2 13-12-6-11 6 2-13-9-9 13-2z" fill="#d9f99d" opacity=".8"/>`
    },
    {
        name: 'ice', label: 'Ice Crystal',
        background: ['#07162c', '#163c65', '#0c2142'],
        title: ['#ffffff', '#b9f3ff', '#79cfff'], accent: '#a5f3fc', secondary: '#e0f7ff',
        motif: `<path d="M45 256 L170 125 295 256 170 387 Z M729 256 L854 125 979 256 854 387 Z" fill="none" stroke="#a5f3fc" stroke-opacity=".48" stroke-width="2"/><path d="M170 147 V365 M62 256 H278 M98 184 L242 328 M242 184 L98 328 M854 147 V365 M746 256 H962 M782 184 L926 328 M926 184 L782 328" stroke="#e0f7ff" stroke-opacity=".35" stroke-width="2"/><path d="M512 45 V104 M482 74 H542 M493 55 L531 93 M531 55 L493 93 M512 408 V467 M482 437 H542 M493 418 L531 456 M531 418 L493 456" stroke="#a5f3fc" stroke-width="3"/>`
    },
    {
        name: 'sunset', label: 'Sunset',
        background: ['#261047', '#9d285f', '#f07842'],
        title: ['#fff4d6', '#ffd166', '#ff8a5b'], accent: '#ffd166', secondary: '#ffe3c0',
        motif: `<circle cx="512" cy="260" r="150" fill="#ffb45b" opacity=".2"/><circle cx="512" cy="260" r="118" fill="none" stroke="#ffe3a3" stroke-opacity=".55" stroke-width="3"/><path d="M0 370 Q200 300 400 370 T800 370 T1200 370 V512 H0 Z" fill="#1c153f" opacity=".42"/><path d="M0 418 Q180 360 360 418 T720 418 T1080 418" fill="none" stroke="#ffd166" stroke-opacity=".6" stroke-width="3"/><path d="M70 75 H954 V437 H70 Z" fill="none" stroke="#ffe3c0" stroke-opacity=".52" stroke-width="2"/>`
    },
    {
        name: 'retro', label: 'Retro Pop',
        background: ['#31102d', '#822b42', '#e16b38'],
        title: ['#fff3cf', '#ffe66d', '#ff9f43'], accent: '#ffe66d', secondary: '#fff3cf',
        motif: `<path d="M512 256 L0 42 V106 L512 256 1024 106 V42 Z M512 256 L0 466 V410 L512 256 1024 410 V466 Z" fill="#ffe66d" opacity=".12"/><path d="M53 60 H971 V452 H53 Z" fill="none" stroke="#fff3cf" stroke-width="7"/><path d="M68 75 H956 V437 H68 Z" fill="none" stroke="#ffe66d" stroke-width="2"/><circle cx="120" cy="128" r="9" fill="#ff9f43"/><circle cx="904" cy="384" r="9" fill="#ff9f43"/><path d="M82 405 H180 M844 107 H942" stroke="#fff3cf" stroke-width="5"/>`
    },
    {
        name: 'minimal', label: 'Minimal Clean',
        background: ['#f8fafc', '#e2e8f0', '#cbd5e1'],
        title: ['#0f172a', '#334155', '#0f766e'], accent: '#0f766e', secondary: '#0f172a',
        motif: `<rect x="0" y="0" width="28" height="512" fill="#0f766e"/><rect x="76" y="72" width="110" height="5" rx="2" fill="#0f766e"/><rect x="838" y="435" width="110" height="5" rx="2" fill="#0f766e"/><circle cx="902" cy="112" r="33" fill="#0f766e" opacity=".12"/><circle cx="902" cy="112" r="7" fill="#0f766e"/><path d="M76 98 H948 M76 414 H948" stroke="#334155" stroke-opacity=".22" stroke-width="2"/>`
    },
    {
        name: 'galaxy', label: 'Galaxy Dream',
        background: ['#08051e', '#25105a', '#11134a'],
        title: ['#ffe4ff', '#c4b5fd', '#67e8f9'], accent: '#c4b5fd', secondary: '#67e8f9',
        motif: `<ellipse cx="512" cy="256" rx="440" ry="145" transform="rotate(-18 512 256)" fill="none" stroke="#c4b5fd" stroke-opacity=".4" stroke-width="2"/><ellipse cx="512" cy="256" rx="390" ry="108" transform="rotate(20 512 256)" fill="none" stroke="#67e8f9" stroke-opacity=".26" stroke-width="2"/><circle cx="512" cy="256" r="175" fill="url(#glow)"/><path d="M130 110 l5 12 13 2-10 8 3 13-11-7-11 7 3-13-10-8 13-2z M846 146 l4 10 11 2-8 7 2 11-9-6-9 6 2-11-8-7 11-2z M188 365 l4 10 11 2-8 7 2 11-9-6-9 6 2-11-8-7 11-2z M862 355 l4 10 11 2-8 7 2 11-9-6-9 6 2-11-8-7 11-2z" fill="#f0abfc"/><circle cx="760" cy="110" r="4" fill="#fff"/><circle cx="271" cy="138" r="3" fill="#fff"/><circle cx="722" cy="390" r="3" fill="#fff"/>`
    }
];

const STYLE_LOOKUP = new Map();
for (const [index, style] of GFX_STYLES.entries()) {
    STYLE_LOOKUP.set(style.name, { style, index });
    STYLE_LOOKUP.set(String(index + 1), { style, index });
}
STYLE_LOOKUP.set('gold', STYLE_LOOKUP.get('royal'));
STYLE_LOOKUP.set('classic', STYLE_LOOKUP.get('royal'));
STYLE_LOOKUP.set('clean', STYLE_LOOKUP.get('minimal'));
STYLE_LOOKUP.set('neon-glow', STYLE_LOOKUP.get('neon'));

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

function parseGfxRequest(input) {
    const trimmed = String(input || '').trim();
    if (/^(styles|list|help)$/iu.test(trimmed)) return { showStyles: true };
    const firstSpace = trimmed.search(/\s/u);
    const firstWord = firstSpace < 0 ? trimmed : trimmed.slice(0, firstSpace);
    const selection = STYLE_LOOKUP.get(firstWord.toLowerCase());
    if (selection) {
        return { style: selection.style, text: firstSpace < 0 ? '' : trimmed.slice(firstSpace).trim() };
    }
    return { style: GFX_STYLES[0], text: trimmed };
}

function createGfxSvg(lines, styleName = 'royal') {
    const selection = STYLE_LOOKUP.get(String(styleName).toLowerCase()) || STYLE_LOOKUP.get('royal');
    const style = selection.style;
    const fontSize = lines.length === 1 ? 92 : lines.length === 2 ? 76 : 60;
    const lineGap = Math.round(fontSize * 1.12);
    const firstY = Math.round(HEIGHT / 2 - ((lines.length - 1) * lineGap) / 2 + fontSize * 0.34);
    const text = lines.map((line, index) =>
        `<text x="512" y="${firstY + index * lineGap}" text-anchor="middle" class="title">${escapeXml(line)}</text>`
    ).join('\n');
    const titleFill = style.name === 'minimal' ? 'url(#title)' : 'url(#title)';
    const footerFill = style.name === 'minimal' ? '#334155' : '#e5e9ff';
    const shadow = style.name === 'minimal' ? '' : 'filter: url(#shadow);';
    const titleStroke = style.name === 'minimal' ? '#ffffff' : '#ffffff';
    const titleStrokeOpacity = style.name === 'minimal' ? '.72' : '.55';

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${style.background[0]}"/>
      <stop offset="0.52" stop-color="${style.background[1]}"/>
      <stop offset="1" stop-color="${style.background[2]}"/>
    </linearGradient>
    <linearGradient id="title" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${style.title[0]}"/>
      <stop offset="0.5" stop-color="${style.title[1]}"/>
      <stop offset="1" stop-color="${style.title[2]}"/>
    </linearGradient>
    <radialGradient id="glow">
      <stop offset="0" stop-color="${style.accent}" stop-opacity="0.48"/>
      <stop offset="1" stop-color="${style.accent}" stop-opacity="0"/>
    </radialGradient>
    <filter id="shadow" x="-30%" y="-50%" width="160%" height="200%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="blur"/>
      <feOffset dy="5" result="offset"/>
      <feComponentTransfer in="offset"><feFuncA type="linear" slope="0.8"/></feComponentTransfer>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <style>
      .title { font-family: DejaVu Sans, Arial, sans-serif; font-weight: 900; font-size: ${fontSize}px; fill: ${titleFill}; stroke: ${titleStroke}; stroke-opacity: ${titleStrokeOpacity}; stroke-width: 1.5px; paint-order: stroke fill; ${shadow} }
      .small { font-family: DejaVu Sans, Arial, sans-serif; font-size: 19px; font-weight: 700; letter-spacing: 5px; fill: ${footerFill}; }
    </style>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" rx="32" fill="url(#bg)"/>
  ${style.motif}
  ${text}
  <text x="512" y="${HEIGHT - 34}" text-anchor="middle" class="small">LORD FARHAN • ${escapeXml(style.label.toUpperCase())} DESIGN</text>
</svg>`;
}

function formatStylesMessage() {
    return [
        '*Choose a GFX design style:*',
        ...GFX_STYLES.map((style, index) => `${index + 1}. ${style.label} — \.gfx ${style.name} <text>`),
        '',
        'Example: .gfx neon Korrih Chizzy',
        'Use `.gfx <text>` for the original Royal Gold look.'
    ].join('\n');
}

async function gfxCommand(sock, chatId, message, rawText) {
    try {
        const request = parseGfxRequest(getCommandText(message, rawText));
        if (request.showStyles) {
            await sock.sendMessage(chatId, { text: formatStylesMessage() }, { quoted: message });
            return;
        }
        if (!request.text) {
            await sock.sendMessage(chatId, {
                text: 'Send text for your graphic. Example: .gfx Korrih Chizzy\nChoose from ten designs with `.gfx styles`, or use `.gfx <style> <text>`.'
            }, { quoted: message });
            return;
        }

        if (graphemes(request.text).length > MAX_TEXT_GRAPHEMES) {
            await sock.sendMessage(chatId, {
                text: `Keep the GFX text to ${MAX_TEXT_GRAPHEMES} characters or fewer.`
            }, { quoted: message });
            return;
        }

        const lines = wrapText(request.text);
        const image = await sharp(Buffer.from(createGfxSvg(lines, request.style.name)))
            .png({ compressionLevel: 9 })
            .toBuffer();
        await sock.sendMessage(chatId, {
            image,
            mimetype: 'image/png',
            caption: `🎨 GFX created in ${request.style.label} style: ${request.text}`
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
module.exports.GFX_STYLES = GFX_STYLES.map(({ name, label }) => ({ name, label }));
module.exports.parseGfxRequest = parseGfxRequest;
