const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execSync } = require("child_process");

const exampleRoot = path.resolve(__dirname, "..");
const frameworkRoot = path.resolve(__dirname, "../../../../");
const profileRoot = path.resolve(frameworkRoot, "dist/profiles/cocos");
const packageJsonPath = path.resolve(exampleRoot, "package.json");
const projectJsonPath = path.resolve(exampleRoot, "settings/v2/packages/project.json");
const importMapPath = path.resolve(exampleRoot, "import-map.json");
const assetsFrameworkRoot = path.resolve(exampleRoot, "assets/framework");
const assetsFrameworkLibRoot = path.resolve(assetsFrameworkRoot, "lib");
const libsRoot = path.resolve(exampleRoot, "libs");
const libsFrameworkRoot = path.resolve(libsRoot, "fl-framework");
const nodeModulesFrameworkRoot = path.resolve(exampleRoot, "node_modules/fl-framework");

const PROFILE_FILES = [
    {
        source: "fl-framework.mjs",
        target: "fl-framework.mjs"
    },
    {
        source: "fl-framework.min.mjs",
        target: "fl-framework.min.mjs"
    },
    {
        source: "fl-framework.d.ts",
        target: "fl-framework.d.ts"
    }
];

const EXAMPLE_PROJECT_PACKAGE = {
    name: "cocos-start-template",
    uuid: "eec185ea-2de1-4390-9ddc-fbb00b859ff7",
    creator: {
        version: "3.8.7"
    }
};

function run(command, args, cwd) {
    console.log(`[fl-framework] ${cwd}> ${command} ${args.join(" ")}`);
    execSync([command, ...args].join(" "), {
        cwd,
        stdio: "inherit",
        shell: true
    });
}

function ensureDir(dirPath) {
    fs.mkdirSync(dirPath, { recursive: true });
}

function removePath(targetPath) {
    fs.rmSync(targetPath, {
        recursive: true,
        force: true
    });
}

function writeUtf8(targetPath, content) {
    fs.writeFileSync(targetPath, content, { encoding: "utf8" });
}

function readJson(jsonPath) {
    return JSON.parse(fs.readFileSync(jsonPath, "utf8").replace(/^\uFEFF/, ""));
}

function writeJson(jsonPath, value) {
    writeUtf8(jsonPath, `${JSON.stringify(value, null, 2)}\n`);
}

function copyProfileFile(sourceName, targetPath) {
    const sourcePath = path.resolve(profileRoot, sourceName);
    if (!fs.existsSync(sourcePath)) {
        throw new Error(`Missing Cocos profile artifact: ${sourcePath}`);
    }
    fs.copyFileSync(sourcePath, targetPath);
}

function syncProfileFiles(targetRoot) {
    ensureDir(targetRoot);
    for (const file of PROFILE_FILES) {
        copyProfileFile(file.source, path.resolve(targetRoot, file.target));
    }
}

function stableUuid(seed) {
    const hex = crypto.createHash("md5").update(seed).digest("hex");
    return [
        hex.slice(0, 8),
        hex.slice(8, 12),
        hex.slice(12, 16),
        hex.slice(16, 20),
        hex.slice(20, 32)
    ].join("-");
}

function writeDirectoryMeta(targetPath, bundleName, isBundle) {
    const meta = {
        ver: "1.2.0",
        importer: "directory",
        imported: true,
        uuid: stableUuid(path.relative(exampleRoot, targetPath)),
        files: [],
        subMetas: {},
        userData: {}
    };

    if (bundleName) {
        meta.userData.bundleName = bundleName;
    }
    if (isBundle) {
        meta.userData.isBundle = true;
        meta.userData.priority = 10;
    }

    writeJson(`${targetPath}.meta`, meta);
}

function writeFileMeta(targetPath, importer) {
    const meta = {
        ver: "4.0.24",
        importer,
        imported: true,
        uuid: stableUuid(path.relative(exampleRoot, targetPath)),
        files: [],
        subMetas: {},
        userData: {}
    };
    writeJson(`${targetPath}.meta`, meta);
}

function writeProjectPackageState() {
    writeJson(packageJsonPath, EXAMPLE_PROJECT_PACKAGE);
}

function cleanupNodePackageFiles() {
    removePath(path.resolve(exampleRoot, "package-lock.json"));
}

function writeProjectSettings(useImportMap) {
    const projectJson = readJson(projectJsonPath);
    if (useImportMap) {
        projectJson.script = {
            importMap: "project://import-map.json"
        };
    } else {
        delete projectJson.script;
    }
    writeJson(projectJsonPath, projectJson);
}

function writeImportMapFile() {
    writeJson(importMapPath, {
        imports: {
            "fl-framework": "./assets/framework/lib/fl-framework.mjs"
        }
    });
}

function writeLocalPackageImportMapFile() {
    writeJson(importMapPath, {
        imports: {
            "fl-framework": "./libs/fl-framework/fl-framework.mjs"
        }
    });
}

function writeLocalPackageManifest() {
    const rootPackage = readJson(path.resolve(frameworkRoot, "package.json"));
    writeJson(path.resolve(libsFrameworkRoot, "package.json"), {
        name: "fl-framework",
        version: rootPackage.version,
        description: rootPackage.description,
        type: "module",
        main: "./fl-framework.mjs",
        module: "./fl-framework.mjs",
        types: "./fl-framework.d.ts",
        exports: {
            ".": {
                types: "./fl-framework.d.ts",
                import: "./fl-framework.mjs",
                default: "./fl-framework.mjs"
            }
        }
    });
}

function switchToImportMapMode() {
    console.log("[fl-framework] 切换到 import-map 接入方案。");
    run("npm", ["run", "build-script:cocos"], frameworkRoot);

    removePath(assetsFrameworkRoot);
    ensureDir(assetsFrameworkLibRoot);
    writeDirectoryMeta(assetsFrameworkRoot, null, true);
    writeDirectoryMeta(assetsFrameworkLibRoot, "framework", false);

    for (const file of PROFILE_FILES) {
        const targetPath = path.resolve(assetsFrameworkLibRoot, file.target);
        copyProfileFile(file.source, targetPath);
        const importer = file.target.endsWith(".d.ts") ? "typescript" : "javascript";
        writeFileMeta(targetPath, importer);
    }

    writeImportMapFile();
    writeProjectSettings(true);
    writeProjectPackageState();

    removePath(libsFrameworkRoot);
    removePath(nodeModulesFrameworkRoot);
    cleanupNodePackageFiles();

    console.log("[fl-framework] 已同步 import-map 方案：assets/framework/lib + import-map.json。");
}

function switchToLocalPackageMode() {
    console.log("[fl-framework] 切换到本地包接入方案。");
    run("npm", ["run", "build-script:cocos"], frameworkRoot);

    ensureDir(libsRoot);
    removePath(libsFrameworkRoot);
    ensureDir(libsFrameworkRoot);
    syncProfileFiles(libsFrameworkRoot);
    writeLocalPackageManifest();
    writeProjectPackageState();
    writeLocalPackageImportMapFile();
    writeProjectSettings(true);

    removePath(assetsFrameworkRoot);

    console.log("[fl-framework] 已同步本地包，开始刷新示例工程依赖。");
    run("npm", ["install", "--no-save", "file:libs/fl-framework"], exampleRoot);
    cleanupNodePackageFiles();
    console.log("[fl-framework] 已同步本地包方案：libs/fl-framework + import-map 编辑器桥接。");
}

module.exports = {
    switchToImportMapMode,
    switchToLocalPackageMode
};
