'use strict';

const fun = require('../fun');

module.exports = {
    command: 'tickle2',
    async run(context) {
        return fun.run({ ...context, command: 'tickle2' });
    }
};
