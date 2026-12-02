'use strict';

const fun = require('../fun');

module.exports = {
    command: 'inspire',
    async run(context) {
        return fun.run({ ...context, command: 'inspire' });
    }
};
