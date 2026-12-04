#!/usr/bin/env node
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const {
    BUNDLE_BASE_NAMES,
    SUBPATH_EXPORT_NAMES,
    runSyncCli,
    syncFrameworkToProject
} = require("./sync-framework-to-project.cjs");
const { generateHotUpdateManifests, runManifestCli } = require("./generate-manifest-cli.cjs");
const { generateDataTablesFromDir, runGenTableCli } = require("./generate-datatable-cli.cjs");

const repoRoot = path.resolve(__dirname, "..");

const TEMPLATE_CONFIGS = {
    godot: {
        sourceDir: path.join(repoRoot, "examples", "godot", "godot-start-template"),
        excludedNames: new Set([".git", ".godot", "android", "gen", "node_modules", "typings"]),
        excludeSuffixes: [".uid"]
    },
    cocos: {
        sourceDir: path.join(repoRoot, "examples", "cocos", "cocos-start-template"),
        excludedNames: new Set([".git", "library", "temp", "local", "profiles", "build", "node_modules"]),
        excludeSuffixes: []
    },
    unity: {
        sourceDir: path.join(repoRoot, "examples", "unity", "puerts-start-template"),
        excludedNames: new Set([".git", "Library", "Temp", "Obj", "Logs", "UserSettings", "node_modules", "output"]),
        excludeSuffixes: []
    }
};

