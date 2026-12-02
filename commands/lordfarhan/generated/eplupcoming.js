'use strict';

const sports = require('../sports');

module.exports = {
    command: 'eplupcoming',
    async run(context) {
        return sports.run({ ...context, command: 'eplupcoming' });
    }
};
