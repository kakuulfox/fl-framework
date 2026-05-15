/*
 * @Author: Feeling
 * @Date: 2024-07-17 20:58:53
 * @LastEditTime: 2025-04-23 20:02:19
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\gulpfile.js
 * @Description: 
 */
const gulp = require('gulp')
const rollup = require('rollup')
const { nodeResolve } = require('@rollup/plugin-node-resolve');
const commonjs = require('@rollup/plugin-commonjs');
const ts = require('gulp-typescript');
const terser = require('terser');
const fs = require('fs');
const tsProject = ts.createProject('tsconfig.json', {
    declaration: true
});
const { spawn } = require('child_process');
const path = require('path');

const FRAMEWORK_PROFILE = (process.env.FRAMEWORK_PROFILE || "cocos").toLowerCase();
const IS_RELEASE_PROFILE_BUILD = process.env.FRAMEWORK_RELEASE_BUILD === "true";
const ENTRY_FILE_MAP = {
    core: "src/entries/fl-framework.core.ts",
    cocos: "src/entries/fl-framework.cocos.ts",
    unity: "src/entries/fl-framework.unity.ts",
    godot: "src/entries/fl-framework.godot.ts",
    all: "src/entries/fl-framework.all.ts"
};
const PROTOBUF_INQUIRE_SHIM_PATH = path.join(process.cwd(), "scripts", "rollup-shims", "protobufjs-inquire-noeval.js");
const ALL_PROFILE_NAMES = Object.keys(ENTRY_FILE_MAP);
const BASE_TSCONFIG_PATH = path.join(process.cwd(), "tsconfig.json");
const BASE_TSCONFIG = JSON.parse(fs.readFileSync(BASE_TSCONFIG_PATH, "utf8"));
const PROFILE_SCOPE_MAP = {
    core: {
        include: [
            "./src/**/*",
            "./adapter/common/**/*",
            "./lib/**/*"
        ],
        exclude: [
            "./adapter/cocos/**/*",
            "./adapter/unity/**/*",
            "./adapter/godot/**/*",
            "./src/entries/fl-framework.cocos.ts",
            "./src/entries/fl-framework.unity.ts",
            "./src/entries/fl-framework.godot.ts",
            "./src/entries/fl-framework.all.ts"
        ]
    },
    cocos: {
        include: [
            "./src/**/*",
            "./adapter/common/**/*",
            "./adapter/cocos/**/*",
            "./lib/**/*"
        ],
        exclude: [
            "./adapter/unity/**/*",
            "./adapter/godot/**/*",
            "./src/entries/fl-framework.core.ts",
            "./src/entries/fl-framework.unity.ts",
            "./src/entries/fl-framework.godot.ts",
            "./src/entries/fl-framework.all.ts"
        ]
    },
    unity: {
        include: [
            "./src/**/*",
            "./adapter/common/**/*",
            "./adapter/unity/**/*",
            "./lib/**/*"
        ],
        exclude: [
            "./adapter/cocos/**/*",
            "./adapter/godot/**/*",
            "./src/entries/fl-framework.core.ts",
            "./src/entries/fl-framework.cocos.ts",
            "./src/entries/fl-framework.godot.ts",
            "./src/entries/fl-framework.all.ts"
        ]
    },
    godot: {
        include: [
            "./src/**/*",
            "./adapter/common/**/*",
            "./adapter/godot/**/*",
            "./lib/**/*"
        ],
        exclude: [
            "./adapter/cocos/**/*",
            "./adapter/unity/**/*",
            "./src/entries/fl-framework.core.ts",
            "./src/entries/fl-framework.cocos.ts",
            "./src/entries/fl-framework.unity.ts",
            "./src/entries/fl-framework.all.ts"
        ]
    },
    all: {
        include: [
            "./src/**/*",
            "./adapter/common/**/*",
            "./adapter/cocos/**/*",
            "./adapter/unity/**/*",
            "./adapter/godot/**/*",
            "./lib/**/*"
        ],
        exclude: []
    }
};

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

