'use strict';

const sports = require('../sports');

module.exports = {
    command: 'llmatches',
    async run(context) {
        return sports.run({ ...context, command: 'llmatches' });
    }
};
