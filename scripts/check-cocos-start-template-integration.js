const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const exampleRel = "examples/cocos/cocos-start-template";
const exampleRoot = path.resolve(root, exampleRel);
const failures = [];

const BUNDLE_BASE_NAMES = ["fl-framework", "mvvm", "protobuf", "profiler", "hot-update", "minigame", "datatable", "full"];
const frameworkArtifacts = [
    ...BUNDLE_BASE_NAMES.flatMap((name) => [
        `${name}.mjs`,
        `${name}.min.mjs`,
        `${name}.d.ts`
    ]),
    "fl-framework.internal.d.ts"
];

const expectedUiPrefabs = [
    "template-splash",
    "template-home",
    "template-profiler",
    "template-login",
    "template-lobby",
    "template-popup",
    "template-overlay",
    "template-guide",
    "template-guide-item",
    "template-debug",
    "template-toast"
];

const expectedUiControllers = [
    "template-splash-ui-ctrl",
    "template-home-ui-ctrl",
    "template-profiler-ui-ctrl",
    "template-login-ui-ctrl",
    "template-lobby-ui-ctrl",
    "template-popup-ui-ctrl",
    "template-overlay-ui-ctrl",
    "template-guide-ui-ctrl",
    "template-debug-ui-ctrl",
    "template-toast-ui-ctrl"
];

const requiredFrameworkEntryNeedles = [
    'from "fl-framework"',
    "installTemplateProjectRuntime()",
    "applyConfiguredTemplateRuntimeServices()",
    "this.bootstrap({",
    "uiRoot: roots.pageRoot",
    "pageRoot: roots.pageRoot",
    "hudRoot: roots.hudRoot",
    "popupRoot: roots.popupRoot",
    "uiFreezeRoot: roots.freezeRoot",
    "overlayRoot: roots.overlayRoot",
    "toastRoot: roots.toastRoot",
    "entityRoot: roots.entityRoot",
    "uiConfigs: TEMPLATE_UI_CONFIGS",
    "entityPrefabs: TEMPLATE_ENTITY_PREFABS",
    "displayFactory: createTemplateUIFreezeDisplay",
    "networkChannelId: TEMPLATE_NETWORK_CHANNEL_ID",
    "networkRpcTimeout: TEMPLATE_NETWORK_RPC_TIMEOUT",
    "new TemplateBootProcedure()",
    "new TemplateConfigLoadProcedure()",
    "new TemplateHotUpdateProcedure()",
    "new TemplateNetworkPrepareProcedure()",
    "new TemplatePreloadProcedure()",
    "new TemplateHomeProcedure()",
    "new TemplateLoginProcedure()",
    "new TemplateLobbyProcedure()",
    "startProcedure(TemplateBootProcedure)",
    "./ui/register-template-ui-controllers"
];

const expectedTemplateConfigNeedles = [
    "TEMPLATE_SPLASH_UI_ID",
    "TEMPLATE_HOME_UI_ID",
    "TEMPLATE_PROFILER_UI_ID",
    "TEMPLATE_LOGIN_UI_ID",
    "TEMPLATE_LOBBY_UI_ID",
    "TEMPLATE_POPUP_UI_ID",
    "TEMPLATE_OVERLAY_UI_ID",
    "TEMPLATE_GUIDE_UI_ID",
    "TEMPLATE_DEBUG_UI_ID",
    "TEMPLATE_TOAST_UI_ID",
    'prefabPath: "ui/template-splash"',
    'prefabPath: "ui/template-home"',
    'prefabPath: "ui/template-profiler"',
    'prefabPath: "ui/template-login"',
    'prefabPath: "ui/template-lobby"',
    'prefabPath: "ui/template-popup"',
    'prefabPath: "ui/template-overlay"',
    'prefabPath: "ui/template-guide"',
    'prefabPath: "ui/template-debug"',
    'prefabPath: "ui/template-toast"',
    'component: "TemplateSplashUICtrl"',
    'component: "TemplateHomeUICtrl"',
    'component: "TemplateProfilerUICtrl"',
    'component: "TemplateLoginUICtrl"',
    'component: "TemplateLobbyUICtrl"',
    'component: "TemplatePopupUICtrl"',
    'component: "TemplateOverlayUICtrl"',
    'component: "TemplateGuideUICtrl"',
    'component: "TemplateDebugUICtrl"',
    'component: "TemplateToastUICtrl"',
    'TEMPLATE_ENTITY_PREFABS'
];

function fail(message) {
    failures.push(message);
}

function toRel(absPath) {
    return path.relative(root, absPath).replace(/\\/g, "/");
}