function resolveBuildDtsEntry() {
    return path.join("build", resolveEntryFile().replace(/\.ts$/, ".d.ts"));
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

function resolveProfileDistRuntimeDir() {
    return path.join(resolveProfileDistDir(), "runtime");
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

function copyDirectoryRecursive(sourceDir, targetDir) {
    if (!fs.existsSync(sourceDir)) {
        return;
    }

    const stat = fs.statSync(sourceDir);
    if (!stat.isDirectory()) {
        return;
    }

    ensureDirectory(targetDir);

    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
        if (entry.name === "dist") {
            continue;
        }

        const sourcePath = path.join(sourceDir, entry.name);
        const targetPath = path.join(targetDir, entry.name);

        if (entry.isDirectory()) {
            copyDirectoryRecursive(sourcePath, targetPath);
            continue;
        }

        if (!entry.name.endsWith(".d.ts")) {
            continue;
        }

        fs.copyFileSync(sourcePath, targetPath);
    }
}

function protobufjsNoEvalInquirePlugin() {
    return {
        name: "protobufjs-no-eval-inquire",
        resolveId(source) {
            if (source === "@protobufjs/inquire") {
                return PROTOBUF_INQUIRE_SHIM_PATH;
            }

            return null;
        }
    };
}

function copyDirectoryRecursiveAll(sourceDir, targetDir) {
    if (!fs.existsSync(sourceDir)) {
        return;
    }

    const stat = fs.statSync(sourceDir);
    if (!stat.isDirectory()) {
        return;
    }

    ensureDirectory(targetDir);

    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
        const sourcePath = path.join(sourceDir, entry.name);
        const targetPath = path.join(targetDir, entry.name);

        if (entry.isDirectory()) {
            copyDirectoryRecursiveAll(sourcePath, targetPath);
            continue;
        }

        fs.copyFileSync(sourcePath, targetPath);
    }
}

