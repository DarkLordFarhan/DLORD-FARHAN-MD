'use strict';

const fun = require('../fun');

module.exports = {
    command: 'ebinary',
    async run(context) {
        return fun.run({ ...context, command: 'ebinary' });
    }
};
