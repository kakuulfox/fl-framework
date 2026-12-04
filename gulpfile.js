/*
 * @Author: Feeling
 * @Date: 2024-07-17 20:58:53
 * @LastEditTime: 2026-12-04
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\gulpfile.js
 * @Description: 多引擎 profile + 小游戏按需子路径 + 模块化摇树构建管线
 */
const gulp = require("gulp");
const rollup = require("rollup");
const { nodeResolve } = require("@rollup/plugin-node-resolve");
const commonjs = require("@rollup/plugin-commonjs");
const terser = require("terser");
const fs = require("fs");
const { spawn } = require("child_process");
const path = require("path");

const FRAMEWORK_PROFILE = (process.env.FRAMEWORK_PROFILE || "cocos").toLowerCase();
const IS_RELEASE_PROFILE_BUILD = process.env.FRAMEWORK_RELEASE_BUILD === "true";

const ENTRY_FILE_MAP = {
    core: "src/entries/fl-framework.core.ts",
    cocos: "src/entries/fl-framework.cocos.ts",
    unity: "src/entries/fl-framework.unity.ts",
    godot: "src/entries/fl-framework.godot.ts",
    all: "src/entries/fl-framework.all.ts"
};

const SUBPATH_NAMES = ["mvvm", "protobuf", "profiler", "hot-update", "minigame", "datatable"];

function resolveSubpathEntryFile(subpathName) {
    switch (subpathName) {
        case "mvvm":
            return "src/entries/subpaths/fl-framework.mvvm.ts";
        case "protobuf":
            return "src/entries/subpaths/fl-framework.protobuf.ts";
        case "profiler":
            return "src/entries/subpaths/fl-framework.profiler.ts";
        case "hot-update":
            if (FRAMEWORK_PROFILE === "cocos") {
                return "src/entries/subpaths/fl-framework.hot-update.cocos.ts";
            }
            if (FRAMEWORK_PROFILE === "godot") {
                return "src/entries/subpaths/fl-framework.hot-update.godot.ts";
            }
            if (FRAMEWORK_PROFILE === "unity") {
                return "src/entries/subpaths/fl-framework.hot-update.unity.ts";
            }
            if (FRAMEWORK_PROFILE === "all") {
                return "src/entries/subpaths/fl-framework.hot-update.all.ts";
            }
            return "src/entries/subpaths/fl-framework.hot-update.core.ts";
        case "minigame":
            return "src/entries/subpaths/fl-framework.minigame.ts";
        case "datatable":
            return "src/entries/subpaths/fl-framework.datatable.ts";
        default:
            throw new Error(`Unknown subpath entry: ${subpathName}`);
    }
}

const BUNDLE_BASE_NAMES = ["fl-framework", "mvvm", "protobuf", "profiler", "hot-update", "minigame", "datatable", "full"];

const PROTOBUF_INQUIRE_SHIM_PATH = path.join(process.cwd(), "scripts", "rollup-shims", "protobufjs-inquire-noeval.js");
const PROTOBUF_CODEGEN_SHIM_PATH = path.join(process.cwd(), "scripts", "rollup-shims", "protobufjs-codegen-noeval.js");
const ALL_PROFILE_NAMES = Object.keys(ENTRY_FILE_MAP);
const BASE_TSCONFIG_PATH = path.join(process.cwd(), "tsconfig.json");
const BASE_TSCONFIG = JSON.parse(fs.readFileSync(BASE_TSCONFIG_PATH, "utf8"));

const UNUSED_LEGACY_LIB_DTS = [
    "./lib/entitas.d.ts",
    "./lib/FLFight.d.ts",
    "./lib/FLTable.d.ts",
    "./lib/Javascript-state-machine.d.ts"
];

