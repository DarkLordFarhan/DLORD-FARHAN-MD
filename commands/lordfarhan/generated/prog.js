'use strict';

const fun = require('../fun');

module.exports = {
    command: 'prog',
    async run(context) {
        return fun.run({ ...context, command: 'prog' });
    }
};
