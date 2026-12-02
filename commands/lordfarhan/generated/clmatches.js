'use strict';

const sports = require('../sports');

module.exports = {
    command: 'clmatches',
    async run(context) {
        return sports.run({ ...context, command: 'clmatches' });
    }
};
