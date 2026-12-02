'use strict';

const fun = require('../fun');

module.exports = {
    command: 'warningsign',
    async run(context) {
        return fun.run({ ...context, command: 'warningsign' });
    }
};
