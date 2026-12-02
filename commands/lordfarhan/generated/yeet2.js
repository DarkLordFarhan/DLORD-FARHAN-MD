'use strict';

const fun = require('../fun');

module.exports = {
    command: 'yeet2',
    async run(context) {
        return fun.run({ ...context, command: 'yeet2' });
    }
};
