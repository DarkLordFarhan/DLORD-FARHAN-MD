'use strict';

const sports = require('../sports');

module.exports = {
    command: 'eflupcoming',
    async run(context) {
        return sports.run({ ...context, command: 'eflupcoming' });
    }
};
