'use strict';

const fun = require('../fun');

module.exports = {
    command: 'jokes',
    async run(context) {
        return fun.run({ ...context, command: 'jokes' });
    }
};
