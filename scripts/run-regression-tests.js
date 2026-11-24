process.env.TS_NODE_COMPILER_OPTIONS = JSON.stringify({
    module: "CommonJS",
    moduleResolution: "node",
    target: "ES2022"
});

const path = require("path");
const Module = require("module");
const ccShimPath = path.resolve(__dirname, "test-shims/cc.js");
const godotShimPath = path.resolve(__dirname, "test-shims/godot.js");
const originalResolveFilename = Module._resolveFilename;

Module._resolveFilename = function resolveWithEngineShims(request, parent, isMain, options) {
    if (request === "cc") {
        return ccShimPath;
    }

    if (request === "godot") {
        return godotShimPath;
    }

    return originalResolveFilename.call(this, request, parent, isMain, options);
};

require("ts-node/register/transpile-only");

let completedAll = false;
process.on("beforeExit", () => {
    if (!completedAll && !process.exitCode) {
        console.error("Regression tests terminated prematurely with an unresolved Promise!");
        process.exitCode = 1;
    }
});

(async function run() {
    const { runAllRegressionTests } = require("../tests/regression/index.ts");
    await runAllRegressionTests();
    completedAll = true;
    console.log("Regression tests passed.");
})().catch(error => {
    completedAll = true;
    console.error(error);
    process.exitCode = 1;
});
