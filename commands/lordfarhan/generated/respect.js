'use strict';

const fun = require('../fun');

module.exports = {
    command: 'respect',
    async run(context) {
        return fun.run({ ...context, command: 'respect' });
    }
};
