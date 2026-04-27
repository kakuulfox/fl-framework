const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const exampleRel = "examples/godot/godot-start-template";
const exampleRoot = path.resolve(root, exampleRel);
const failures = [];

const frameworkArtifacts = [
    "fl-framework.mjs",
    "fl-framework.min.mjs",
    "fl-framework.d.ts",
    "package.json"
];

const requiredFiles = [
    "project.godot",
    "README.zh-CN.md",
    "STARTUP-FLOW.zh-CN.md",
    "package.json",
    "tsconfig.json",
    "tsconfig.godotjs.json",
    "scenes/main.tscn",
    "scripts/godot/main_scene.gd",
    "scripts/godotjs/godot-api-shim.d.ts",
    "scripts/godotjs/godot-runtime-bridge.ts",
    "scripts/godotjs/framework_entry_node.ts",
    "scripts/app/framework-entry.ts",
    "scripts/app/template-config.ts",
    "scripts/app/index.ts",
    "scripts/app/host/godot-template-host.ts",
    "scripts/app/services/template-launch-state.ts",
    "scripts/app/ui/godot-profiler-ui-controllers.ts",
    "scripts/app/ui/template-ui-controllers.ts",
    "scripts/app/procedure/godot-boot-procedure.ts",
    "scripts/app/procedure/godot-config-load-procedure.ts",
    "scripts/app/procedure/godot-preload-procedure.ts",
    "scripts/app/procedure/godot-home-procedure.ts",
    "ui/template-splash.tscn",
    "ui/template-home.tscn",
    "ui/template-profiler-hud.tscn",
    "ui/template-profiler-panel.tscn",
    "ui/template-guide-overlay.tscn",
    "ui/template-login.tscn",
    "ui/template-lobby.tscn",
    "entity/player/player-main.tscn",
    "entity/npc/npc-guide.tscn"
];

const requiredRootFiles = [
    "scripts/build-godot-start-template-js.cjs"
];

function fail(message) {
    failures.push(message);
}

function resolveExample(relPath) {
    return path.resolve(exampleRoot, relPath);
}

function resolveRoot(relPath) {
    return path.resolve(root, relPath);
}

function mustExist(relPath) {
    const absPath = resolveExample(relPath);
    if (!fs.existsSync(absPath)) {
        fail(`缺少文件或目录：${exampleRel}/${relPath}`);
        return false;
    }
    return true;
}

function mustExistRoot(relPath) {
    const absPath = resolveRoot(relPath);
    if (!fs.existsSync(absPath)) {
        fail(`缺少文件或目录：${relPath}`);
        return false;
    }
    return true;
}

function readText(relPath) {
    const absPath = resolveExample(relPath);
    try {
        return fs.readFileSync(absPath, "utf8").replace(/^\uFEFF/, "");
    } catch (error) {
        fail(`无法读取 ${exampleRel}/${relPath}: ${error.message}`);
        return "";
    }
}

function readRootText(relPath) {
    const absPath = resolveRoot(relPath);
    try {
        return fs.readFileSync(absPath, "utf8").replace(/^\uFEFF/, "");
    } catch (error) {
        fail(`无法读取 ${relPath}: ${error.message}`);
        return "";
    }
}

function readJson(relPath) {
    const text = readText(relPath);
    if (!text) {
        return null;
    }

    try {
        return JSON.parse(text);
    } catch (error) {
        fail(`JSON 解析失败 ${exampleRel}/${relPath}: ${error.message}`);
        return null;
    }
}

function assertIncludes(relPath, needles) {
    const text = readText(relPath);
    for (const needle of needles) {
        if (!text.includes(needle)) {
            fail(`${exampleRel}/${relPath} 缺少关键接入片段：${needle}`);
        }
    }
}

function assertRootIncludes(relPath, needles) {
    const text = readRootText(relPath);
    for (const needle of needles) {
        if (!text.includes(needle)) {
            fail(`${relPath} 缺少关键接入片段：${needle}`);
        }
    }
}