const PROFILE_SCOPE_MAP = {
    core: {
        include: [
            "./src/**/*",
            "./adapter/common/**/*",
            "./adapter/minigame/**/*"
        ],
        exclude: [
            "./adapter/cocos/**/*",
            "./adapter/unity/**/*",
            "./adapter/godot/**/*",
            "./src/fl-framework.ts",
            "./src/entries/fl-framework.cocos.ts",
            "./src/entries/fl-framework.unity.ts",
            "./src/entries/fl-framework.godot.ts",
            "./src/entries/fl-framework.all.ts",
            "./src/entries/subpaths/fl-framework.hot-update.cocos.ts",
            "./src/entries/subpaths/fl-framework.hot-update.godot.ts",
            "./src/entries/subpaths/fl-framework.hot-update.unity.ts",
            "./src/entries/subpaths/fl-framework.hot-update.all.ts",
            ...UNUSED_LEGACY_LIB_DTS
        ]
    },
    cocos: {
        include: [
            "./src/**/*",
            "./adapter/common/**/*",
            "./adapter/cocos/**/*",
            "./adapter/minigame/**/*",
            "./lib/cc.d.ts",
            "./lib/cc.env.d.ts"
        ],
        exclude: [
            "./adapter/unity/**/*",
            "./adapter/godot/**/*",
            "./src/entries/fl-framework.core.ts",
            "./src/entries/fl-framework.unity.ts",
            "./src/entries/fl-framework.godot.ts",
            "./src/entries/fl-framework.all.ts",
            "./src/entries/subpaths/fl-framework.hot-update.core.ts",
            "./src/entries/subpaths/fl-framework.hot-update.godot.ts",
            "./src/entries/subpaths/fl-framework.hot-update.unity.ts",
            "./src/entries/subpaths/fl-framework.hot-update.all.ts",
            ...UNUSED_LEGACY_LIB_DTS
        ]
    },
    unity: {
        include: [
            "./src/**/*",
            "./adapter/common/**/*",
            "./adapter/unity/**/*",
            "./adapter/minigame/**/*"
        ],
        exclude: [
            "./adapter/cocos/**/*",
            "./adapter/godot/**/*",
            "./src/fl-framework.ts",
            "./src/entries/fl-framework.core.ts",
            "./src/entries/fl-framework.cocos.ts",
            "./src/entries/fl-framework.godot.ts",
            "./src/entries/fl-framework.all.ts",
            "./src/entries/subpaths/fl-framework.hot-update.core.ts",
            "./src/entries/subpaths/fl-framework.hot-update.cocos.ts",
            "./src/entries/subpaths/fl-framework.hot-update.godot.ts",
            "./src/entries/subpaths/fl-framework.hot-update.all.ts",
            ...UNUSED_LEGACY_LIB_DTS
        ]
    },
    godot: {
        include: [
            "./src/**/*",
            "./adapter/common/**/*",
            "./adapter/godot/**/*",
            "./adapter/minigame/**/*"
        ],
        exclude: [
            "./adapter/cocos/**/*",
            "./adapter/unity/**/*",
            "./src/fl-framework.ts",
            "./src/entries/fl-framework.core.ts",
            "./src/entries/fl-framework.cocos.ts",
            "./src/entries/fl-framework.unity.ts",
            "./src/entries/fl-framework.all.ts",
            "./src/entries/subpaths/fl-framework.hot-update.core.ts",
            "./src/entries/subpaths/fl-framework.hot-update.cocos.ts",
            "./src/entries/subpaths/fl-framework.hot-update.unity.ts",
            "./src/entries/subpaths/fl-framework.hot-update.all.ts",
            ...UNUSED_LEGACY_LIB_DTS
        ]
    },
    all: {
        include: [
            "./src/**/*",
            "./adapter/common/**/*",
            "./adapter/cocos/**/*",
            "./adapter/unity/**/*",
            "./adapter/godot/**/*",
            "./adapter/minigame/**/*",
            "./lib/cc.d.ts",
            "./lib/cc.env.d.ts"
        ],
        exclude: [
            "./src/entries/subpaths/fl-framework.hot-update.core.ts",
            "./src/entries/subpaths/fl-framework.hot-update.cocos.ts",
            "./src/entries/subpaths/fl-framework.hot-update.godot.ts",
            "./src/entries/subpaths/fl-framework.hot-update.unity.ts",
            ...UNUSED_LEGACY_LIB_DTS
        ]
    }
};

const VIRTUAL_PEER_CORE_ID = "\0fl-peer:core";
const VIRTUAL_PEER_BASE_ID = "\0fl-peer:base";
const VIRTUAL_PEER_NET_ID = "\0fl-peer:net";
const VIRTUAL_PEER_DIAGNOSTICS_ID = "\0fl-peer:diagnostics";
const PEER_CORE_EXTERNAL_ID = "__FL_PEER_CORE__";

function resolveEntryFile() {
    const entryFile = ENTRY_FILE_MAP[FRAMEWORK_PROFILE];
    if (!entryFile) {
        throw new Error(`Unknown FRAMEWORK_PROFILE: ${FRAMEWORK_PROFILE}`);
    }

    return entryFile;
}

function resolveBuildJsEntry() {
    return path.join("build", resolveEntryFile().replace(/\.ts$/, ".js"));
}

function resolveSubpathBuildJsEntry(subpathName) {
    const entryFile = resolveSubpathEntryFile(subpathName);
    return path.join("build", entryFile.replace(/\.ts$/, ".js"));
}

function resolveRootDistDir() {
    return "dist";
}

function resolveProfileDistDir() {
    return path.join("dist", "profiles", FRAMEWORK_PROFILE);
}

function resolveRootDistRuntimeDir() {
    return path.join(resolveRootDistDir(), "runtime");
}

function resolveRootDistTypesDir() {
    return path.join(resolveRootDistDir(), "types");
}

function resolveProfileDistTypesDir() {
    return path.join(resolveProfileDistDir(), "types");
}

function toPosixPath(filePath) {
    return filePath.replace(/\\/g, "/");
}

function removeDirectory(targetDir) {
    if (fs.existsSync(targetDir)) {
        fs.rmSync(targetDir, { recursive: true, force: true });
    }
}

