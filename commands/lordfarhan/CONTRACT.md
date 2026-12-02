# LORD FARHAN BOT command-module contract

Each generated command is a separate file at `commands/lordfarhan/generated/<command>.js`. The filename is the command name, using only lowercase letters, digits, `_`, or `-`.

Export exactly this shape:

```js
module.exports = {
  command: 'command-name',
  async run(context) {
    // Return a string, { text: '...' }, or { payload: <Baileys sendMessage payload>, options?: {} }.
    // Return { handled: true } only if the handler already sent its response itself.
  }
};
```

The loader supplies `sock`, `chatId`, `message`, `senderId`, `command`, `args`, `rawText`, `userMessage`, `prefix`, `isGroup`, `isPublic`, `isOwner`, `isSenderAdmin`, `isBotAdmin`, and `getAdminStatus()` in `context`. Replies are quoted automatically unless the handler sets `quoted: false` in its result.

Use only Node.js built-ins and dependencies already present in `package.json`. Never edit `main.js`, `commands/help.js`, shared settings, package files, or another command module. Do not run installs, start the bot, commit, or push.

Commands that change group state must verify `context.isGroup`, call `await context.getAdminStatus()`, require `isSenderAdmin`, and also require `isBotAdmin` for Baileys actions that need bot-admin rights. Owner/account settings must require `context.isOwner`. Validate mentions and inputs, and bound bulk operations. Never expose owner secrets or collect private user data.

For network APIs, prefer a documented public HTTPS endpoint that works without a key. Set a short timeout, validate status/content type, bound response size, and handle errors. Do not hard-code credentials. If a key is required, use an environment variable and report that the command is unavailable until configured rather than claiming it works. Include a source/API URL in a concise comment when an API is used. Test with mocked responses; do not rely on a live third-party call for basic correctness.

Do not create a stub or return a fabricated success. Do not implement arbitrary code or shell execution, identity/credit-card fabrication, private-person IP tracking, view-once bypass, adult-content retrieval, mass kicks/deletes/invitations, or real-money transfers. For a duplicate, unsafe, or unavailable command, create no module and report its status accurately.
