'use strict';

const sports = require('../sports');

module.exports = {
    command: 'l1upcoming',
    async run(context) {
        return sports.run({ ...context, command: 'l1upcoming' });
    }
};
