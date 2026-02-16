// backend/functions/modules/beta/index.js
const { submitBetaApplication } = require("./submitApplication");
const { manageBetaApplication } = require("./manageApplication");

module.exports = {
    submitBetaApplication,
    manageBetaApplication
};
