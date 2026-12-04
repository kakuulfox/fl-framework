#!/usr/bin/env node
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const rootPackagePath = path.join(repoRoot, "package.json");

const BUNDLE_BASE_NAMES = [
    "fl-framework",
    "mvvm",
    "protobuf",
    "profiler",
    "hot-update",
    "minigame",
    "datatable",
    "full"
];

const SUBPATH_EXPORT_NAMES = [
    "mvvm",
    "protobuf",
    "profiler",
    "hot-update",
    "minigame",
    "datatable",
    "full"
];

const VALID_PROFILES = new Set(["core", "cocos", "godot", "unity", "all"]);

const IN_REPO_TEMPLATES = [
    { name: "cocos-start-template", profile: "cocos", path: path.join(repoRoot, "examples", "cocos", "cocos-start-template") },
    { name: "godot-start-template", profile: "godot", path: path.join(repoRoot, "examples", "godot", "godot-start-template") },
    { name: "puerts-start-template", profile: "unity", path: path.join(repoRoot, "examples", "unity", "puerts-start-template") }
];

function sha256File(filePath) {
    return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function readJsonSafe(filePath) {
    if (!fs.existsSync(filePath)) {
        return null;
    }
    try {
        return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
    } catch {
        return null;
    }
}

function writeJsonPretty(filePath, data) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function copyDirRecursive(srcDir, dstDir) {
    if (!fs.existsSync(srcDir)) {
        return;
    }
    fs.mkdirSync(dstDir, { recursive: true });
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
        const s = path.join(srcDir, entry.name);
        const d = path.join(dstDir, entry.name);
        if (entry.isDirectory()) {
            copyDirRecursive(s, d);
        } else {
            fs.copyFileSync(s, d);
        }
    }
}

/**
 * 自动识别目标工程所属的游戏引擎 Profile。
 * @param {string} targetRoot 目标工程根目录。
 * @returns {"godot" | "unity" | "cocos" | null}
 */
function detectTargetEngineProfile(targetRoot) {
    const resolved = path.resolve(targetRoot);
    if (fs.existsSync(path.join(resolved, "project.godot"))) {
        return "godot";
    }
    if (
        fs.existsSync(path.join(resolved, "ProjectSettings", "ProjectVersion.txt"))
        || fs.existsSync(path.join(resolved, "Puer-Project"))
    ) {
        return "unity";
    }
    const pkg = readJsonSafe(path.join(resolved, "package.json"));
    if (
        pkg?.creator
        || fs.existsSync(path.join(resolved, "settings", "v2", "packages", "project.json"))
        || fs.existsSync(path.join(resolved, "import-map.json"))
    ) {
        return "cocos";
    }
    return null;
}

function buildLocalFrameworkPackageJson(version, profile) {
    const descriptionSuffix = profile === "unity" ? " (Unity profile)" : "";
    const exportsField = {
        ".": {
            types: "./fl-framework.d.ts",
            import: "./fl-framework.mjs",
            default: "./fl-framework.mjs"
        }
    };
    for (const sub of SUBPATH_EXPORT_NAMES) {
        exportsField[`./${sub}`] = {
            types: `./${sub}.d.ts`,
            import: `./${sub}.mjs`,
            default: `./${sub}.mjs`
        };
    }

    return {
        name: "fl-framework",
        version,
        description: `Engine-agnostic TypeScript game framework core${descriptionSuffix}`,
        type: "module",
        sideEffects: ["./full.mjs", "./full.min.mjs"],
        main: "./fl-framework.mjs",
        module: "./fl-framework.mjs",
        types: "./fl-framework.d.ts",
        exports: exportsField
    };
}

function collectProfileArtifactFileNames() {
    const files = [];
    for (const baseName of BUNDLE_BASE_NAMES) {
        files.push(`${baseName}.mjs`, `${baseName}.min.mjs`, `${baseName}.d.ts`);
    }
    files.push("fl-framework.internal.d.ts");
    return files;
}

