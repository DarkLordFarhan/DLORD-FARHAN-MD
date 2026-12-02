'use strict';

const fun = require('../fun');

module.exports = {
    command: 'cry2',
    async run(context) {
        return fun.run({ ...context, command: 'cry2' });
    }
};
