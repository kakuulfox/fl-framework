#!/usr/bin/env node
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const DEFAULT_IGNORED_NAMES = new Set([
    ".DS_Store",
    "Thumbs.db",
    ".gdignore",
    "project.manifest",
    "project.manifest.json",
    "version.manifest",
    "version.manifest.json",
    "download-state.json",
    ".fl-hot-update-publish.json"
]);

const DEFAULT_IGNORED_SUFFIXES = [".uid", ".import"];

const VALID_RELEASE_PHASES = new Set([
    "disabled",
    "preload",
    "activate",
    "force_activate",
    "rollback",
    "rollback_to_embedded"
]);

function toPosix(filePath) {
    return filePath.replace(/\\/g, "/");
}

function ensureTrailingSlash(url) {
    return url.endsWith("/") ? url : `${url}/`;
}

function joinUrl(baseUrl, relPath) {
    return `${baseUrl.replace(/\/+$/, "")}/${relPath.replace(/^\/+/, "")}`;
}

function shouldIgnoreEntry(entryName, extraIgnoreSet) {
    if (DEFAULT_IGNORED_NAMES.has(entryName) || extraIgnoreSet.has(entryName)) {
        return true;
    }
    if (entryName.endsWith("_temp")) {
        return true;
    }
    return DEFAULT_IGNORED_SUFFIXES.some((suffix) => entryName.endsWith(suffix));
}

function collectFilesRecursive(rootDir, currentDir, includeExts, extraIgnoreSet, outList) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true })
        .sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
        if (shouldIgnoreEntry(entry.name, extraIgnoreSet)) {
            continue;
        }
        const absPath = path.join(currentDir, entry.name);
        if (entry.isDirectory()) {
            collectFilesRecursive(rootDir, absPath, includeExts, extraIgnoreSet, outList);
            continue;
        }
        if (!entry.isFile()) {
            continue;
        }
        if (includeExts && includeExts.size > 0) {
            const ext = path.extname(entry.name).toLowerCase();
            if (!includeExts.has(ext)) {
                continue;
            }
        }
        const relPath = toPosix(path.relative(rootDir, absPath));
        outList.push({ absPath, relPath });
    }
}

/**
 * 扫描构建产物目录并生成跨引擎通用 `project.manifest` 与 `version.manifest`（兼容 Cocos / Godot / Unity 热更后端）。
 * @param {object} options
 * @param {string} options.srcDir 待打包的热更产物源目录。
 * @param {string} options.outDir 输出 manifest 文件的目标目录。
 * @param {string} options.version 资源版本号（如 `"1.2.0"`）。
 * @param {string} options.packageUrl 远端 CDN 资源包根地址。
 * @param {string} [options.appId="fl-game"] 应用标识。
 * @param {string} [options.channel="default"] 渠道标识。
 * @param {string} [options.versionId] 显式版本槽标识。
 * @param {string} [options.minNativeVersion] 最小原生包版本要求。
 * @param {string} [options.maxNativeVersion] 最大原生包版本要求。
 * @param {string} [options.engineVersion] 引擎版本标识。
 * @param {boolean} [options.forceUpdate=false] 是否强制整包更新。
 * @param {boolean} [options.preloadAllowed=true] 是否允许静默预下载。
 * @param {boolean} [options.rollbackAllowed=true] 是否允许回滚至该版本。
 * @param {string[]} [options.searchPaths] 激活时附加的相对搜索路径。
 * @param {string[]} [options.includeExtensions] 仅打包指定扩展名（如 `[".pck", ".js"]`）。
 * @param {string[]} [options.excludeNames] 额外忽略的文件或目录名。
 * @param {object} [options.releaseGate] 可选发布门控配置。
 */