function toPackageName(name) {
    return name
        .trim()
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
        .replace(/[^a-zA-Z0-9._-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .toLowerCase() || "fl-game-project";
}

function deterministicUuid(seed) {
    const hex = crypto.createHash("md5").update(seed).digest("hex");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function ensureEmptyDirectory(targetRoot) {
    if (!fs.existsSync(targetRoot)) {
        fs.mkdirSync(targetRoot, { recursive: true });
        return;
    }
    const existing = fs.readdirSync(targetRoot).filter((item) => item !== ".git");
    if (existing.length > 0) {
        throw new Error(`Target directory is not empty: ${targetRoot}`);
    }
}

function copyTemplateDirectory(srcDir, dstDir, config) {
    fs.mkdirSync(dstDir, { recursive: true });
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
        if (config.excludedNames.has(entry.name)) {
            continue;
        }
        if (config.excludeSuffixes.some((suffix) => entry.name.endsWith(suffix))) {
            continue;
        }
        const srcPath = path.join(srcDir, entry.name);
        const dstPath = path.join(dstDir, entry.name);
        if (entry.isDirectory()) {
            copyTemplateDirectory(srcPath, dstPath, config);
        } else {
            fs.copyFileSync(srcPath, dstPath);
        }
    }
}

function updateJsonIfPresent(filePath, mutator) {
    if (!fs.existsSync(filePath)) {
        return;
    }
    const json = JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
    mutator(json);
    fs.writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`, "utf8");
}

function replaceTextIfPresent(filePath, mutator) {
    if (!fs.existsSync(filePath)) {
        return;
    }
    const raw = fs.readFileSync(filePath, "utf8");
    fs.writeFileSync(filePath, mutator(raw), "utf8");
}

/**
 * 基于商业启动模板脚手架创建新的下游游戏工程（支持 Godot / Cocos / Unity）。
 * @param {object} options
 * @param {"godot"|"cocos"|"unity"} options.engine 目标引擎类型。
 * @param {string} options.name 项目显示名或包名。
 * @param {string} options.targetRoot 目标输出空目录。
 */
function createCommercialProject(options) {
    const engine = (options?.engine || "").toLowerCase();
    const config = TEMPLATE_CONFIGS[engine];
    if (!config) {
        throw new Error(`Unsupported engine "${options?.engine || ""}". Expected one of: godot, cocos, unity.`);
    }
    if (!options.name?.trim()) {
        throw new Error("Missing project --name <my-game>.");
    }
    if (!options.targetRoot?.trim()) {
        throw new Error("Missing project --target <target-dir>.");
    }
    if (!fs.existsSync(config.sourceDir)) {
        throw new Error(`Template source directory missing: ${config.sourceDir}`);
    }

    const projectName = options.name.trim();
    const packageName = toPackageName(projectName);
    const targetRoot = path.resolve(options.targetRoot);

    ensureEmptyDirectory(targetRoot);
    copyTemplateDirectory(config.sourceDir, targetRoot, config);

    if (engine === "godot") {
        replaceTextIfPresent(path.join(targetRoot, "project.godot"), (txt) =>
            txt.replace(/config\/name="[^"]+"/, `config/name="${projectName}"`)
        );
        updateJsonIfPresent(path.join(targetRoot, "package.json"), (json) => {
            json.name = packageName;
            json.description = `${projectName} Godot commercial project powered by fl-framework`;
        });
        updateJsonIfPresent(path.join(targetRoot, "package-lock.json"), (json) => {
            json.name = packageName;
            if (json.packages?.[""]) {
                json.packages[""].name = packageName;
            }
        });
        for (const doc of ["README.zh-CN.md", "STARTUP-FLOW.zh-CN.md"]) {
            replaceTextIfPresent(path.join(targetRoot, doc), (txt) =>
                txt.replace(/godot-start-template/g, packageName).replace(/Godot Start Template/g, projectName)
            );
        }
    } else if (engine === "cocos") {
        updateJsonIfPresent(path.join(targetRoot, "package.json"), (json) => {
            json.name = packageName;
            json.uuid = deterministicUuid(`cocos-project:${packageName}`);
        });
        replaceTextIfPresent(path.join(targetRoot, "README.md"), (txt) =>
            txt.replace(/cocos-start-template/g, packageName)
        );
    } else if (engine === "unity") {
        updateJsonIfPresent(path.join(targetRoot, "Puer-Project", "package.json"), (json) => {
            json.name = packageName;
        });
        replaceTextIfPresent(path.join(targetRoot, "README.md"), (txt) =>
            txt.replace(/puerts-start-template/g, packageName)
        );
    }

    // 若当前仓库已生成对应引擎的 dist/profiles 产物，则自动把最新库同步进新工程
    const profileDistCheck = path.join(repoRoot, "dist", "profiles", engine, "fl-framework.mjs");
    if (fs.existsSync(profileDistCheck)) {
        syncFrameworkToProject({
            targetRoot,
            profile: engine
        });
    }

    return {
        engine,
        projectName,
        packageName,
        targetRoot
    };
}

function parseCreateArgs(argv) {
    const out = {
        engine: "godot",
        name: "",
        targetRoot: "",
        help: false
    };
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "--help" || arg === "-h") {
            out.help = true;
        } else if (arg === "--engine" || arg === "-e") {
            out.engine = argv[++i] || "";
        } else if (arg === "--name" || arg === "-n") {
            out.name = argv[++i] || "";
        } else if (arg === "--target" || arg === "-t") {
            out.targetRoot = argv[++i] || "";
        }
    }
    return out;
}

function printInfo() {
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
    const manifestPath = path.join(repoRoot, "dist", "profiles", "manifest.json");
    console.log(`fl-framework v${pkg.version}`);
    console.log(`Bundles: ${BUNDLE_BASE_NAMES.join(", ")}`);
    console.log(`Subpaths: ${SUBPATH_EXPORT_NAMES.map((s) => `fl-framework/${s}`).join(", ")}`);
    if (fs.existsSync(manifestPath)) {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        console.log(`Built Profiles (${manifest.generatedAt}): ${manifest.releaseProfiles.join(", ")}`);
        for (const p of manifest.releaseProfiles) {
            const kb = (manifest.profiles[p].artifacts.runtimeMin.bytes / 1024).toFixed(1);
            console.log(`  - ${p.padEnd(6)}: fl-framework.min.mjs = ${kb} KB`);
        }
    }
}

function printUsage() {
    console.log("fl-framework CLI");
    console.log("");
    console.log("Commands:");
    console.log("  fl-framework sync --target <project-dir> [--profile auto|godot|cocos|unity|core|all] [--check] [--dry-run]");
    console.log("  fl-framework sync --all-templates [--check]");
    console.log("  fl-framework create --engine <godot|cocos|unity> --name <game-name> --target <new-dir>");
    console.log("  fl-framework manifest --src <build-dir> --out <manifest-dir> --version <semver> --url <cdn-url>");
    console.log("  fl-framework gen-table --src <csv-dir> [--out-json <json-dir>] [--out-ts <tables.ts>]");
    console.log("  fl-framework info");
}

function runCli(argv) {
    const [subcommand, ...rest] = argv;
    if (!subcommand || subcommand === "--help" || subcommand === "-h" || subcommand === "help") {
        printUsage();
        return;
    }
    if (subcommand === "sync") {
        runSyncCli(rest);
        return;
    }
    if (subcommand === "manifest") {
        runManifestCli(rest);
        return;
    }
    if (subcommand === "gen-table") {
        runGenTableCli(rest);
        return;
    }
    if (subcommand === "create") {
        const args = parseCreateArgs(rest);
        if (args.help || !args.name || !args.targetRoot) {
            printUsage();
            if (!args.help) {
                process.exitCode = 1;
            }
            return;
        }
        const created = createCommercialProject(args);
        console.log(
            `[fl-framework] Created ${created.engine} commercial project "${created.projectName}" (${created.packageName}) at ${created.targetRoot}`
        );
        return;
    }
    if (subcommand === "info") {
        printInfo();
        return;
    }
    throw new Error(`Unknown command "${subcommand}". Run "fl-framework --help" for usage.`);
}

if (require.main === module) {
    try {
        runCli(process.argv.slice(2));
    } catch (error) {
        console.error(`[fl-framework] ${error.message}`);
        process.exitCode = 1;
    }
}

module.exports = {
    createCommercialProject,
    generateHotUpdateManifests,
    generateDataTablesFromDir,
    runCli
};
