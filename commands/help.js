const settings = require('../settings');

const MENU_SECTION_TITLES = new Set([
    '🌐 GENERAL', '👥 GROUP', '👑 OWNER', '🎨 IMAGE & STICKER', '✨ TEXT EFFECTS',
    '🖼️ PIES', '🧰 TOOLS', '🎮 GAMES', '🤖 AI', '🎯 FUN', '⚽ SPORTS', '📥 DOWNLOADS', '💻 GITHUB'
]);

function formatUptime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const parts = [];
    if (days) parts.push(`${days}d`);
    if (hours) parts.push(`${hours}h`);
    if (minutes || parts.length === 0) parts.push(`${minutes}m`);
    return parts.join(' ');
}

function createMenuText(commandSource, prefix = '.') {
    const sections = [];
    let currentSection = null;

    for (const line of commandSource.split(/\r?\n/)) {
        const heading = line.match(/^\*([^*]+)\*$/);
        if (heading && MENU_SECTION_TITLES.has(heading[1])) {
            currentSection = { title: heading[1], commands: [], notes: [] };
            sections.push(currentSection);
            continue;
        }
        if (!currentSection || !line.trim()) continue;

        const bullet = line.match(/^•\s+(.+)$/);
        const content = bullet ? bullet[1].trim() : line.trim();
        if (content.startsWith('.')) {
            for (const alias of content.split(/\s+\/\s+/)) {
                const command = alias.trim().match(/^\S+/)?.[0];
                if (command?.startsWith('.')) currentSection.commands.push(command);
            }
        } else if (currentSection.title === '🤖 AI' || currentSection.title === '🌐 GENERAL') {
            currentSection.notes.push(content);
        }
    }

    const commandCount = sections.reduce((total, section) => total + section.commands.length, 0);
    const nairobiTime = new Intl.DateTimeFormat('en-KE', {
        timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short'
    }).format(new Date());
    const intro = [
        `┏▣ ◈ *${settings.botName || 'LORD FARHAN BOT'}* ◈`,
        `│ 👑 Owner: *${settings.botOwner || 'Farhan II'}*`,
        `│ 🕐 Time: *${nairobiTime} EAT*`,
        `│ ⏱️ Uptime: *${formatUptime(process.uptime())}*`,
        `│ 🔣 Prefix: *${prefix}*`,
        '│ 📶 State: *🟢 ONLINE*',
        `│ 🔖 Version: *v${settings.version || '3.0.0'}*`,
        `│ 📚 Commands: *${commandCount}*`,
        '│ ☎️ Owner WhatsApp: *+254795463911*',
        '┗▣'
    ].join('\n');
    const categoryText = sections.map(section => [
        `┏▣ ◈ *${section.title}* ◈`,
        ...section.commands.map(command => `│ 🔹 *${command.replace(/^\./, prefix)}*`),
        ...section.notes.map(note => `│ ℹ️ ${note}`),
        '┗▣'
    ].join('\n')).join('\n\n');

    return `${intro}\n\n${categoryText}`;
}

