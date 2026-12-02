'use strict';

const sports = require('../sports');

module.exports = {
    command: 'saupcoming',
    async run(context) {
        return sports.run({ ...context, command: 'saupcoming' });
    }
};