/**
 * 将指定 Profile 的构建产物同步（或校验）至下游业务工程目录。
 * @param {object} options
 * @param {string} options.targetRoot 下游工程根目录。
 * @param {string} [options.profile="auto"] 目标 Profile（auto|godot|cocos|unity|core|all）。
 * @param {boolean} [options.checkOnly=false] 仅执行 SHA-256 与版本一致性检查，不改写文件。
 * @param {boolean} [options.dryRun=false] 仅输出计划更新项，不落盘。
 * @param {boolean} [options.includeEsm=false] 是否同时拷贝模块化摇树 `esm/` 目录。
 */
function syncFrameworkToProject(options) {
    if (!options || !options.targetRoot) {
        throw new Error("Missing required --target <project-dir>.");
    }

    const targetRoot = path.resolve(options.targetRoot);
    if (!fs.existsSync(targetRoot)) {
        throw new Error(`Target project directory does not exist: ${targetRoot}`);
    }

    const requestedProfile = (options.profile || "auto").toLowerCase();
    const profile = requestedProfile === "auto"
        ? detectTargetEngineProfile(targetRoot)
        : requestedProfile;

    if (!profile || !VALID_PROFILES.has(profile)) {
        throw new Error(
            `Unable to auto-detect engine profile for "${targetRoot}". Pass --profile <godot|cocos|unity|core|all> explicitly.`
        );
    }

    const rootPkg = readJsonSafe(rootPackagePath);
    if (!rootPkg?.version) {
        throw new Error(`Unable to read version from ${rootPackagePath}`);
    }
    const frameworkVersion = rootPkg.version;

    const sourceProfileDir = path.join(repoRoot, "dist", "profiles", profile);
    const artifactFiles = collectProfileArtifactFileNames();
    for (const fileName of artifactFiles) {
        const srcFile = path.join(sourceProfileDir, fileName);
        if (!fs.existsSync(srcFile)) {
            throw new Error(
                `Missing built artifact "${srcFile}". Run "npm run build-script:${profile}" or "npm run build-script:release" first.`
            );
        }
    }

    const isUnityProjectLayout = profile === "unity" && fs.existsSync(path.join(targetRoot, "Puer-Project"));
    const targetLibsDir = isUnityProjectLayout
        ? path.join(targetRoot, "Puer-Project", "libs", "fl-framework")
        : path.join(targetRoot, "libs", "fl-framework");

    const mismatches = [];
    const updatedFiles = [];

    for (const fileName of artifactFiles) {
        const srcFile = path.join(sourceProfileDir, fileName);
        const dstFile = path.join(targetLibsDir, fileName);
        const inSync = fs.existsSync(dstFile) && sha256File(srcFile) === sha256File(dstFile);
        if (!inSync) {
            if (options.checkOnly) {
                mismatches.push(`artifact out of sync: ${path.relative(targetRoot, dstFile).replace(/\\/g, "/")}`);
            } else {
                updatedFiles.push(path.relative(targetRoot, dstFile).replace(/\\/g, "/"));
                if (!options.dryRun) {
                    fs.mkdirSync(targetLibsDir, { recursive: true });
                    fs.copyFileSync(srcFile, dstFile);
                }
            }
        }
    }

    const targetManifestPath = path.join(targetLibsDir, "package.json");
    const expectedManifest = buildLocalFrameworkPackageJson(frameworkVersion, profile);
    const currentManifest = readJsonSafe(targetManifestPath);
    const manifestJsonExpected = `${JSON.stringify(expectedManifest, null, 2)}\n`;
    const manifestJsonCurrent = fs.existsSync(targetManifestPath) ? fs.readFileSync(targetManifestPath, "utf8") : "";

    if (
        !currentManifest
        || currentManifest.version !== frameworkVersion
        || SUBPATH_EXPORT_NAMES.some((sub) => !currentManifest.exports?.[`./${sub}`])
    ) {
        if (options.checkOnly) {
            mismatches.push(`package.json out of sync in ${path.relative(targetRoot, targetManifestPath).replace(/\\/g, "/")}`);
        } else if (manifestJsonCurrent !== manifestJsonExpected) {
            updatedFiles.push(path.relative(targetRoot, targetManifestPath).replace(/\\/g, "/"));
            if (!options.dryRun) {
                writeJsonPretty(targetManifestPath, expectedManifest);
            }
        }
    }

    if (options.includeEsm && !options.checkOnly && !options.dryRun) {
        const dstEsm = path.join(targetLibsDir, "esm");
        fs.rmSync(dstEsm, { recursive: true, force: true });
        copyDirRecursive(path.join(sourceProfileDir, "esm"), dstEsm);
        updatedFiles.push(`${path.relative(targetRoot, dstEsm).replace(/\\/g, "/")}/**`);
    }

    // 引擎专属配套元数据维护（非破坏式：保留 Godot .uid 与 Unity .meta GUID）
    if (profile === "godot" && !options.checkOnly && !options.dryRun) {
        const gdIgnorePath = path.join(targetLibsDir, ".gdignore");
        if (!fs.existsSync(gdIgnorePath)) {
            fs.writeFileSync(gdIgnorePath, "", "utf8");
            updatedFiles.push(path.relative(targetRoot, gdIgnorePath).replace(/\\/g, "/"));
        }
        const godotLockPath = path.join(targetRoot, "package-lock.json");
        const godotLock = readJsonSafe(godotLockPath);
        if (godotLock?.packages?.["libs/fl-framework"] && godotLock.packages["libs/fl-framework"].version !== frameworkVersion) {
            godotLock.packages["libs/fl-framework"].version = frameworkVersion;
            writeJsonPretty(godotLockPath, godotLock);
            updatedFiles.push("package-lock.json");
        }
    }

    if (profile === "cocos" && !options.checkOnly) {
        const importMapPath = path.join(targetRoot, "import-map.json");
        const importMap = readJsonSafe(importMapPath);
        if (importMap && importMap.imports && typeof importMap.imports === "object") {
            const basePrefix = typeof importMap.imports["fl-framework"] === "string"
                && importMap.imports["fl-framework"].startsWith("./assets/framework/lib/")
                ? "./assets/framework/lib"
                : "./libs/fl-framework";
            let changed = false;
            if (importMap.imports["fl-framework"] !== `${basePrefix}/fl-framework.mjs`) {
                importMap.imports["fl-framework"] = `${basePrefix}/fl-framework.mjs`;
                changed = true;
            }
            for (const sub of SUBPATH_EXPORT_NAMES) {
                const key = `fl-framework/${sub}`;
                const val = `${basePrefix}/${sub}.mjs`;
                if (importMap.imports[key] !== val) {
                    importMap.imports[key] = val;
                    changed = true;
                }
            }
            if (changed) {
                updatedFiles.push("import-map.json");
                if (!options.dryRun) {
                    writeJsonPretty(importMapPath, importMap);
                }
            }
        }
    }

    if (isUnityProjectLayout && !options.checkOnly && !options.dryRun) {
        const puerSrcVendorDir = path.join(targetRoot, "Puer-Project", "src", "vendor");
        if (fs.existsSync(puerSrcVendorDir)) {
            for (const sub of SUBPATH_EXPORT_NAMES) {
                const vendorDts = path.join(puerSrcVendorDir, `${sub}.d.ts`);
                if (!fs.existsSync(vendorDts)) {
                    fs.writeFileSync(vendorDts, `export * from "../../libs/fl-framework/${sub}";\n`, "utf8");
                    updatedFiles.push(path.relative(targetRoot, vendorDts).replace(/\\/g, "/"));
                }
            }
        }
        const vendorScriptPath = path.join(targetRoot, "Puer-Project", "build-script", "framework-vendor.js");
        if (fs.existsSync(vendorScriptPath)) {
            const vendorHelper = require(vendorScriptPath);
            if (typeof vendorHelper.syncUnityFrameworkVendor === "function") {
                vendorHelper.syncUnityFrameworkVendor();
            }
        }
    }

    return {
        ok: mismatches.length === 0,
        profile,
        version: frameworkVersion,
        targetRoot,
        targetLibsDir,
        mismatches,
        updatedFiles
    };
}

