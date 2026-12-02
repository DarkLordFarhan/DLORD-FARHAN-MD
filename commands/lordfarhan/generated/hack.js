'use strict';

const fun = require('../fun');

module.exports = {
    command: 'hack',
    async run(context) {
        return fun.run({ ...context, command: 'hack' });
    }
};
