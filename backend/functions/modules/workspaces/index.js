// backend/functions/modules/workspaces/index.js
// Workspaces module - exports all workspace functions

const ensure = require("./ensure");
const manage = require("./manage");
const integrations = require("./integrations");

module.exports = {
    // Ensure functions
    ensureWorkspace: ensure.ensureWorkspace,
    ensureWorkspaceHttp: ensure.ensureWorkspaceHttp,

    // Management functions
    createWorkspace: manage.createWorkspace,
    switchActiveWorkspace: manage.switchActiveWorkspace,

    // Integration functions
    disconnectPlatform: integrations.disconnectPlatform
};