function generateHotUpdateManifests(options) {
    if (!options?.srcDir) {
        throw new Error("Missing --src <source-dir>.");
    }
    if (!options?.outDir) {
        throw new Error("Missing --out <output-dir>.");
    }
    if (!options?.version?.trim()) {
        throw new Error("Missing --version <semver>.");
    }
    if (!options?.packageUrl?.trim()) {
        throw new Error("Missing --url <remote-package-url>.");
    }

    const srcDir = path.resolve(options.srcDir);
    if (!fs.existsSync(srcDir) || !fs.statSync(srcDir).isDirectory()) {
        throw new Error(`Source directory does not exist: ${srcDir}`);
    }

    const outDir = path.resolve(options.outDir);
    const version = options.version.trim();
    const packageUrl = ensureTrailingSlash(options.packageUrl.trim());
    const remoteManifestUrl = options.remoteManifestUrl?.trim() || joinUrl(packageUrl, "project.manifest");
    const remoteVersionUrl = options.remoteVersionUrl?.trim() || joinUrl(packageUrl, "version.manifest");
    const appId = (options.appId || "fl-game").trim();
    const channel = (options.channel || "default").trim();

    const includeExts = Array.isArray(options.includeExtensions) && options.includeExtensions.length > 0
        ? new Set(options.includeExtensions.map((ext) => (ext.startsWith(".") ? ext.toLowerCase() : `.${ext.toLowerCase()}`)))
        : null;
    const extraIgnoreSet = new Set(Array.isArray(options.excludeNames) ? options.excludeNames : []);

    if (options.releaseGate) {
        if (!VALID_RELEASE_PHASES.has(options.releaseGate.phase)) {
            throw new Error(`Invalid releaseGate phase: "${options.releaseGate.phase}".`);
        }
    }

    const discovered = [];
    collectFilesRecursive(srcDir, srcDir, includeExts, extraIgnoreSet, discovered);

    const assets = {};
    let totalBytes = 0;

    for (const item of discovered) {
        const buffer = fs.readFileSync(item.absPath);
        const md5 = crypto.createHash("md5").update(buffer).digest("hex");
        const size = buffer.byteLength;
        totalBytes += size;

        const entry = {
            path: item.relPath,
            md5,
            size
        };
        if (/\.zip$/i.test(item.relPath) && options.autoDecompressZip === true) {
            entry.compressed = true;
        }
        assets[item.relPath] = entry;
    }

    const baseHeader = {
        appId,
        channel,
        version,
        ...(options.versionId ? { versionId: options.versionId } : {}),
        packageUrl,
        remoteManifestUrl,
        remoteVersionUrl,
        ...(options.nativeVersion ? { nativeVersion: options.nativeVersion } : {}),
        ...(options.minNativeVersion ? { minNativeVersion: options.minNativeVersion } : {}),
        ...(options.maxNativeVersion ? { maxNativeVersion: options.maxNativeVersion } : {}),
        ...(options.engineVersion ? { engineVersion: options.engineVersion } : {}),
        forceUpdate: Boolean(options.forceUpdate),
        preloadAllowed: options.preloadAllowed !== false,
        rollbackAllowed: options.rollbackAllowed !== false,
        totalFiles: discovered.length,
        totalBytes,
        searchPaths: Array.isArray(options.searchPaths) ? options.searchPaths : [],
        ...(options.releaseGate
            ? {
                releaseGate: options.releaseGate,
                flReleaseGate: options.releaseGate
            }
            : {})
    };

    const versionManifest = { ...baseHeader };
    const projectManifest = {
        ...baseHeader,
        assets
    };

    fs.mkdirSync(outDir, { recursive: true });
    const projectManifestPath = path.join(outDir, "project.manifest");
    const versionManifestPath = path.join(outDir, "version.manifest");
    const projectJsonText = `${JSON.stringify(projectManifest, null, 2)}\n`;
    const versionJsonText = `${JSON.stringify(versionManifest, null, 2)}\n`;

    fs.writeFileSync(projectManifestPath, projectJsonText, "utf8");
    fs.writeFileSync(versionManifestPath, versionJsonText, "utf8");

    const manifestHash = crypto.createHash("md5").update(Buffer.from(projectJsonText, "utf8")).digest("hex");

    return {
        version,
        appId,
        channel,
        totalFiles: discovered.length,
        totalBytes,
        manifestHash,
        projectManifestPath,
        versionManifestPath,
        projectManifest,
        versionManifest
    };
}