function syncAllInRepoTemplates(options = {}) {
    const results = [];
    for (const tpl of IN_REPO_TEMPLATES) {
        if (!fs.existsSync(tpl.path)) {
            continue;
        }
        results.push(syncFrameworkToProject({
            targetRoot: tpl.path,
            profile: tpl.profile,
            checkOnly: Boolean(options.checkOnly),
            dryRun: Boolean(options.dryRun),
            includeEsm: Boolean(options.includeEsm)
        }));
    }
    return results;
}

function parseSyncCliArgs(argv) {
    const parsed = {
        targetRoot: "",
        profile: "auto",
        checkOnly: false,
        dryRun: false,
        includeEsm: false,
        allTemplates: false,
        help: false
    };

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "--help" || arg === "-h") {
            parsed.help = true;
        } else if (arg === "--target" || arg === "-t") {
            parsed.targetRoot = argv[++i] || "";
        } else if (arg === "--profile" || arg === "-p") {
            parsed.profile = argv[++i] || "auto";
        } else if (arg === "--check") {
            parsed.checkOnly = true;
        } else if (arg === "--dry-run") {
            parsed.dryRun = true;
        } else if (arg === "--include-esm") {
            parsed.includeEsm = true;
        } else if (arg === "--all-templates") {
            parsed.allTemplates = true;
        } else if (!arg.startsWith("-") && !parsed.targetRoot) {
            parsed.targetRoot = arg;
        }
    }
    return parsed;
}