async function helpCommand(sock, chatId, message, _channelLink, prefix = '.') {
    const nairobiTime = new Intl.DateTimeFormat('en-KE', {
        timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short'
    }).format(new Date());
    const helpMessage = `
*♛ LORD FARHAN BOT ♛*
Version: *${settings.version || '3.0.0'}*
Nairobi: *${nairobiTime} EAT*
Owner: *${settings.botOwner || 'Farhan II'}*
*POWERED BY FARHAN II*

*🌐 GENERAL*
• .help / .menu
• .ping
• .alive
• .tts <text>
• .owner
• .joke
• .quote
• .q / .quotedinfo (reply to a message)
• .fact
• .status / .uptime
• .weather <city>
• .news
• .define <word>
• .time [timezone]
• .qr <text or link>
• .wame <international phone number>
• .prefix <symbol> (your personal prefix; reset with your current prefix)
• .getpp (mention/reply)
• .attp <text>
• .lyrics <song_title>
• .8ball <question>
• .vv (reply to view-once photo/video/audio)
  Note: .vv is owner-only and handles only view-once media sent by the linked account
• .trt <text> <lang>
• .ss <link>
• .jid
• .url

*🧰 TOOLS*
• .anagram <word>
• .base64 encode/decode <text>
• .bmi <weight kg> <height cm>
• .calculate <expression>
• .color [#RRGGBB]
• .compiler <JavaScript syntax>
• .dns <public hostname>
• .geoip <public IP address>
• .fliptext <text>
• .htmltoimg <public HTTPS URL>
• .genpass [length]
• .genusername / .namegen
• .hash <text>
• .jsonformat <JSON>
• .recipe <dish name>
• .roman <1–3999>
• .soundsearch <song or artist>
• .unit <value> <from> <to>
• .translate2 <source>|<target> <text>
• .whoami

*👥 GROUP*
• .groupinfo
• .groupstats
• .myactivity
• .staff / .admins / .listadmin
• .members
• .rules [text / off]
• .grouplink
• .jid / .groupjid
• .ban @user
• .unban @user
• .promote @user
• .demote @user
• .mute <minutes>
• .unmute
• .delete / .del
• .kick @user
• .warnings @user
• .warn @user
• .resetwarn @user (admin)
• .add <phone number>
• .tag <message>
• .tagall
• .tagnotadmin
• .hidetag <message>
• .antilink
• .antibadword
• .antibot
• .antitag <on/off>
• .chatbot
• .resetlink
• .welcome <on/off>
• .goodbye <on/off>
• .setgdesc <description>
• .setgname <new name>
• .setgpp (reply to image)
• .clear
• .delete / .del

*👑 OWNER*
• .mode <public/private>
• .clearsession
• .antidelete
• .cleartmp
• .update
• .restart
• .settings
• .setpp (reply to image)
• .autoreact <on/off>
• .autostatus on/off
• .autostatus react on/off
• .autostatus emoji <emojis>
• .autotyping <on/off>
• .autorecording <on/off>
• .autoread <on/off>
• .anticall <on/off>
• .pmblocker <on/off/status>
• .setmention (reply to msg)
• .mention <on/off>

*🎨 IMAGE & STICKER*
• .blur <image>
• .simage <reply to sticker>
• .toimage <reply to sticker>
• .sticker <reply to image>
• .removebg
• .remini
• .crop <reply to image>
• .tgsticker <link>
• .meme
• .take
• .emojimix <emj1>+<emj2>
• .igs <instagram link>

*✨ TEXT EFFECTS*
• .font <name> [or .font <number> <name>]
• .metallic <text>
• .ice <text>
• .snow <text>
• .impressive <text>
• .matrix <text>
• .light <text>
• .neon <text>
• .devil <text>
• .purple <text>
• .thunder <text>
• .leaves <text>
• .1917 <text>
• .arena <text>
• .hacker <text>
• .sand <text>
• .blackpink <text>
• .glitch <text>
• .fire <text>

*🖼️ PIES*
• .pies <country>
• .china
• .indonesia
• .japan
• .korea
• .malaysia

*🎮 GAMES*
• .tictactoe @user
• .hangman
• .guess <letter>
• .trivia
• .answer <answer>
• .truth
• .dare
• .coin / .coinflip / .eflip
• .coinbattle
• .dice / .dice2 / .edice [1–6]
• .math (answer with .math <answer>)
• .rpsls <rock|paper|scissors|lizard|spock>
• .scramble (answer with .scramble <word>)

*🤖 AI*
• .gpt <question>
• .gemini <question>
• .analyze <question>
• .blackbox <question>
• .doppleai <character> | <message>
• .explaincode <code>
• .generate <request>
• .imagine <prompt>
• .dalle <prompt>
  OpenAI image alias
• .flux <prompt>
• .programming <question>
• .sora <prompt>
• .story <prompt>
• .summarize <text>
  Veo video; Gemini key required
• Missing text/image keys use AI Horde
• Prompts go to volunteer workers
• Anonymous images shared with LAION
• Avoid private/sensitive prompts

*🎯 FUN*
• .ad
• .angry2
• .avengers
• .bite2
• .bully
• .caution
• .cat
• .coffee
• .confuse2
• .compliment @user
• .cry2
• .dance2
• .dbinary <8-bit groups>
• .dog
• .ebinary <text>
• .emojiquiz [answer]
• .facepalm2
• .hack (fictional text only)
• .hug2
• .inspire
• .insult @user
• .jokes
• .moviequote
• .nokia
• .onepiece
• .panda
• .pat2
• .poke2
• .prog
• .progquote
• .respect
• .stupidcheck (for fun only)
• .tickle2
• .triviafact
• .warningsign
• .wave
• .wave2
• .yeet2
• .advice
• .dadjoke
• .funfact
• .gamefact
• .flirt
• .pickupline
• .quotes
• .rate [anything]
• .roast
• .sciencefact
• .shayari
• .goodnight
• .roseday
• .character @user
• .wasted @user
• .ship @user
• .paranoia
• .truthdetector (for fun only)
• .truthordare
• .valentine <name>
• .wyr / .wouldyourather
• .zodiac [birth date]
• .simp @user
• .stupid @user [text]
• .gif <search term>

*⚽ SPORTS*
• .blmatches / .blupcoming
• .clmatches / .clupcoming
• .eflmatches / .eflupcoming
• .elmatches / .elupcoming
• .eplmatches / .eplupcoming
• .l1matches / .l1upcoming
• .llmatches / .llupcoming
• .samatches / .saupcoming
• .wcmatches / .wcupcoming
• .matches / .upcoming (Premier League)

*📥 DOWNLOADS*
• .yts <search terms>
• .play <song_name>
• .song <song_name>
• .spotify <track link or song/artist>
• .instagram <link>
• .facebook <link>
• .tiktok <link>
• .video <song name>

*💻 GITHUB*
• .git
• .github

⚡ *LORD FARHAN BOT — POWERED BY FARHAN II* ⚡
`;
    const menuMessage = createMenuText(helpMessage, prefix);
    try {
        await sock.sendMessage(chatId, {
            text: menuMessage,
            contextInfo: {
                forwardingScore: 1,
                isForwarded: true
            }
        }, { quoted: message });
    } catch (error) {
        console.error('Error sending the menu with forwarding metadata; retrying as plain text:', error);
        await sock.sendMessage(chatId, { text: menuMessage }, { quoted: message });
    }
}

module.exports = helpCommand;
module.exports.createMenuText = createMenuText;
