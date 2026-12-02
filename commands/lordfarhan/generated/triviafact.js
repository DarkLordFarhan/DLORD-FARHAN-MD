'use strict';

const fun = require('../fun');

module.exports = {
    command: 'triviafact',
    async run(context) {
        return fun.run({ ...context, command: 'triviafact' });
    }
};