function printSyncHelp() {
    console.log("Usage:");
    console.log("  node scripts/sync-framework-to-project.cjs --target <project-dir> [--profile auto|godot|cocos|unity|core|all] [--check] [--dry-run] [--include-esm]");
    console.log("  node scripts/sync-framework-to-project.cjs --all-templates [--check]");
}

function runSyncCli(argv) {
    const args = parseSyncCliArgs(argv);
    if (args.help || (!args.allTemplates && !args.targetRoot)) {
        printSyncHelp();
        if (!args.help) {
            process.exitCode = 1;
        }
        return;
    }

    if (args.allTemplates) {
        const results = syncAllInRepoTemplates(args);
        let allOk = true;
        for (const r of results) {
            if (!r.ok) {
                allOk = false;
                console.error(`[fl-framework] Template out of sync (${r.profile}): ${r.targetRoot}`);
                for (const m of r.mismatches) {
                    console.error(`  - ${m}`);
                }
            } else {
                console.log(
                    `[fl-framework] ${args.checkOnly ? "Verified" : "Synced"} template (${r.profile} v${r.version}): ${path.relative(repoRoot, r.targetRoot).replace(/\\/g, "/")} (${r.updatedFiles.length} updated)`
                );
            }
        }
        if (!allOk) {
            process.exitCode = 1;
        }
        return;
    }

    const result = syncFrameworkToProject(args);
    if (!result.ok) {
        console.error(`[fl-framework] Out of sync (${result.profile} v${result.version}) in ${result.targetRoot}:`);
        for (const item of result.mismatches) {
            console.error(`  - ${item}`);
        }
        process.exitCode = 1;
        return;
    }

    const modeTag = args.checkOnly ? "Verified" : (args.dryRun ? "Dry-run planned" : "Synced");
    console.log(
        `[fl-framework] ${modeTag} ${result.profile} profile (v${result.version}) -> ${result.targetLibsDir} (${result.updatedFiles.length} file(s) updated)`
    );
}

if (require.main === module) {
    try {
        runSyncCli(process.argv.slice(2));
    } catch (error) {
        console.error(`[fl-framework] ${error.message}`);
        process.exitCode = 1;
    }
}

module.exports = {
    BUNDLE_BASE_NAMES,
    SUBPATH_EXPORT_NAMES,
    detectTargetEngineProfile,
    syncFrameworkToProject,
    syncAllInRepoTemplates,
    runSyncCli
};
