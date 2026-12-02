'use strict';

const vm = require('node:vm');

const MAX_SOURCE_LENGTH = 6000;
const MAX_DIAGNOSTIC_LENGTH = 240;

function safePrefix(value) {
    return typeof value === 'string' && value.length > 0 && value.length <= 8
        ? value
        : '.';
}

function conciseDiagnostic(error) {
    const message = typeof error?.message === 'string' ? error.message : 'Invalid JavaScript syntax.';
    return message.replace(/[\r\n\t]+/g, ' ').slice(0, MAX_DIAGNOSTIC_LENGTH);
}

module.exports = {
    // Must exactly match the generated filename for the LORD FARHAN BOT loader.
    command: 'compiler',

    async run(context) {
        const prefix = safePrefix(context?.prefix);
        const source = typeof context?.args === 'string' ? context.args.trim() : '';

        if (!source) {
            return `Usage: ${prefix}compiler <JavaScript source>\nExample: ${prefix}compiler const answer = 40 + 2;`;
        }
        if (source.length > MAX_SOURCE_LENGTH) {
            return `JavaScript source is too long (maximum ${MAX_SOURCE_LENGTH} characters).`;
        }

        try {
            // vm.Script compiles/parses a script but never evaluates or executes it.
            // This is a JavaScript syntax/compile check, not a multi-language runner.
            new vm.Script(source, { filename: 'submitted.js' });
            return '✅ JavaScript compiled successfully (syntax valid). The source was not executed.';
        } catch (error) {
            return `❌ JavaScript compile error: ${conciseDiagnostic(error)}\nThe source was not executed.`;
        }
    }
};
