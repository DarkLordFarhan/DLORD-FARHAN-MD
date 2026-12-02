'use strict';

const sports = require('../sports');

module.exports = {
    command: 'samatches',
    async run(context) {
        return sports.run({ ...context, command: 'samatches' });
    }
};