function checkDirectory() {
    if (!fs.existsSync(exampleRoot)) {
        fail(`缺少示例目录：${exampleRel}`);
        return;
    }

    if (fs.existsSync(path.join(exampleRoot, ".git"))) {
        fail(`${exampleRel} 内部不应包含 .git`);
    }
    if (fs.existsSync(path.join(exampleRoot, "scripts", "build-godotjs-bundle.cjs"))) {
        fail(`${exampleRel}/scripts 内不应放置 Node 构建脚本，避免 GodotJS 误加载 fs/path/rollup`);
    }

    const gitignore = readText(".gitignore");
    for (const pattern of [".godot/", "/android/", "gen/", "typings/", "node_modules/", "*.uid"]) {
        if (!gitignore.includes(pattern)) {
            fail(`${exampleRel}/.gitignore 缺少 ${pattern}`);
        }
    }

    for (const file of requiredFiles) {
        mustExist(file);
    }
    for (const file of requiredRootFiles) {
        mustExistRoot(file);
    }
}

function checkProjectSettings() {
    const project = readText("project.godot");
    for (const needle of [
        'config/name="godot-start-template"',
        'run/main_scene="res://scenes/main.tscn"',
        'window/size/viewport_width=1280',
        'window/size/viewport_height=720'
    ]) {
        if (!project.includes(needle)) {
            fail(`project.godot 缺少 ${needle}`);
        }
    }
}

function checkFrameworkArtifacts() {
    for (const artifact of frameworkArtifacts) {
        mustExist(`libs/fl-framework/${artifact}`);
    }

    const packageManifest = readJson("libs/fl-framework/package.json");
    if (packageManifest) {
        if (packageManifest.name !== "fl-framework") {
            fail("libs/fl-framework/package.json name 必须为 fl-framework");
        }
        if (packageManifest.type !== "module") {
            fail("libs/fl-framework/package.json type 必须为 module");
        }
        if (packageManifest.exports?.["."]?.import !== "./fl-framework.mjs") {
            fail("libs/fl-framework/package.json exports.import 必须指向 ./fl-framework.mjs");
        }
    }

    assertIncludes("libs/fl-framework/fl-framework.mjs", [
        "GodotFrameworkDriver",
        "bootstrapGodotFramework",
        "GodotUICtrlHelper",
        "GodotEntityHelper",
        "GodotNetworkChannelHelper",
        "RuntimeProfilerModule"
    ]);
    assertIncludes("libs/fl-framework/fl-framework.d.ts", [
        "GodotFrameworkBootstrapOptions",
        "pageRoot?: Object",
        "hudRoot?: Object",
        "overlayRoot?: Object",
        "toastRoot?: Object",
        "profilerModule"
    ]);
}