function copyDirectoryRecursive(sourceDir, targetDir) {
    if (!fs.existsSync(sourceDir)) {
        return;
    }
    ensureDirectory(targetDir);
    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
        const srcPath = path.join(sourceDir, entry.name);
        const dstPath = path.join(targetDir, entry.name);
        if (entry.isDirectory()) {
            copyDirectoryRecursive(srcPath, dstPath);
        } else {
            fs.copyFileSync(srcPath, dstPath);
        }
    }
}

function getProfileScopedCompilerOptions(overrides = {}) {
    return {
        ...BASE_TSCONFIG.compilerOptions,
        ...overrides
    };
}

function createTemporaryTsConfig(fileName, config) {
    const tempConfigPath = path.join(process.cwd(), fileName);
    fs.writeFileSync(tempConfigPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
    return tempConfigPath;
}

function getProfileScopeConfig() {
    const scopeConfig = PROFILE_SCOPE_MAP[FRAMEWORK_PROFILE];
    if (!scopeConfig) {
        throw new Error(`Missing profile scope config for ${FRAMEWORK_PROFILE}`);
    }

    return scopeConfig;
}

function runTypeScriptProject(tempConfigPath, errorLabel) {
    return new Promise((resolve, reject) => {
        const tscBin = path.join(process.cwd(), "node_modules", "typescript", "bin", "tsc");
        const child = spawn(process.execPath, [tscBin, "-p", tempConfigPath], {
            stdio: "inherit",
            cwd: process.cwd(),
            shell: false
        });

        const cleanup = () => {
            removeFileIfExists(tempConfigPath);
        };

        child.on("exit", code => {
            cleanup();

            if (code === 0) {
                resolve();
                return;
            }

            reject(new Error(`${errorLabel} exited with code ${code}`));
        });

        child.on("error", error => {
            cleanup();
            reject(error);
        });
    });
}

function removeNonCurrentProfileArtifacts() {
    for (const profileName of ALL_PROFILE_NAMES) {
        if (profileName === FRAMEWORK_PROFILE) {
            continue;
        }

        removeDirectory(path.join("dist", "profiles", profileName));
    }

    removeFileIfExists(path.join("dist", "profiles", "manifest.json"));
}

function ensureDirectory(targetDir) {
    fs.mkdirSync(targetDir, { recursive: true });
}

function copyFileToDirectory(sourceFilePath, targetDir) {
    ensureDirectory(targetDir);
    fs.copyFileSync(sourceFilePath, path.join(targetDir, path.basename(sourceFilePath)));
}

/**
 * 彻底剥离 `protobufjs` 动态代码生成（`@protobufjs/codegen` 与 `encoder/decoder/verifier/converter`），
 * 统一走零 `Function()` / 零 `eval()` 的 `installProtobufReflectionRuntime` 纯反射路径。
 */
function protobufjsZeroDynamicCodegenPlugin() {
    const codegenModules = new Set([
        "encoder",
        "decoder",
        "verifier",
        "converter",
        "./encoder",
        "./decoder",
        "./verifier",
        "./converter"
    ]);

    return {
        name: "protobufjs-zero-dynamic-codegen",
        resolveId(source, importer) {
            if (source === "@protobufjs/inquire") {
                return PROTOBUF_INQUIRE_SHIM_PATH;
            }
            if (source === "@protobufjs/codegen") {
                return PROTOBUF_CODEGEN_SHIM_PATH;
            }
            if (importer && toPosixPath(importer).includes("/node_modules/protobufjs/src/") && codegenModules.has(source)) {
                return PROTOBUF_CODEGEN_SHIM_PATH;
            }

            return null;
        }
    };
}

/**
 * 为 TS 编译出的 `enum` IIFE 与 `Object.freeze` 自动注入 `/*#__PURE__* /` 标记，消除无副作用顶层调用对摇树的阻碍。
 */
function pureTreeShakeAnnotationPlugin() {
    return {
        name: "fl-pure-treeshake-annotations",
        transform(code, id) {
            if (id.includes("node_modules")) {
                return null;
            }
            let transformed = code
                .replace(
                    /(^|\n)(\s*)\(function\s*\(([A-Za-z0-9_$]+)\)\s*\{/g,
                    "$1$2/*#__PURE__*/ (function ($3) {"
                )
                .replace(
                    /(?<!\/\*#__PURE__\*\/\s*)Object\.freeze\(/g,
                    "/*#__PURE__*/ Object.freeze("
                );

            if (transformed === code) {
                return null;
            }
            return {
                code: transformed,
                map: null
            };
        }
    };
}

/**
 * 将子路径扩展对核心单例/基类的引用桥接到同目录的 `./fl-framework.mjs`，
 * 确保小游戏主包与分包共享同一份 `FLFrameworkLaunch` 单例且无核心代码重复。
 */
function leanCorePeerBridgePlugin() {
    const buildSrcRoot = toPosixPath(path.resolve(process.cwd(), "build", "src")) + "/";

    return {
        name: "fl-lean-core-peer-bridge",
        resolveId(source, importer) {
            if (!importer || importer.startsWith("\0")) {
                return null;
            }
            if (!source.startsWith(".")) {
                return null;
            }

            const resolved = toPosixPath(path.resolve(path.dirname(importer), source));
            const normalized = resolved.endsWith(".js") ? resolved : `${resolved}.js`;
            if (!normalized.startsWith(buildSrcRoot)) {
                return null;
            }

            const rel = normalized.slice(buildSrcRoot.length);
            if (rel === "fl-framework-core.js") {
                return VIRTUAL_PEER_CORE_ID;
            }
            if (rel.startsWith("base/") || rel === "util/utf8-codec.js") {
                return VIRTUAL_PEER_BASE_ID;
            }
            if (rel.startsWith("network/") && !rel.startsWith("network/extensions/protobuf/")) {
                return VIRTUAL_PEER_NET_ID;
            }
            if (
                rel === "diagnostics/runtime-diagnostics-module.js"
                || rel === "diagnostics/runtime-memory-sampler.js"
                || rel === "diagnostics/runtime-diagnostics-types.js"
            ) {
                return VIRTUAL_PEER_DIAGNOSTICS_ID;
            }

            return null;
        },
        load(id) {
            if (id === VIRTUAL_PEER_CORE_ID) {
                return `export * from "${PEER_CORE_EXTERNAL_ID}";`;
            }

            if (id === VIRTUAL_PEER_BASE_ID) {
                return [
                    `export {`,
                    `    FLFrameworkLaunch,`,
                    `    FLFrameworkModule,`,
                    `    FLLogger,`,
                    `    FLLogLevel,`,
                    `    FlFrameworkException,`,
                    `    hasRuntimeProfilerTraceSinks,`,
                    `    addRuntimeProfilerTraceSink,`,
                    `    removeRuntimeProfilerTraceSink,`,
                    `    setDefaultRuntimeProfilerBootstrapResolver,`,
                    `    getDefaultRuntimeProfilerBootstrapResolver,`,
                    `    resolveBootstrappedRuntimeProfiler,`,
                    `    recordRuntimeProfilerTimelineEvent,`,
                    `    upsertRuntimeProfilerResourceAttribution,`,
                    `    removeRuntimeProfilerResourceAttribution,`,
                    `    encodeUtf8,`,
                    `    decodeUtf8,`,
                    `    utf8ByteLength`,
                    `} from "${PEER_CORE_EXTERNAL_ID}";`
                ].join("\n");
            }

            if (id === VIRTUAL_PEER_NET_ID) {
                return [
                    `import { net } from "${PEER_CORE_EXTERNAL_ID}";`,
                    `export const BaseNetworkChannelHelper = net.adapter.BaseNetworkChannelHelper;`,
                    `export const BaseMessageReceiveBodyHandler = net.adapter.BaseMessageReceiveBodyHandler;`,
                    `export const BaseMessageReceiveHeaderHandler = net.adapter.BaseMessageReceiveHeaderHandler;`,
                    `export const BaseMessageSendHandler = net.adapter.BaseMessageSendHandler;`,
                    `export const NetRequestObject = net.NetRequestObject;`,
                    `export const NetResponseObject = net.NetResponseObject;`,
                    `export const NetSendStream = net.NetSendStream;`,
                    `export const NetDataType = net.NetDataType;`,
                    `export const NetMessageType = net.NetMessageType;`
                ].join("\n");
            }

            if (id === VIRTUAL_PEER_DIAGNOSTICS_ID) {
                return [
                    `import { RuntimeDiagnosticsModule, diagnostics } from "${PEER_CORE_EXTERNAL_ID}";`,
                    `export { RuntimeDiagnosticsModule };`,
                    `export const captureRuntimeMemorySnapshot = diagnostics.captureRuntimeMemorySnapshot;`
                ].join("\n");
            }

            return null;
        }
    };
}

function resolveAmbientModuleSpecifier(moduleId, specifier) {
    if (!specifier.startsWith(".")) {
        return specifier;
    }

    return path.posix
        .normalize(path.posix.join(path.posix.dirname(moduleId), specifier))
        .replace(/^\.\//, "");
}

function normalizeBundledDeclarationImports(content) {
    let currentModuleId = null;

    return content
        .split(/\r?\n/)
        .map(line => {
            const moduleMatch = /^declare module "([^"]+)" \{/.exec(line);
            if (moduleMatch) {
                currentModuleId = moduleMatch[1];
                return line;
            }

            if (currentModuleId && line === "}") {
                currentModuleId = null;
                return line;
            }

            if (!currentModuleId) {
                return line;
            }

            return line
                .replace(/\b(from\s+)(["'])(\.[^"']+)(\2)/g, (_match, prefix, quote, specifier, suffix) => {
                    return `${prefix}${quote}${resolveAmbientModuleSpecifier(currentModuleId, specifier)}${suffix}`;
                })
                .replace(/(\bimport\(\s*)(["'])(\.[^"']+)(\2\s*\))/g, (_match, prefix, quote, specifier, suffix) => {
                    return `${prefix}${quote}${resolveAmbientModuleSpecifier(currentModuleId, specifier)}${suffix}`;
                })
                .replace(/(\brequire\(\s*)(["'])(\.[^"']+)(\2\s*\))/g, (_match, prefix, quote, specifier, suffix) => {
                    return `${prefix}${quote}${resolveAmbientModuleSpecifier(currentModuleId, specifier)}${suffix}`;
                });
        })
        .join("\n");
}

function createBundledDeclarationShims(content) {
    const shims = [];

    if (
        /["']src\/mvvm\/mobx\/mobx["']/.test(content) &&
        !content.includes("declare module \"src/mvvm/mobx/mobx\"")
    ) {
        shims.push([
            `declare module "src/mvvm/mobx/mobx" {`,
            `    export type Lambda = () => void;`,
            `    export type IReactionDisposer = () => void;`,
            `    export class ObservableMap<K = any, V = any> extends Map<K, V> {}`,
            `    export class ObservableSet<T = any> extends Set<T> {}`,
            `    export const observable: any;`,
            `    export const action: any;`,
            `    export const computed: any;`,
            `    export const makeObservable: any;`,
            `    export const autorun: any;`,
            `    export const runInAction: any;`,
            `    export const isObservable: any;`,
            `    export const reaction: any;`,
            `    export const observe: any;`,
            `    export const isComputed: any;`,
            `    export const isAction: any;`,
            `    export const toJS: any;`,
            `}`,
            ``
        ].join("\n"));
    }

    if (
        /["']protobufjs\/light["']/.test(content) &&
        !content.includes("declare module \"protobufjs/light\"")
    ) {
        shims.push([
            `declare module "protobufjs/light" {`,
            `    export * from "protobufjs";`,
            `}`,
            ``
        ].join("\n"));
    }

    if (shims.length === 0) {
        return content;
    }

    return [content.trimEnd(), "", ...shims].join("\n");
}

function createBundledDeclarations(entryFile, profileDistDir) {
    const internalTargetFilePath = path.join(profileDistDir, "fl-framework.internal.d.ts");
    const targetFilePath = path.join(profileDistDir, "fl-framework.d.ts");
    const profileScope = getProfileScopeConfig();
    const tempConfigPath = createTemporaryTsConfig(
        `tsconfig.temp.${FRAMEWORK_PROFILE}.dts.json`,
        {
            compilerOptions: getProfileScopedCompilerOptions({
                declaration: true,
                emitDeclarationOnly: true,
                noEmit: false,
                allowJs: false,
                outFile: toPosixPath(path.relative(process.cwd(), internalTargetFilePath)),
                module: "system",
                rootDir: ".",
                outDir: "./build-dts-temp"
            }),
            include: profileScope.include,
            exclude: [...(BASE_TSCONFIG.exclude || []), ...profileScope.exclude]
        }
    );

    return new Promise((resolve, reject) => {
        const cleanup = () => {
            removeFileIfExists(tempConfigPath);
            removeDirectory(path.join(process.cwd(), "build-dts-temp"));
        };

        runTypeScriptProject(tempConfigPath, "tsc declaration bundle")
            .then(() => {
                try {
                    const entryModuleId = toPosixPath(entryFile.replace(/\.ts$/, ""));
                    const mvvmModuleId = "src/entries/subpaths/fl-framework.mvvm";
                    const protobufModuleId = "src/entries/subpaths/fl-framework.protobuf";
                    const profilerModuleId = "src/entries/subpaths/fl-framework.profiler";
                    const hotUpdateModuleId = toPosixPath(resolveSubpathEntryFile("hot-update").replace(/\.ts$/, ""));
                    const minigameModuleId = "src/entries/subpaths/fl-framework.minigame";
                    const datatableModuleId = "src/entries/subpaths/fl-framework.datatable";

                    const bundledDeclaration = createBundledDeclarationShims(
                        normalizeBundledDeclarationImports(fs.readFileSync(internalTargetFilePath, "utf8"))
                    );
                    const wrappedInternalDeclaration = [
                        bundledDeclaration.trimEnd(),
                        "",
                        `declare module "fl-framework" {`,
                        `    export * from "${entryModuleId}";`,
                        `}`,
                        `declare module "fl-framework/mvvm" {`,
                        `    export * from "${mvvmModuleId}";`,
                        `}`,
                        `declare module "fl-framework/protobuf" {`,
                        `    export * from "${protobufModuleId}";`,
                        `}`,
                        `declare module "fl-framework/profiler" {`,
                        `    export * from "${profilerModuleId}";`,
                        `}`,
                        `declare module "fl-framework/hot-update" {`,
                        `    export * from "${hotUpdateModuleId}";`,
                        `}`,
                        `declare module "fl-framework/minigame" {`,
                        `    export * from "${minigameModuleId}";`,
                        `}`,
                        `declare module "fl-framework/datatable" {`,
                        `    export * from "${datatableModuleId}";`,
                        `}`,
                        `declare module "fl-framework/full" {`,
                        `    export * from "${entryModuleId}";`,
                        `    export * as mvvm from "${mvvmModuleId}";`,
                        `    export * as protobuf from "${protobufModuleId}";`,
                        `    export * as minigame from "${minigameModuleId}";`,
                        `    export * as datatable from "${datatableModuleId}";`,
                        `    export * from "${profilerModuleId}";`,
                        `    export * from "${hotUpdateModuleId}";`,
                        `}`,
                        ""
                    ].join("\n");

                    fs.writeFileSync(internalTargetFilePath, wrappedInternalDeclaration, "utf8");

                    const rootModuleDts = [
                        `/// <reference path="./fl-framework.internal.d.ts" />`,
                        `export * from "${entryModuleId}";`,
                        ""
                    ].join("\n");
                    fs.writeFileSync(targetFilePath, rootModuleDts, "utf8");

                    const subpathDtsMap = {
                        mvvm: [
                            `/// <reference path="./fl-framework.internal.d.ts" />`,
                            `export * from "${mvvmModuleId}";`,
                            ""
                        ].join("\n"),
                        protobuf: [
                            `/// <reference path="./fl-framework.internal.d.ts" />`,
                            `export * from "${protobufModuleId}";`,
                            ""
                        ].join("\n"),
                        profiler: [
                            `/// <reference path="./fl-framework.internal.d.ts" />`,
                            `export * from "${profilerModuleId}";`,
                            ""
                        ].join("\n"),
                        "hot-update": [
                            `/// <reference path="./fl-framework.internal.d.ts" />`,
                            `export * from "${hotUpdateModuleId}";`,
                            ""
                        ].join("\n"),
                        minigame: [
                            `/// <reference path="./fl-framework.internal.d.ts" />`,
                            `export * from "${minigameModuleId}";`,
                            ""
                        ].join("\n"),
                        datatable: [
                            `/// <reference path="./fl-framework.internal.d.ts" />`,
                            `export * from "${datatableModuleId}";`,
                            ""
                        ].join("\n"),
                        full: [
                            `/// <reference path="./fl-framework.internal.d.ts" />`,
                            `export * from "${entryModuleId}";`,
                            `export * as mvvm from "${mvvmModuleId}";`,
                            `export * as protobuf from "${protobufModuleId}";`,
                            `export * as minigame from "${minigameModuleId}";`,
                            `export * as datatable from "${datatableModuleId}";`,
                            `export * from "${profilerModuleId}";`,
                            `export * from "${hotUpdateModuleId}";`,
                            ""
                        ].join("\n")
                    };

                    for (const [subpathName, dtsContent] of Object.entries(subpathDtsMap)) {
                        fs.writeFileSync(path.join(profileDistDir, `${subpathName}.d.ts`), dtsContent, "utf8");
                    }

                    cleanup();
                    resolve();
                } catch (error) {
                    cleanup();
                    reject(error);
                }
            })
            .catch(error => {
                cleanup();
                reject(error);
            });
    });
}

function syncProfileArtifactsToRootDist() {
    const profileDistDir = resolveProfileDistDir();
    const rootDistDir = resolveRootDistDir();

    ensureDirectory(rootDistDir);
    removeDirectory(resolveRootDistTypesDir());
    removeDirectory(resolveRootDistRuntimeDir());
    removeDirectory(path.join(rootDistDir, "esm"));

    copyFileToDirectory(path.join(profileDistDir, "fl-framework.internal.d.ts"), rootDistDir);
    for (const baseName of BUNDLE_BASE_NAMES) {
        copyFileToDirectory(path.join(profileDistDir, `${baseName}.mjs`), rootDistDir);
        copyFileToDirectory(path.join(profileDistDir, `${baseName}.min.mjs`), rootDistDir);
        copyFileToDirectory(path.join(profileDistDir, `${baseName}.d.ts`), rootDistDir);
    }
    copyDirectoryRecursive(path.join(profileDistDir, "esm"), path.join(rootDistDir, "esm"));
}

function removeFileIfExists(filePath) {
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
}

const onwarn = warning => {
    if (warning.code === "CIRCULAR_DEPENDENCY") {
        return;
    }

    console.warn(`(!) ${warning.message}`);
};

gulp.task("buildJs", () => {
    removeDirectory("./build");
    const profileScope = getProfileScopeConfig();
    const tempConfigPath = createTemporaryTsConfig(
        `tsconfig.temp.${FRAMEWORK_PROFILE}.build.json`,
        {
            compilerOptions: getProfileScopedCompilerOptions({
                declaration: false,
                emitDeclarationOnly: false,
                noEmit: false,
                outDir: "build"
            }),
            include: profileScope.include,
            exclude: [...(BASE_TSCONFIG.exclude || []), ...profileScope.exclude]
        }
    );

    return runTypeScriptProject(tempConfigPath, "tsc");
});

gulp.task("cleanLegacyArtifacts", function (done) {
    const legacyFiles = [
        "dist/flframework.mjs",
        "dist/flframework.min.mjs",
        "dist/fl-framework.js",
        "dist/fl-framework.js.map",
        "dist/fl-framework.internal.d.ts"
    ];
    for (const baseName of BUNDLE_BASE_NAMES) {
        legacyFiles.push(
            path.join(resolveRootDistDir(), `${baseName}.mjs`),
            path.join(resolveRootDistDir(), `${baseName}.min.mjs`),
            path.join(resolveRootDistDir(), `${baseName}.d.ts`)
        );
    }

    for (const file of legacyFiles) {
        removeFileIfExists(file);
    }

    removeDirectory(resolveRootDistTypesDir());
    removeDirectory(resolveRootDistRuntimeDir());
    removeDirectory(path.join(resolveRootDistDir(), "esm"));
    removeDirectory(path.join(resolveRootDistDir(), "src"));
    removeDirectory(path.join(resolveRootDistDir(), "adapter"));
    removeDirectory(path.join(resolveRootDistDir(), "mvvm"));
    removeDirectory(resolveProfileDistDir());

    if (!IS_RELEASE_PROFILE_BUILD) {
        removeNonCurrentProfileArtifacts();
    }

    done();
});

gulp.task("rollup", async function () {
    const distDir = resolveProfileDistDir();
    ensureDirectory(distDir);

    // 1a. 精简核心 + 对应引擎适配器单文件主包（兼容 Cocos import-map 与裸加载）
    const coreBundle = await rollup.rollup({
        input: resolveBuildJsEntry(),
        external: ["cc", "cc/env", "godot", "godot-jsb"],
        plugins: [
            pureTreeShakeAnnotationPlugin(),
            protobufjsZeroDynamicCodegenPlugin(),
            nodeResolve({
                preferBuiltins: false
            }),
            commonjs()
        ],
        onwarn
    });

    await coreBundle.write({
        file: path.join(distDir, "fl-framework.mjs"),
        format: "esm",
        extend: true,
        name: "flui"
    });

    // 1b. 模块化 ESM 树（preserveModules: true），供 Vite / Rollup / Webpack / esbuild 打包器实现细粒度按需摇树
    await coreBundle.write({
        dir: path.join(distDir, "esm"),
        format: "esm",
        preserveModules: true,
        preserveModulesRoot: "build",
        entryFileNames: "[name].mjs"
    });
    await coreBundle.close();

    // 2. 按需扩展子路径包（共享 ./fl-framework.mjs 单例，零核心重复）
    for (const subpathName of SUBPATH_NAMES) {
        const subBundle = await rollup.rollup({
            input: resolveSubpathBuildJsEntry(subpathName),
            external: ["cc", "cc/env", "godot", "godot-jsb", PEER_CORE_EXTERNAL_ID],
            plugins: [
                pureTreeShakeAnnotationPlugin(),
                leanCorePeerBridgePlugin(),
                protobufjsZeroDynamicCodegenPlugin(),
                nodeResolve({
                    preferBuiltins: false
                }),
                commonjs()
            ],
            onwarn
        });

        await subBundle.write({
            file: path.join(distDir, `${subpathName}.mjs`),
            format: "esm",
            paths: {
                [PEER_CORE_EXTERNAL_ID]: "./fl-framework.mjs"
            }
        });
        await subBundle.close();
    }

    // 3. 桌面端 / 传统单入口全量聚合包
    const fullEntryCode = [
        `import { enableRuntimeProfilerBootstrap } from "./profiler.mjs";`,
        `enableRuntimeProfilerBootstrap(true);`,
        `export * from "./fl-framework.mjs";`,
        `export * as mvvm from "./mvvm.mjs";`,
        `export * as protobuf from "./protobuf.mjs";`,
        `export * as minigame from "./minigame.mjs";`,
        `export * as datatable from "./datatable.mjs";`,
        `export * from "./profiler.mjs";`,
        `export * from "./hot-update.mjs";`,
        ""
    ].join("\n");
    fs.writeFileSync(path.join(distDir, "full.mjs"), fullEntryCode, "utf8");
});

gulp.task("uglify", async function () {
    const distDir = resolveProfileDistDir();

    for (const baseName of BUNDLE_BASE_NAMES) {
        const sourceFilePath = path.join(distDir, `${baseName}.mjs`);
        const targetFilePath = path.join(distDir, `${baseName}.min.mjs`);
        let sourceCode = fs.readFileSync(sourceFilePath, "utf8");

        if (baseName !== "fl-framework") {
            sourceCode = sourceCode.replace(
                /(from\s+["'])\.\/(fl-framework|mvvm|protobuf|profiler|hot-update|minigame|datatable)\.mjs(["'])/g,
                "$1./$2.min.mjs$3"
            );
        }

        const result = await terser.minify(sourceCode, {
            module: true
        });

        if (!result || typeof result.code !== "string") {
            throw new Error(`Terser minify result is invalid for ${baseName}.mjs.`);
        }

        fs.writeFileSync(targetFilePath, result.code, "utf8");
    }
});

gulp.task("checkNoEvalArtifacts", function () {
    return new Promise((resolve, reject) => {
        const checker = path.join(process.cwd(), "scripts", "check-no-eval-in-artifacts.js");
        const child = spawn(process.execPath, [checker, resolveProfileDistDir()], {
            stdio: "inherit",
            cwd: process.cwd(),
            shell: false
        });

        child.on("exit", code => {
            if (code === 0) {
                resolve();
                return;
            }

            reject(new Error(`check-no-eval-in-artifacts exited with code ${code}`));
        });

        child.on("error", reject);
    });
});

gulp.task("buildDts", async function () {
    const profileDistDir = resolveProfileDistDir();
    ensureDirectory(profileDistDir);
    removeDirectory(resolveProfileDistTypesDir());

    await createBundledDeclarations(resolveEntryFile(), profileDistDir);
    syncProfileArtifactsToRootDist();
});

gulp.task("docsApi", function () {
    if (IS_RELEASE_PROFILE_BUILD && FRAMEWORK_PROFILE !== "cocos") {
        return Promise.resolve();
    }
    return new Promise(function (resolve, reject) {
        const typedocRunner = path.join(process.cwd(), "scripts", "run-typedoc-api.js");
        const args = [
            typedocRunner,
            "--entryPoints", resolveEntryFile(),
            "--entryPoints", resolveSubpathEntryFile("mvvm"),
            "--entryPoints", resolveSubpathEntryFile("protobuf"),
            "--entryPoints", resolveSubpathEntryFile("profiler"),
            "--entryPoints", resolveSubpathEntryFile("hot-update"),
            "--entryPoints", resolveSubpathEntryFile("minigame"),
            "--entryPoints", resolveSubpathEntryFile("datatable")
        ];
        const child = spawn(process.execPath, args, {
            stdio: "inherit",
            cwd: process.cwd(),
            shell: false
        });

        child.on("exit", function (code) {
            if (code === 0) {
                resolve();
                return;
            }
            reject(new Error(`typedoc exited with code ${code}`));
        });

        child.on("error", reject);
    });
});

gulp.task("checkInterfaceJsDoc", function () {
    return new Promise(function (resolve, reject) {
        const child = spawn(process.execPath, ["scripts/check-interface-jsdoc.js"], {
            stdio: "inherit",
            cwd: process.cwd(),
            shell: false
        });

        child.on("exit", function (code) {
            if (code === 0) {
                resolve();
                return;
            }
            reject(new Error(`check-interface-jsdoc exited with code ${code}`));
        });

        child.on("error", reject);
    });
});

gulp.task("checkAdapterExports", function () {
    return new Promise(function (resolve, reject) {
        const child = spawn(process.execPath, ["scripts/check-adapter-exports.js"], {
            stdio: "inherit",
            cwd: process.cwd(),
            shell: false
        });

        child.on("exit", function (code) {
            if (code === 0) {
                resolve();
                return;
            }
            reject(new Error(`check-adapter-exports exited with code ${code}`));
        });

        child.on("error", reject);
    });
});

gulp.task("checkMojibake", function () {
    return new Promise(function (resolve, reject) {
        const child = spawn(process.execPath, ["scripts/check-mojibake.js"], {
            stdio: "inherit",
            cwd: process.cwd(),
            shell: false
        });

        child.on("exit", function (code) {
            if (code === 0) {
                resolve();
                return;
            }
            reject(new Error(`check-mojibake exited with code ${code}`));
        });

        child.on("error", reject);
    });
});

gulp.task("regressionTest", function () {
    if (IS_RELEASE_PROFILE_BUILD && FRAMEWORK_PROFILE !== "cocos") {
        return Promise.resolve();
    }
    return new Promise(function (resolve, reject) {
        const child = spawn(process.execPath, ["scripts/run-regression-tests.js"], {
            stdio: "inherit",
            cwd: process.cwd(),
            shell: false
        });

        child.on("exit", function (code) {
            if (code === 0) {
                resolve();
                return;
            }
            reject(new Error(`run-regression-tests exited with code ${code}`));
        });

        child.on("error", reject);
    });
});

gulp.task("build", gulp.series(
    "checkInterfaceJsDoc",
    "checkAdapterExports",
    "checkMojibake",
    "buildJs",
    "regressionTest",
    "cleanLegacyArtifacts",
    "rollup",
    "uglify",
    "checkNoEvalArtifacts",
    "buildDts",
    "docsApi"
));
