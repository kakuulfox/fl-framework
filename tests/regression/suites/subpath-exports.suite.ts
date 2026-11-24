import * as assert from "node:assert/strict";

import * as coreExports from "../../../src/entries/fl-framework.core";
import * as cocosExports from "../../../src/entries/fl-framework.cocos";
import * as godotExports from "../../../src/entries/fl-framework.godot";
import * as unityExports from "../../../src/entries/fl-framework.unity";
import * as mvvmSubpathExports from "../../../src/entries/subpaths/fl-framework.mvvm";
import * as protobufSubpathExports from "../../../src/entries/subpaths/fl-framework.protobuf";
import * as profilerSubpathExports from "../../../src/entries/subpaths/fl-framework.profiler";
import * as coreHotUpdateSubpathExports from "../../../src/entries/subpaths/fl-framework.hot-update.core";
import * as cocosHotUpdateSubpathExports from "../../../src/entries/subpaths/fl-framework.hot-update.cocos";
import { FLFrameworkLaunch } from "../../../src/base/fl-framework-launch";
import { GodotAssetHelper } from "../../../adapter/godot/asset/godot-asset-helper";
import { bootstrapGodotFramework } from "../../../adapter/godot/bootstrap/godot-framework-bootstrap";
import { GodotEntityHelper } from "../../../adapter/godot/entity/godot-entity-helper";
import { GodotUICtrlHelper } from "../../../adapter/godot/ui/godot-ui-ctrl-helper";
import { RegressionTestCase } from "./types";

async function testLeanEntriesExcludeHeavySubpathsAndSubpathsExposeFullApis(): Promise<void> {
    for (const [label, entry] of [
        ["core", coreExports],
        ["cocos", cocosExports],
        ["godot", godotExports],
        ["unity", unityExports]
    ] as const) {
        const record = entry as Record<string, unknown>;
        assert.equal("mvvm" in record, false, `${label} lean entry must not bundle mvvm`);
        assert.equal("RuntimeProfilerModule" in record, false, `${label} lean entry must not bundle RuntimeProfilerModule`);
        assert.equal("hotUpdate" in record, false, `${label} lean entry must not bundle hotUpdate`);
        assert.equal("FLHotUpdateService" in record, false, `${label} lean entry must not bundle FLHotUpdateService`);
        const netNs = record.net as Record<string, unknown>;
        assert.equal("protobuf" in netNs, false, `${label} lean net namespace must not bundle protobufjs`);
        assert.equal(typeof record.encodeUtf8, "function", `${label} lean entry must expose encodeUtf8`);
        assert.equal(typeof netNs.StreamNetChannel, "function", `${label} lean net must expose StreamNetChannel`);
    }

    // Verify subpath exports
    assert.equal(typeof mvvmSubpathExports.MVVM, "function");
    assert.equal(typeof mvvmSubpathExports.MVVMDataBase, "function");
    assert.equal("testData" in (mvvmSubpathExports as Record<string, unknown>), false);

    assert.equal(typeof protobufSubpathExports.ProtobufNetworkChannelHelper, "function");
    assert.equal(typeof profilerSubpathExports.RuntimeProfilerModule, "function");
    assert.equal(typeof profilerSubpathExports.installRuntimeProfiler, "function");
    assert.equal(typeof profilerSubpathExports.createRuntimeProfilerInspectorView, "function");
    assert.equal(typeof profilerSubpathExports.registerRuntimeProfilerDefaultDiagnosticBundleSinks, "function");

    assert.equal(typeof coreHotUpdateSubpathExports.FLHotUpdateService, "function");
    assert.equal(typeof coreHotUpdateSubpathExports.hotUpdate.FLHotUpdateService, "function");
    assert.equal("createCocosNativeHotUpdateService" in (coreHotUpdateSubpathExports as Record<string, unknown>), false);
    assert.equal(typeof cocosHotUpdateSubpathExports.FLHotUpdateService, "function");
    assert.equal(typeof cocosHotUpdateSubpathExports.createCocosJsHotUpdateService, "function");
    assert.equal(typeof cocosHotUpdateSubpathExports.createCocosNativeHotUpdateService, "function");
    assert.equal(typeof cocosHotUpdateSubpathExports.applyCocosHotUpdateSearchPaths, "function");

    // Verify opt-in profiler installation during bootstrap
    FLFrameworkLaunch.shutdown();
    profilerSubpathExports.enableRuntimeProfilerBootstrap(false);
    try {
        const context = bootstrapGodotFramework({
            assetHelper: new GodotAssetHelper({ bridge: {} }),
            uiCtrlHelper: new GodotUICtrlHelper({}, () => ({}) as any),
            entityHelper: new GodotEntityHelper({}, () => ({}) as any),
            profilerModule: profilerSubpathExports.installRuntimeProfiler
        });
        assert.equal(context.profilerModule instanceof profilerSubpathExports.RuntimeProfilerModule, true);
    } finally {
        profilerSubpathExports.enableRuntimeProfilerBootstrap(false);
        FLFrameworkLaunch.shutdown();
    }
}

export function createSubpathExportsRegressionCases(): RegressionTestCase[] {
    return [
        { name: "lean entries exclude heavy extensions while subpaths expose mvvm protobuf and profiler", run: testLeanEntriesExcludeHeavySubpathsAndSubpathsExposeFullApis }
    ];
}