function parseManifestArgs(argv) {
    const out = {
        srcDir: "",
        outDir: "",
        version: "",
        packageUrl: "",
        appId: "fl-game",
        channel: "default",
        minNativeVersion: "",
        maxNativeVersion: "",
        engineVersion: "",
        forceUpdate: false,
        includeExtensions: [],
        excludeNames: [],
        gatePhase: "",
        gateTargetVersion: "",
        help: false
    };

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "--help" || arg === "-h") {
            out.help = true;
        } else if (arg === "--src" || arg === "-s") {
            out.srcDir = argv[++i] || "";
        } else if (arg === "--out" || arg === "-o") {
            out.outDir = argv[++i] || "";
        } else if (arg === "--version" || arg === "-v") {
            out.version = argv[++i] || "";
        } else if (arg === "--url" || arg === "-u") {
            out.packageUrl = argv[++i] || "";
        } else if (arg === "--app-id") {
            out.appId = argv[++i] || "fl-game";
        } else if (arg === "--channel") {
            out.channel = argv[++i] || "default";
        } else if (arg === "--min-native") {
            out.minNativeVersion = argv[++i] || "";
        } else if (arg === "--max-native") {
            out.maxNativeVersion = argv[++i] || "";
        } else if (arg === "--engine-version") {
            out.engineVersion = argv[++i] || "";
        } else if (arg === "--force-update") {
            out.forceUpdate = true;
        } else if (arg === "--include-ext") {
            const raw = argv[++i] || "";
            out.includeExtensions.push(...raw.split(",").map((s) => s.trim()).filter(Boolean));
        } else if (arg === "--exclude") {
            const raw = argv[++i] || "";
            out.excludeNames.push(...raw.split(",").map((s) => s.trim()).filter(Boolean));
        } else if (arg === "--gate-phase") {
            out.gatePhase = argv[++i] || "";
        } else if (arg === "--gate-target") {
            out.gateTargetVersion = argv[++i] || "";
        }
    }

    return out;
}

function printManifestHelp() {
    console.log("Usage:");
    console.log("  fl-framework manifest --src <build-dir> --out <manifest-dir> --version <1.2.0> --url <https://cdn.example.com/patch/1.2.0/> [options]");
    console.log("");
    console.log("Options:");
    console.log("  --app-id <id>            App identifier (default: fl-game)");
    console.log("  --channel <name>         Release channel (default: default)");
    console.log("  --min-native <semver>    Minimum native binary version before forcing app store update");
    console.log("  --include-ext <.pck,.js> Comma-separated file extensions filter");
    console.log("  --exclude <name1,name2>  Comma-separated file/directory names to ignore");
    console.log("  --force-update           Mark manifest as forceUpdate=true");
    console.log("  --gate-phase <phase>     Optional releaseGate phase (preload|activate|force_activate|rollback|rollback_to_embedded)");
    console.log("  --gate-target <version>  Optional releaseGate targetVersion");
}

function runManifestCli(argv) {
    const args = parseManifestArgs(argv);
    if (args.help || !args.srcDir || !args.outDir || !args.version || !args.packageUrl) {
        printManifestHelp();
        if (!args.help) {
            process.exitCode = 1;
        }
        return;
    }

    const releaseGate = args.gatePhase
        ? {
            phase: args.gatePhase,
            ...(args.gateTargetVersion ? { targetVersion: args.gateTargetVersion } : {})
        }
        : undefined;

    const result = generateHotUpdateManifests({
        srcDir: args.srcDir,
        outDir: args.outDir,
        version: args.version,
        packageUrl: args.packageUrl,
        appId: args.appId,
        channel: args.channel,
        minNativeVersion: args.minNativeVersion || undefined,
        maxNativeVersion: args.maxNativeVersion || undefined,
        engineVersion: args.engineVersion || undefined,
        forceUpdate: args.forceUpdate,
        includeExtensions: args.includeExtensions,
        excludeNames: args.excludeNames,
        releaseGate
    });

    console.log(
        `[fl-framework] Generated hot-update manifests (v${result.version}, files=${result.totalFiles}, bytes=${result.totalBytes}, hash=${result.manifestHash}) -> ${args.outDir}`
    );
}

if (require.main === module) {
    try {
        runManifestCli(process.argv.slice(2));
    } catch (error) {
        console.error(`[fl-framework] ${error.message}`);
        process.exitCode = 1;
    }
}

module.exports = {
    generateHotUpdateManifests,
    runManifestCli
};
