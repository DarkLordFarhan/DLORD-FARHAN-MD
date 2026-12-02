'use strict';

const sports = require('../sports');

module.exports = {
    command: 'clupcoming',
    async run(context) {
        return sports.run({ ...context, command: 'clupcoming' });
    }
};
