const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const exampleRel = "examples/unity/puerts-start-template";
const exampleRoot = path.resolve(root, exampleRel);
const puerProjectRoot = path.join(exampleRoot, "Puer-Project");
const failures = [];

const BUNDLE_BASE_NAMES = ["fl-framework", "mvvm", "protobuf", "profiler", "hot-update", "minigame", "datatable", "full"];
const libsArtifacts = [
    ...BUNDLE_BASE_NAMES.flatMap((name) => [
        `${name}.mjs`,
        `${name}.min.mjs`,
        `${name}.d.ts`
    ]),
    "fl-framework.internal.d.ts",
    "package.json"
];

const requiredTemplatePaths = [
    "README.md",
    ".gitignore",
    "Packages/manifest.json",
    "ProjectSettings/ProjectVersion.txt",
    "Puer-Project/package.json",
    "Puer-Project/tsconfig.json",
    "Puer-Project/build-script/compile-and-move.js",
    "Puer-Project/build-script/framework-vendor.js",
    "Puer-Project/src/framework-entry.ts",
    "Puer-Project/src/rotate.ts",
    "Puer-Project/src/vendor/fl-framework.d.ts",
    "Puer-Project/src/vendor/mvvm.d.ts",
    "Puer-Project/src/vendor/protobuf.d.ts",
    "Puer-Project/src/vendor/profiler.d.ts",
    "Puer-Project/src/vendor/hot-update.d.ts",
    "Puer-Project/src/vendor/minigame.d.ts",
    "Puer-Project/src/vendor/datatable.d.ts",
    "Puer-Project/src/vendor/full.d.ts",
    "Assets/Samples/TSBehaviour/Resources/framework-entry.mjs",
    "Assets/Samples/TSBehaviour/Resources/framework-entry.mjs.meta",
    "Assets/Samples/TSBehaviour/Resources/rotate.mjs",
    "Assets/Samples/TSBehaviour/Resources/rotate.mjs.meta",
    "Assets/Samples/TSBehaviour/Resources/vendor/text-encoding-shim.mjs",
    "Assets/Samples/TSBehaviour/Resources/vendor/text-encoding-shim.mjs.meta"
];

function fail(message) {
    failures.push(message);
}

function resolveExample(relPath) {
    return path.resolve(exampleRoot, relPath);
}

function mustExist(relPath) {
    const absPath = resolveExample(relPath);
    if (!fs.existsSync(absPath)) {
        fail(`缺少文件或目录：${exampleRel}/${relPath}`);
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

function assertExcludesCode(relPath, regex, reason) {
    const text = readText(relPath);
    const codeOnly = text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, "");
    if (regex.test(codeOnly)) {
        fail(`${exampleRel}/${relPath} ${reason}`);
    }
}

function checkDirectoryAndBaseFiles() {
    if (!fs.existsSync(exampleRoot)) {
        fail(`缺少示例目录：${exampleRel}`);
        return;
    }
    if (fs.existsSync(path.join(exampleRoot, ".git"))) {
        fail(`${exampleRel} 内部不应包含独立 .git 目录`);
    }
    for (const relPath of requiredTemplatePaths) {
        mustExist(relPath);
    }
}

function checkFrameworkVendorArtifacts() {
    for (const artifact of libsArtifacts) {
        mustExist(`Puer-Project/libs/fl-framework/${artifact}`);
    }

    const pkg = readJson("Puer-Project/libs/fl-framework/package.json");
    if (pkg) {
        if (pkg.name !== "fl-framework") {
            fail("Puer-Project/libs/fl-framework/package.json name 必须为 fl-framework");
        }
        for (const subpath of ["./mvvm", "./protobuf", "./profiler", "./hot-update", "./minigame", "./datatable", "./full"]) {
            if (!pkg.exports?.[subpath]) {
                fail(`Puer-Project/libs/fl-framework/package.json 缺少子路径导出 ${subpath}`);
            }
        }
    }

    for (const baseName of BUNDLE_BASE_NAMES) {
        const vendorRel = `Assets/Samples/TSBehaviour/Resources/vendor/${baseName}.mjs`;
        if (mustExist(vendorRel)) {
            assertIncludes(vendorRel, ["import './text-encoding-shim';"]);
        }
        mustExist(`${vendorRel}.meta`);
    }

    assertIncludes("Puer-Project/libs/fl-framework/fl-framework.mjs", [
        "UnityFrameworkDriver",
        "bootstrapUnityFramework",
        "UnityAssetHelper",
        "UnityUICtrlHelper",
        "UnityEntityHelper",
        "UnityNetworkChannelHelper"
    ]);
    assertIncludes("Puer-Project/libs/fl-framework/minigame.mjs", [
        "installMiniGameAdapters",
        "MiniGameHttpTransportBackend",
        "MiniGameNetSocket"
    ]);
    assertIncludes("Puer-Project/libs/fl-framework/fl-framework.d.ts", [
        "fl-framework.internal.d.ts",
        "src/entries/fl-framework.unity"
    ]);

    assertExcludesCode(
        "Puer-Project/libs/fl-framework/fl-framework.internal.d.ts",
        /\bfrom\s+["'](?:cc|godot)["']|\bdeclare\s+module\s+["'](?:cc|godot)["']/,
        "不应泄漏 Cocos 或 Godot 引擎宿主类型声明"
    );

    assertIncludes("Puer-Project/src/framework-entry.ts", [
        "UnityFrameworkDriver",
        "UnityAssetHelper",
        "UnityUICtrlHelper",
        "UnityEntityHelper",
        "driver.bootstrap(",
        "driver.update(",
        "driver.shutdown()"
    ]);
}

function checkTypeScriptStrictCompile() {
    const rootTsc = path.join(root, "node_modules", "typescript", "bin", "tsc");
    if (!fs.existsSync(rootTsc)) {
        fail("缺少根目录 TypeScript 编译器 node_modules/typescript/bin/tsc");
        return;
    }

    const res = spawnSync(
        process.execPath,
        [rootTsc, "-p", path.join(puerProjectRoot, "tsconfig.json"), "--noEmit"],
        {
            cwd: puerProjectRoot,
            encoding: "utf8"
        }
    );
    if (res.status !== 0) {
        const output = `${res.stdout || ""}${res.stderr || ""}`.trim();
        fail(`Unity Puer-Project TypeScript 严格类型校验失败：\n${output}`);
    }
}

function main() {
    checkDirectoryAndBaseFiles();
    checkFrameworkVendorArtifacts();
    checkTypeScriptStrictCompile();

    if (failures.length > 0) {
        console.error("[fl-framework] Unity start template integration check failed:");
        for (const item of failures) {
            console.error(`- ${item}`);
        }
        process.exit(1);
    }

    console.log("[fl-framework] Unity start template integration check passed.");
}

main();
