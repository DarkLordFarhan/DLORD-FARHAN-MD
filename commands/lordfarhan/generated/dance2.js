'use strict';

const fun = require('../fun');

module.exports = {
    command: 'dance2',
    async run(context) {
        return fun.run({ ...context, command: 'dance2' });
    }
};
