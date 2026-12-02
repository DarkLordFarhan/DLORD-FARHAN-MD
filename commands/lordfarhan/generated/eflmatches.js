'use strict';

const sports = require('../sports');

module.exports = {
    command: 'eflmatches',
    async run(context) {
        return sports.run({ ...context, command: 'eflmatches' });
    }
};
