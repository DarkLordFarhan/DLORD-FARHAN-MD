'use strict';

const fun = require('../fun');

module.exports = {
    command: 'panda',
    async run(context) {
        return fun.run({ ...context, command: 'panda' });
    }
};
