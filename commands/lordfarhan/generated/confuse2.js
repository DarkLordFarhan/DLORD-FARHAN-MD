'use strict';

const fun = require('../fun');

module.exports = {
    command: 'confuse2',
    async run(context) {
        return fun.run({ ...context, command: 'confuse2' });
    }
};