function checkScripts() {
    const packageManifest = readJson("package.json");
    if (packageManifest) {
        if (packageManifest.scripts?.["build:godotjs"] !== "tsc -p tsconfig.godotjs.json && node ../../../scripts/build-godot-start-template-js.cjs") {
            fail("package.json 缺少 build:godotjs 脚本");
        }
    }

    assertIncludes("tsconfig.godotjs.json", [
        "\"outDir\": \".godot/GodotJS\"",
        "\"rootDir\": \".\"",
        "\"noEmit\": false",
        "\"module\": \"ES2022\"",
        "\"removeComments\": true",
        "\"scripts/godotjs/**/*.ts\""
    ]);

    assertRootIncludes("scripts/build-godot-start-template-js.cjs", [
        "rollup",
        "nodeResolve",
        "GODOT_START_TEMPLATE_ROOT",
        "external: [\"godot\"]",
        "framework_entry_node.bundle.js",
        "fs.copyFileSync(bundlePath, entryPath)",
        "runtimeBanner",
        "TextEncoder",
        "patchOptionalNodeRequires",
        "pruneIntermediateScriptOutputs",
        "intermediate ES modules pruned"
    ]);

    assertIncludes("scenes/main.tscn", [
        "res://scripts/godot/main_scene.gd",
        "res://scripts/godotjs/framework_entry_node.ts",
        "FrameworkEntry"
    ]);

    assertIncludes("scripts/godot/main_scene.gd", [
        "GodotStartTemplateEntry.start",
        "_start_framework_flow",
        "_open_splash",
        "_open_home",
        "_open_profiler_hud",
        "_open_guide_overlay",
        "_make_root(\"PageRoot\", 0)",
        "_make_root(\"HUDRoot\", 100)",
        "_make_root(\"PopupRoot\", 200)",
        "_make_root(\"OverlayRoot\", 300)",
        "_make_root(\"ToastRoot\", 400)",
        "_make_root(\"EntityRoot\", -10)",
        "_move_framework_entry_to_front",
        "Engine.get_frames_per_second()"
    ]);

    assertIncludes("scripts/godotjs/godot-runtime-bridge.ts", [
        "export class GodotRuntimeNodeHandle",
        "export class GodotRuntimeAssetBridge implements GodotAssetBridge",
        "export function createGodotRuntimeRoots",
        "export function instantiateGodotRuntimeNode",
        "export function disposeGodotRuntimeHandles",
        "export class GodotRuntimeProfilerHostAdapter",
        "captureRenderStats",
        "captureMemoryStats",
        "captureEnvironmentInfo",
        "ResourceLoader",
        "Performance",
        "RenderingServer",
        "FrameworkRuntimeRoot",
        "PageRoot",
        "OverlayRoot"
    ]);

    assertIncludes("scripts/godotjs/framework_entry_node.ts", [
        "export default class FrameworkEntryNode extends Node",
        "createGodotStartTemplateEntry",
        "this._entry.start({",
        "createGodotRuntimeRoots",
        "GodotRuntimeAssetBridge",
        "GodotRuntimeProfilerHostAdapter",
        "instantiateGodotRuntimeNode",
        "profilerHostAdapter",
        "this._entry.update(delta)",
        "this._entry.shutdown()",
        "disposeGodotRuntimeHandles",
        "captureProfilerText",
        "dumpRuntimeTree"
    ]);

    assertIncludes("scripts/godotjs/godot-api-shim.d.ts", [
        "declare module \"godot\"",
        "set_process(enable: boolean): void"
    ]);

    assertIncludes("scripts/app/framework-entry.ts", [
        "new GodotFrameworkDriver()",
        "new GodotAssetHelper",
        "new GodotUICtrlHelper",
        "new GodotEntityHelper",
        "new GodotNetworkChannelHelper",
        "registerRuntimeProfilerDefaultDiagnosticBundleSinks",
        "from \"./template-config.js\"",
        "from \"./procedure/godot-boot-procedure.js\"",
        "from \"./host/godot-template-host.js\"",
        "pageRoot: roots.pageRoot",
        "hudRoot: roots.hudRoot",
        "popupRoot: roots.popupRoot",
        "overlayRoot: roots.overlayRoot",
        "toastRoot: roots.toastRoot",
        "new GodotBootProcedure()",
        "new GodotConfigLoadProcedure()",
        "new GodotPreloadProcedure()",
        "new GodotHomeProcedure()",
        "startProcedure(GodotBootProcedure)"
    ]);

    assertIncludes("scripts/app/template-config.ts", [
        "GODOT_SPLASH_UI_ID",
        "GODOT_HOME_UI_ID",
        "GODOT_PROFILER_UI_ID",
        "GODOT_PROFILER_PANEL_UI_ID",
        "GODOT_GUIDE_UI_ID",
        "GODOT_TEMPLATE_ENTITY_PREFABS"
    ]);

    assertIncludes("scripts/app/ui/template-ui-controllers.ts", [
        "createGodotTemplateUIConfigs",
        "GodotProfilerHudUICtrl",
        "GodotProfilerPanelUICtrl",
        "from \"../template-config.js\"",
        "uiKind: \"page\"",
        "uiKind: \"hud\"",
        "uiKind: \"overlay\"",
        "ctrlFactory"
    ]);

    assertIncludes("scripts/app/ui/godot-profiler-ui-controllers.ts", [
        "export class GodotProfilerHudUICtrl",
        "export class GodotProfilerPanelUICtrl",
        "RuntimeProfilerModule",
        "captureInspectorView",
        "executeInspectorAction",
        "DetailButton",
        "CopyBundleButton"
    ]);
}

function main() {
    checkDirectory();
    checkProjectSettings();
    checkFrameworkArtifacts();
    checkScripts();

    if (failures.length > 0) {
        console.error("[fl-framework] Godot start template integration check failed:");
        for (const failure of failures) {
            console.error(`- ${failure}`);
        }
        process.exitCode = 1;
        return;
    }

    console.log("[fl-framework] Godot start template integration check passed.");
}

main();

