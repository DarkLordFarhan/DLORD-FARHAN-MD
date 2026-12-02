'use strict';

const fun = require('../fun');

module.exports = {
    command: 'stupidcheck',
    async run(context) {
        return fun.run({ ...context, command: 'stupidcheck' });
    }
};