function createDistRootDeclaration(targetDir) {
    const entryDeclaration = toPosixPath(resolveEntryFile().replace(/^src\//, "./types/src/").replace(/\.ts$/, ""));
    const content = [
        "// Auto-generated by gulp build. Do not edit manually.",
        `export * from "${entryDeclaration}";`,
        ""
    ].join("\n");

    ensureDirectory(targetDir);
    fs.writeFileSync(path.join(targetDir, "fl-framework.d.ts"), content, "utf8");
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
        // The vendored MobX runtime ships as JS plus .d.ts. The declaration
        // bundle consumes the .d.ts during type-checking but does not emit it.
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
        /["']godot["']/.test(content) &&
        !content.includes("declare module \"godot\"")
    ) {
        const godotTypesPath = path.join(process.cwd(), "adapter", "godot", "types", "godot.d.ts");
        if (fs.existsSync(godotTypesPath)) {
            shims.push(fs.readFileSync(godotTypesPath, "utf8").trimEnd() + "\n");
        }
    }

    if (shims.length === 0) {
        return content;
    }

    return [content.trimEnd(), "", ...shims].join("\n");
}

function createBundledDeclaration(entryFile, targetFilePath) {
    const profileScope = getProfileScopeConfig();
    const tempConfigPath = createTemporaryTsConfig(
        `tsconfig.temp.${FRAMEWORK_PROFILE}.dts.json`,
        {
            compilerOptions: getProfileScopedCompilerOptions({
                declaration: true,
                emitDeclarationOnly: true,
                allowJs: false,
                outFile: toPosixPath(path.relative(process.cwd(), targetFilePath)),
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
                    const bundledDeclaration = createBundledDeclarationShims(
                        normalizeBundledDeclarationImports(fs.readFileSync(targetFilePath, "utf8"))
                    );
                    const wrappedDeclaration = [
                        bundledDeclaration.trimEnd(),
                        "",
                        `declare module "fl-framework" {`,
                        `    export * from "${entryModuleId}";`,
                        `}`,
                        ""
                    ].join("\n");

                    fs.writeFileSync(targetFilePath, wrappedDeclaration, "utf8");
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

    copyFileToDirectory(path.join(profileDistDir, "fl-framework.mjs"), rootDistDir);
    copyFileToDirectory(path.join(profileDistDir, "fl-framework.min.mjs"), rootDistDir);
    copyFileToDirectory(path.join(profileDistDir, "fl-framework.d.ts"), rootDistDir);
}

function removeFileIfExists(filePath) {
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
}

const onwarn = warning => {
    // Silence circular dependency warning for moment package
    if (warning.code === 'CIRCULAR_DEPENDENCY')
        return

    console.warn(`(!) ${warning.message}`)
}

gulp.task('buildJs', () => {
    removeDirectory("./build");
    const profileScope = getProfileScopeConfig();
    const tempConfigPath = createTemporaryTsConfig(
        `tsconfig.temp.${FRAMEWORK_PROFILE}.build.json`,
        {
            compilerOptions: getProfileScopedCompilerOptions({
                declaration: false,
                emitDeclarationOnly: false,
                outDir: "build"
            }),
            include: profileScope.include,
            exclude: [...(BASE_TSCONFIG.exclude || []), ...profileScope.exclude]
        }
    );

    return runTypeScriptProject(tempConfigPath, "tsc");
})

gulp.task("cleanLegacyArtifacts", function (done) {
    const legacyFiles = [
        "dist/flframework.mjs",
        "dist/flframework.min.mjs",
        "dist/fl-framework.js",
        "dist/fl-framework.js.map",
        path.join(resolveRootDistDir(), "fl-framework.mjs"),
        path.join(resolveRootDistDir(), "fl-framework.min.mjs"),
        path.join(resolveRootDistDir(), "fl-framework.d.ts")
    ];

    for (const file of legacyFiles) {
        removeFileIfExists(file);
    }

    removeDirectory(resolveRootDistTypesDir());
    removeDirectory(resolveRootDistRuntimeDir());
    removeDirectory(resolveProfileDistDir());

    if (!IS_RELEASE_PROFILE_BUILD) {
        removeNonCurrentProfileArtifacts();
    }

    done();
});

gulp.task("rollup", async function () {
    ensureDirectory(resolveProfileDistDir());

    const bundle = await rollup.rollup({
        input: resolveBuildJsEntry(),
        external: ['cc', 'cc/env', 'godot', 'godot-jsb'],
        plugins: [
            protobufjsNoEvalInquirePlugin(),
            nodeResolve({
                preferBuiltins: false
            }),
            commonjs()
        ],
        onwarn
    });

    await bundle.write({
        file: path.join(resolveProfileDistDir(), 'fl-framework.mjs'),
        format: 'esm',
        extend: true,
        name: 'flui',
    });
});

gulp.task("uglify", function () {
    return new Promise(async function (resolve, reject) {
        try {
            const distDir = resolveProfileDistDir();
            const sourceFilePath = path.join(distDir, "fl-framework.mjs");
            const targetFilePath = path.join(distDir, "fl-framework.min.mjs");
            const sourceCode = fs.readFileSync(sourceFilePath, "utf8");
            const result = await terser.minify(sourceCode, {
                module: true
            });

            if (!result || typeof result.code !== "string") {
                throw new Error("Terser minify result is invalid.");
            }

            fs.writeFileSync(targetFilePath, result.code, "utf8");
            resolve();
        } catch (error) {
            reject(error);
        }
    });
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

gulp.task('buildDts', function () {
    return new Promise(async function (resolve, reject) {
        try {
            const profileDistDir = resolveProfileDistDir();
            ensureDirectory(profileDistDir);
            removeDirectory(resolveProfileDistTypesDir());

            await createBundledDeclaration(resolveEntryFile(), path.join(profileDistDir, "fl-framework.d.ts"));
            syncProfileArtifactsToRootDist();
            resolve();
        } catch (error) {
            reject(error);
        }
    });
});

gulp.task('docsApi', function () {
    return new Promise(function (resolve, reject) {
        const typedocRunner = path.join(process.cwd(), "scripts", "run-typedoc-api.js");
        const child = spawn(process.execPath, [typedocRunner, "--entryPoints", resolveEntryFile()], {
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

gulp.task('checkInterfaceJsDoc', function () {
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

gulp.task('checkAdapterExports', function () {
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

gulp.task('checkMojibake', function () {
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

gulp.task('regressionTest', function () {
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

gulp.task("copy", () => {
    return gulp.src([
        'dist/fl-framework.mjs',
        'dist/fl-framework.min.mjs',
        'dist/fl-framework.d.ts'
    ], { allowEmpty: true })
        .pipe(gulp.dest('../SmallMonster/assets/libs/fl-framework/'))
});

gulp.task("copy-cc", () => {
    return gulp.src([
        'dist/fl-framework.mjs',
        'dist/fl-framework.min.mjs',
        'dist/fl-framework.d.ts'
    ], { allowEmpty: true })
        .pipe(gulp.dest('../fl-framework-demo/assets/framework/lib/'))
});

gulp.task('build', gulp.series(
    'checkInterfaceJsDoc',
    'checkAdapterExports',
    'checkMojibake',
    'buildJs',
    'regressionTest',
    'cleanLegacyArtifacts',
    'rollup',
    'uglify',
    'checkNoEvalArtifacts',
    'buildDts',
    'docsApi',
    // "copy-cc",
    // "copy"
))