function resolveRoot(relPath) {
    return path.resolve(root, relPath);
}

function mustExist(relPath) {
    const absPath = resolveRoot(relPath);
    if (!fs.existsSync(absPath)) {
        fail(`缺少文件或目录：${relPath}`);
        return false;
    }
    return true;
}

function readText(relPath) {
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
        fail(`JSON 解析失败 ${relPath}: ${error.message}`);
        return null;
    }
}

function hashFile(absPath) {
    const content = fs.readFileSync(absPath);
    return crypto.createHash("sha256").update(content).digest("hex");
}

function assertIncludes(relPath, needles) {
    const text = readText(relPath);
    for (const needle of needles) {
        if (!text.includes(needle)) {
            fail(`${relPath} 缺少关键接入片段：${needle}`);
        }
    }
}

function runGit(args) {
    try {
        return execFileSync("git", args, {
            cwd: root,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"]
        });
    } catch (error) {
        fail(`git ${args.join(" ")} 执行失败：${error.stderr || error.message}`);
        return "";
    }
}

function checkExampleDirectory() {
    if (!mustExist(exampleRel)) {
        return;
    }

    const internalGit = path.join(exampleRoot, ".git");
    if (fs.existsSync(internalGit)) {
        fail(`${exampleRel} 内部仍存在 .git，示例工程应作为根仓库普通目录纳入版本管理`);
    }

    const indexLines = runGit(["ls-files", "-s", exampleRel])
        .split(/\r?\n/)
        .filter(Boolean);
    const gitlink = indexLines.find((line) => line.startsWith("160000 "));
    if (gitlink) {
        fail(`${exampleRel} 仍以 gitlink/submodule 形式被跟踪：${gitlink}`);
    }

    const trackedGenerated = runGit(["ls-files", exampleRel])
        .split(/\r?\n/)
        .filter(Boolean)
        .map((item) => item.replace(/\\/g, "/"))
        .filter((item) => /^examples\/cocos\/cocos-start-template\/(library|temp|node_modules)\//.test(item));
    if (trackedGenerated.length > 0) {
        fail(`生成目录被纳入根仓库索引：${trackedGenerated.slice(0, 5).join(", ")}`);
    }

    const gitignore = readText(`${exampleRel}/.gitignore`);
    for (const pattern of ["node_modules/", "library/", "temp/"]) {
        if (!gitignore.includes(pattern)) {
            fail(`${exampleRel}/.gitignore 缺少 ${pattern}`);
        }
    }
}

function checkImportMapMode() {
    const importMap = readJson(`${exampleRel}/import-map.json`);
    if (importMap?.imports?.["fl-framework"] !== "./libs/fl-framework/fl-framework.mjs") {
        fail("import-map.json 必须把 fl-framework 映射到 ./libs/fl-framework/fl-framework.mjs");
    }
    for (const subpath of ["mvvm", "protobuf", "profiler", "hot-update", "minigame", "datatable", "full"]) {
        if (importMap?.imports?.[`fl-framework/${subpath}`] !== `./libs/fl-framework/${subpath}.mjs`) {
            fail(`import-map.json 必须把 fl-framework/${subpath} 映射到 ./libs/fl-framework/${subpath}.mjs`);
        }
    }

    const projectSettings = readJson(`${exampleRel}/settings/v2/packages/project.json`);
    if (projectSettings?.script?.importMap !== "project://import-map.json") {
        fail("settings/v2/packages/project.json 必须启用 project://import-map.json");
    }

    const examplePackage = readJson(`${exampleRel}/package.json`);
    if (examplePackage?.dependencies?.["fl-framework"] || examplePackage?.devDependencies?.["fl-framework"]) {
        fail("示例工程 package.json 不应直接声明 fl-framework 依赖，应通过 libs + import-map 桥接");
    }
}

function checkFrameworkArtifacts() {
    const packageManifest = readJson(`${exampleRel}/libs/fl-framework/package.json`);
    if (packageManifest) {
        if (packageManifest.name !== "fl-framework") {
            fail("libs/fl-framework/package.json name 必须为 fl-framework");
        }
        if (packageManifest.type !== "module") {
            fail("libs/fl-framework/package.json type 必须为 module");
        }
        if (packageManifest.exports?.["."]?.types !== "./fl-framework.d.ts") {
            fail("libs/fl-framework/package.json exports 缺少 types 指向");
        }
        if (packageManifest.exports?.["."]?.import !== "./fl-framework.mjs") {
            fail("libs/fl-framework/package.json exports 缺少 import 指向");
        }
    }

    for (const artifact of frameworkArtifacts) {
        const distPath = path.resolve(root, "dist", artifact);
        const examplePath = path.resolve(exampleRoot, "libs/fl-framework", artifact);
        if (!fs.existsSync(distPath)) {
            fail(`根框架 dist 产物缺失：dist/${artifact}`);
            continue;
        }
        if (!fs.existsSync(examplePath)) {
            fail(`示例工程框架产物缺失：${toRel(examplePath)}`);
            continue;
        }
        if (hashFile(distPath) !== hashFile(examplePath)) {
            fail(`示例工程框架产物与根 dist 不一致：${artifact}`);
        }
    }
}

function checkTemplateResources() {
    for (const manifestName of ["project.manifest", "version.manifest"]) {
        if (fs.existsSync(path.resolve(exampleRoot, "assets", manifestName))) {
            fail(`热更 ${manifestName} 不应放在 assets 根目录，避免被 Cocos Creator 当普通资源导入`);
        }
    }

    const bootstrapConfig = readJson(`${exampleRel}/assets/resources/config/template-bootstrap.json`);
    if (bootstrapConfig) {
        if (bootstrapConfig.projectName !== "FL Framework Cocos Template") {
            fail("template-bootstrap.json projectName 不符合示例模板基线");
        }
        if (!Array.isArray(bootstrapConfig.preload?.preloadUIIds) || bootstrapConfig.preload.preloadUIIds.length === 0) {
            fail("template-bootstrap.json 缺少 preload.preloadUIIds");
        }
        if (!["preload", "force_activate"].includes(bootstrapConfig.hotUpdate?.releasePhase)) {
            fail("template-bootstrap.json hotUpdate.releasePhase 应提供可执行的热更发布门控示例");
        }
        if (typeof bootstrapConfig.hotUpdate?.useNativeUpdater !== "boolean") {
            fail("template-bootstrap.json hotUpdate.useNativeUpdater 必须声明是否启用 Cocos native 热更后端");
        }
        if (!["assets-manager", "js"].includes(bootstrapConfig.hotUpdate?.backend)) {
            fail("template-bootstrap.json hotUpdate.backend 必须声明热更后端类型");
        }
        if (!bootstrapConfig.hotUpdate?.localManifestUrl) {
            fail("template-bootstrap.json hotUpdate.localManifestUrl 必须声明 Cocos local manifest 路径");
        }
    }

    for (const prefabName of expectedUiPrefabs) {
        mustExist(`${exampleRel}/assets/resources/ui/${prefabName}.prefab`);
        mustExist(`${exampleRel}/assets/resources/ui/${prefabName}.prefab.meta`);
    }
}

function checkScripts() {
    const frameworkEntry = `${exampleRel}/assets/scripts/framework-entry.ts`;
    const templateConfig = `${exampleRel}/assets/scripts/template-config.ts`;
    const registerControllers = `${exampleRel}/assets/scripts/ui/register-template-ui-controllers.ts`;

    assertIncludes(frameworkEntry, requiredFrameworkEntryNeedles);
    assertIncludes(templateConfig, expectedTemplateConfigNeedles);
    assertIncludes(`${exampleRel}/assets/scripts/procedure/template-home-procedure.ts`, [
        "TEMPLATE_PROFILER_UI_ID",
        "this.openProfilerUI(uiModule)",
        "uiModule.openUICtrl(TEMPLATE_PROFILER_UI_ID"
    ]);
    assertIncludes(`${exampleRel}/assets/scripts/project/template-project-hot-update-executor.ts`, [
        "createCocosNativeHotUpdateService",
        "executeReleaseGate",
        "executeNativeSilentReleaseGate",
        "releasePhase",
        "allowDownloadOnActivate",
        "versionManifestSnapshot",
        "__FL_HOT_UPDATE_BOOT_VERSION_MANIFEST__",
        "下次自然启动生效",
        "启动阶段回退到本地缓存版本",
        "useNativeUpdater"
    ]);
    assertIncludes(`${exampleRel}/assets/scripts/services/template-config-service.ts`, [
        "backend: raw?.backend ?? fallback.backend",
        'backend: "js"'
    ]);
    assertIncludes(`${exampleRel}/assets/scripts/ui/template-guide-ui-ctrl.ts`, [
        "GUIDE_HINT",
        "验收标记",
        'topicId === "overview"'
    ]);

    const registrationText = readText(registerControllers);
    for (const controllerName of expectedUiControllers) {
        mustExist(`${exampleRel}/assets/scripts/ui/${controllerName}.ts`);
        mustExist(`${exampleRel}/assets/scripts/ui/${controllerName}.ts.meta`);
        if (!registrationText.includes(`./${controllerName}`)) {
            fail(`register-template-ui-controllers.ts 未导入 ${controllerName}`);
        }
    }

    for (const procedureName of [
        "template-boot-procedure",
        "template-config-load-procedure",
        "template-hot-update-procedure",
        "template-network-prepare-procedure",
        "template-preload-procedure",
        "template-home-procedure",
        "template-login-procedure",
        "template-lobby-procedure"
    ]) {
        mustExist(`${exampleRel}/assets/scripts/procedure/${procedureName}.ts`);
        mustExist(`${exampleRel}/assets/scripts/procedure/${procedureName}.ts.meta`);
    }

    assertIncludes(`${exampleRel}/scripts/sync-framework-common.js`, [
        "switchToLocalPackageMode",
        "writeLocalPackageImportMapFile",
        '"fl-framework": "./libs/fl-framework/fl-framework.mjs"',
        "npm",
        "install",
        "--no-save",
        "file:libs/fl-framework"
    ]);
    assertIncludes(`${exampleRel}/scripts/generate-hot-update-manifest.js`, [
        "project.manifest",
        "version.manifest",
        "crypto.createHash(\"md5\")",
        "build/windows/data",
        "jsb-adapter",
        "writeLocalManifestToNativeBuild",
        "hot-update-manifests/local",
        "proj",
        "Release",
        "FL_HOT_UPDATE_SEARCH_PATHS_BOOTSTRAP",
        "fl-hot-update-bootstrap.js",
        "bootBootstrapScript",
        "module.exports = runFlHotUpdateBootstrap",
        "HotUpdateSearchPaths",
        "patchMainJsSearchPathsBoot",
        "tryActivateReadyVersionFromRemoteGate",
        "tryActivateReadyVersionFromRemoteGateAsync",
        "finishBoot(rootPath",
        "startGame();",
        "ensureBootXmlHttpRequest",
        "jsb-adapter/web-adapter.js",
        "boot-trace.enabled",
        "writeBootTrace",
        "findRollbackVersionForGate",
        "recordBootVersionManifestSnapshot",
        "__FL_HOT_UPDATE_BOOT_VERSION_MANIFEST__",
        "__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECT_DEPTH__",
        "__FL_HOT_UPDATE_ACTIVE_MAIN_PATH__",
        "gate.phase !== \"activate\" && gate.phase !== \"rollback\"",
        "filterEmbeddedSearchPaths",
        "appendEmbeddedSearchPaths",
        "boot \" + reason + \" version",
        "--publish"
    ]);

    checkProfilerCommercialReadiness();
}

function checkProfilerCommercialReadiness() {
    assertIncludes(`${exampleRel}/assets/scripts/ui/template-debug-ui-ctrl.ts`, [
        "KPI_CARD_IDS",
        "updateKpiCards",
        "copyBundle",
        "dispatchBundle",
        "Cocos Runtime Diagnostic Bundle",
        "resolvePanelFitScale",
        "NAV_CENTER_Y",
        "KPI_CARD_Y",
        "SUMMARY_LABEL_Y",
        "VISUAL_DETAIL_LABEL_HEIGHT",
        "RESOURCE_GRAPH_NODE_HEIGHT",
        "RESOURCE_GRAPH_NODE_FONT_SIZE",
        "性能采集 / 诊断规则 / 资源来源 / 日志 / 操作",
        "buildResourcesReadableDetail",
        "updateResourceVisualLabels",
        "compactResourceKey",
        "fitResourceGraphLabel",
        "资源来源图",
        "使用方",
        "占用资源",
        "根因分析",
        "诊断包",
        "暂无图表数据",
        "drawResourceGraphVisual",
        "resolveGraphNodeWidth",
        "drawInspectorTableHint"
    ]);

    assertIncludes(`${exampleRel}/assets/scripts/ui/template-profiler-ui-ctrl.ts`, [
        "性能监控",
        "性能告警",
        "严重问题",
        "性能采集失败",
        "formatSelfCapture",
        "自身 ${this.formatSelfCapture"
    ]);
}

function main() {
    checkExampleDirectory();
    checkImportMapMode();
    checkFrameworkArtifacts();
    checkTemplateResources();
    checkScripts();

    if (failures.length > 0) {
        console.error("[fl-framework] Cocos start template integration check failed:");
        for (const failure of failures) {
            console.error(`- ${failure}`);
        }
        process.exitCode = 1;
        return;
    }

    console.log("[fl-framework] Cocos start template integration check passed.");
}

main();
