"use strict";

/**
 * Pure no-op shim replacing `@protobufjs/codegen` and string-codegen modules in Rollup builds.
 * `Type.prototype.setup` is overridden by `installProtobufReflectionRuntime` with pure closures,
 * guaranteeing zero `Function()` or `eval()` in WeChat / Douyin mini-game and Steam builds.
 */
function codegenStub() {
    function chain() {
        return chain;
    }
    chain.str = function str() {
        return "";
    };
    chain.eof = function eof() {
        return function noopGenerated() {
            return null;
        };
    };
    return chain;
}

codegenStub.supported = false;
codegenStub.verbose = false;
codegenStub.fromObject = codegenStub;
codegenStub.toObject = codegenStub;

module.exports = codegenStub;
