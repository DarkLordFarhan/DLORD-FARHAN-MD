'use strict';

const fun = require('../fun');

module.exports = {
    command: 'wave2',
    async run(context) {
        return fun.run({ ...context, command: 'wave2' });
    }
};
