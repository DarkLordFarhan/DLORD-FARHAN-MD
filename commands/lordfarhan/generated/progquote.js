'use strict';

const fun = require('../fun');

module.exports = {
    command: 'progquote',
    async run(context) {
        return fun.run({ ...context, command: 'progquote' });
    }
};
