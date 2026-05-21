#!/usr/bin/env node
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { execFileSync, spawn } = require("child_process");

const frameworkRoot = path.resolve(__dirname, "..");
const projectRoot = path.join(frameworkRoot, "examples", "cocos", "cocos-start-template");
const buildRoot = path.join(projectRoot, "build");
const validationRoot = path.join(buildRoot, "fl-hot-update-validation");
const reportsRoot = path.join(buildRoot, "fl-hot-update-validation-reports");
const simulatorWritableRoot = path.join(buildRoot, "fl-hot-update-validation-storage", "simulator-writable");
const windowsBuildPath = path.join(buildRoot, "fl-hot-update-windows");
const windowsBuildDataPath = path.join(windowsBuildPath, "windows", "data");
const windowsNativeProjectPath = path.join(windowsBuildPath, "windows", "proj");
const bootstrapConfigPath = path.join(projectRoot, "assets", "resources", "config", "template-bootstrap.json");
const assetLocalManifestPath = path.join(projectRoot, "assets", "project.manifest");
const assetLocalManifestMetaPath = `${assetLocalManifestPath}.meta`;
const packageLocalManifestUrl = "project.manifest";
const appId = "godmud-template";
const channel = "dev";
const bootSearchPathsMarker = "// FL_HOT_UPDATE_SEARCH_PATHS_BOOTSTRAP";
const bootSearchPathsEndMarker = "// FL_HOT_UPDATE_SEARCH_PATHS_BOOTSTRAP_END";
const bootSearchPathsScript = `${bootSearchPathsMarker}
if (!(function () {
    if (typeof window !== "object" || typeof window.jsb !== "object" || !jsb.fileUtils) {
        return false;
    }

    function normalizeStoredPaths(value) {
        if (!Array.isArray(value)) {
            return [];
        }

        return value.filter(function (item) {
            return typeof item === "string" && item.length > 0;
        });
    }

    function readJsonFile(filePath) {
        if (!jsb.fileUtils.isFileExist(filePath)) {
            return null;
        }

        try {
            return JSON.parse(jsb.fileUtils.getStringFromFile(filePath) || "null");
        } catch (error) {
            console.warn("[fl-framework][hot-update] parse boot search paths failed:", filePath, error);
            return null;
        }
    }

    function readBootSearchPathsFromStorage() {
        try {
            var rawValue = localStorage.getItem("HotUpdateSearchPaths");
            return rawValue ? normalizeStoredPaths(JSON.parse(rawValue)) : [];
        } catch (error) {
            console.warn("[fl-framework][hot-update] read HotUpdateSearchPaths failed:", error);
            return [];
        }
    }

    function readBootSearchPathsFromActiveState() {
        var writablePath = jsb.fileUtils.getWritablePath ? jsb.fileUtils.getWritablePath() : "";
        var activeStatePath = writablePath + "fl-framework-hot-update/${appId}/${channel}/active.json";
        var activeState = readJsonFile(activeStatePath);
        return normalizeStoredPaths(activeState && activeState.searchPaths);
    }

    function repairInterruptedUpdate(paths) {
        var fileList = [];
        var storagePath = paths[0] || "";
        var tempPath = storagePath + "_temp/";
        var baseOffset = tempPath.length;
        if (!storagePath || !jsb.fileUtils.isDirectoryExist(tempPath) || jsb.fileUtils.isFileExist(tempPath + "project.manifest.temp")) {
            return;
        }

        jsb.fileUtils.listFilesRecursively(tempPath, fileList);
        fileList.forEach(function (srcPath) {
            var relativePath = srcPath.substr(baseOffset);
            var dstPath = storagePath + relativePath;
            if (srcPath[srcPath.length - 1] === "/") {
                jsb.fileUtils.createDirectory(dstPath);
                return;
            }

            if (jsb.fileUtils.isFileExist(dstPath)) {
                jsb.fileUtils.removeFile(dstPath);
            }
            jsb.fileUtils.renameFile(srcPath, dstPath);
        });
        jsb.fileUtils.removeDirectory(tempPath);
    }

    function tryRunActiveMain(paths) {
        if (window.__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECTED__) {
            return false;
        }

        var storagePath = paths[0] || "";
        var activeMainPath = storagePath + "main.js";
        if (!storagePath || !jsb.fileUtils.isFileExist(activeMainPath)) {
            return false;
        }

        try {
            window.__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECTED__ = true;
            require(activeMainPath);
            return true;
        } catch (error) {
            window.__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECTED__ = false;
            console.error("[fl-framework][hot-update] run active main.js failed:", activeMainPath, error);
            return false;
        }
    }

    var paths = readBootSearchPathsFromStorage();
    if (paths.length === 0) {
        paths = readBootSearchPathsFromActiveState();
    }
    if (paths.length === 0) {
        return false;
    }

    jsb.fileUtils.setSearchPaths(paths);
    repairInterruptedUpdate(paths);
    return tryRunActiveMain(paths);
})()) {
`;
const bootSearchPathsEndScript = `${bootSearchPathsEndMarker}
}
`;

const localVersion = "1.1.0";
const defaultRemoteVersion = "1.1.2";
const suitePreloadVersion = "1.1.1";
const retryRemoteVersion = "1.1.3";
const probeName = "hot-update-probe.txt";
const unchangedName = "hot-update-unchanged.txt";
let activeFileBackups = null;
let restoringActiveBackups = false;

main().catch((error) => {
    restoreActiveBackups();
    console.error(`[cocos-native-hot-update] ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
});

process.once("exit", () => {
    restoreActiveBackups();
});
process.once("SIGINT", () => {
    restoreActiveBackups();
    process.exit(130);
});
process.once("SIGTERM", () => {
    restoreActiveBackups();
    process.exit(143);
});

async function main() {
    const rawArgs = process.argv.slice(2);
    if (rawArgs.includes("--simulator-only")) {
        const options = parseSimulatorOnlyArgs(rawArgs);
        assertFile(options.simulator, "Creator simulator executable");
        assertFile(path.join(windowsBuildDataPath, "main.js"), "generated Windows native data entry");
        ensureDirectory(options.writablePath);
        const server = await startServer(options.serverRoot, options.serverPort, {
            failFirstPaths: options.failFirstPaths
        });
        try {
            await runSimulatorAndReadReport(options.simulator, options.reportPath, options.writablePath, options.timeoutMs);
        } finally {
            await stopServer(server.instance);
        }
        return;
    }

    const options = parseArgs(rawArgs);
    if (options.suite) {
        await runSuite(options);
        return;
    }

    const scenario = resolveScenario(options.phase, {
        remoteVersion: options.remoteVersion,
        targetVersion: options.targetVersion
    });
    await runValidationPhase(options, scenario);
}

async function runSuite(options) {
    if (options.suite !== "full") {
        throw new Error(`Unsupported validation suite: ${options.suite}. Use full.`);
    }

    const suiteScenarios = [
        resolveScenario("up_to_date", {
            label: "up_to_date",
            remoteVersion: localVersion,
            targetVersion: localVersion
        }),
        resolveScenario("preload", {
            label: "preload_1_1_1",
            remoteVersion: suitePreloadVersion,
            targetVersion: suitePreloadVersion
        }),
        resolveScenario("activate_preloaded", {
            label: "activate_preloaded_1_1_1",
            remoteVersion: suitePreloadVersion,
            targetVersion: suitePreloadVersion,
            expectedActiveVersion: suitePreloadVersion
        }),
        resolveScenario("force_activate", {
            label: "force_activate_1_1_2",
            remoteVersion: defaultRemoteVersion,
            targetVersion: defaultRemoteVersion,
            expectedActiveVersion: defaultRemoteVersion,
            expectedPreviousVersion: suitePreloadVersion
        }),
        resolveScenario("rollback_to_version", {
            label: "rollback_to_version_1_1_1",
            targetVersion: suitePreloadVersion,
            expectedActiveVersion: suitePreloadVersion,
            expectedRolledBackFrom: defaultRemoteVersion
        }),
        resolveScenario("preload", {
            label: "preload_previous_chain_1_1_1",
            remoteVersion: suitePreloadVersion,
            resetBefore: true,
            targetVersion: suitePreloadVersion
        }),
        resolveScenario("activate_preloaded", {
            label: "activate_previous_chain_1_1_1",
            remoteVersion: suitePreloadVersion,
            targetVersion: suitePreloadVersion,
            expectedActiveVersion: suitePreloadVersion
        }),
        resolveScenario("force_activate", {
            label: "force_activate_previous_chain_1_1_2",
            remoteVersion: defaultRemoteVersion,
            targetVersion: defaultRemoteVersion,
            expectedActiveVersion: defaultRemoteVersion,
            expectedPreviousVersion: suitePreloadVersion
        }),
        resolveScenario("rollback_previous", {
            label: "rollback_previous_to_1_1_1",
            expectedActiveVersion: suitePreloadVersion,
            expectedRolledBackFrom: defaultRemoteVersion
        }),
        resolveScenario("preload", {
            label: "preload_embedded_chain_1_1_1",
            remoteVersion: suitePreloadVersion,
            resetBefore: true,
            targetVersion: suitePreloadVersion
        }),
        resolveScenario("activate_preloaded", {
            label: "activate_embedded_chain_1_1_1",
            remoteVersion: suitePreloadVersion,
            targetVersion: suitePreloadVersion,
            expectedActiveVersion: suitePreloadVersion
        }),
        resolveScenario("rollback_to_embedded", {
            label: "rollback_to_embedded",
            expectedRolledBackFrom: suitePreloadVersion
        }),
        resolveScenario("resume_retry", {
            label: "resume_retry_1_1_3",
            remoteVersion: retryRemoteVersion,
            resetBefore: true,
            targetVersion: retryRemoteVersion
        })
    ];

    cleanKnownHotUpdateStorageRoots();
    const fixedServerPort = await reserveAvailablePort();
    const results = [];
    for (let index = 0; index < suiteScenarios.length; index++) {
        const scenario = suiteScenarios[index];
        if (scenario.resetBefore) {
            cleanKnownHotUpdateStorageRoots();
        }
        const phaseOptions = {
            ...options,
            cleanBuild: options.cleanBuild && index === 0,
            fixedServerPort,
            resetStorage: false
        };
        console.log(`[cocos-native-hot-update] suite phase ${index + 1}/${suiteScenarios.length}: ${scenario.label}`);
        results.push(await runValidationPhase(phaseOptions, scenario));
    }

    const suiteReportPath = path.join(reportsRoot, "hot-update-suite.full.json");
    ensureDirectory(path.dirname(suiteReportPath));
    writeJson(suiteReportPath, {
        generatedAt: new Date().toISOString(),
        ok: true,
        phases: results.map((result) => ({
            executable: result.executable,
            label: result.scenario.label,
            reportPath: result.phaseReportPath,
            runtime: result.runtime,
            state: result.report.result.state,
            targetVersion: result.report.result.targetVersion
        }))
    });
    console.log(`[cocos-native-hot-update] full suite passed: ${suiteReportPath}`);
}

async function runValidationPhase(options, scenario) {
    const creatorExe = resolveCreatorExecutable(options.creator);
    assertFile(creatorExe, "Cocos Creator executable");
    assertFile(bootstrapConfigPath, "template bootstrap config");

    ensureCleanGeneratedDirectory(validationRoot);
    if (options.cleanBuild) {
        ensureCleanGeneratedDirectory(windowsBuildPath);
    }
    if (options.resetStorage) {
        cleanKnownHotUpdateStorageRoots();
    }
    ensureDirectory(validationRoot);

    const reportPath = path.join(validationRoot, "hot-update-report.json");
    const serverRoot = path.join(validationRoot, "server");
    ensureDirectory(serverRoot);

    const serverPort = options.fixedServerPort || await reserveAvailablePort();
    const baseUrl = `http://127.0.0.1:${serverPort}/`;
    const remoteManifestUrl = `${baseUrl}project.manifest`;
    const remoteVersionUrl = `${baseUrl}version.manifest`;
    const probeContent = createProbeContent(scenario);
    const unchangedContent = Buffer.from("fl-framework unchanged hot update validation asset\n", "utf8");
    const manifests = createValidationManifests({
        baseUrl,
        probeContent,
        remoteManifestUrl,
        remoteVersion: scenario.remoteVersion,
        remoteVersionUrl,
        unchangedContent,
        withChangedAsset: scenario.hasRemoteUpdate
    });

    writeJson(path.join(serverRoot, "project.manifest"), manifests.remoteManifest);
    writeJson(path.join(serverRoot, "version.manifest"), createVersionManifest(manifests.remoteManifest));
    fs.writeFileSync(path.join(serverRoot, unchangedName), unchangedContent);
    if (scenario.hasRemoteUpdate) {
        fs.writeFileSync(path.join(serverRoot, probeName), probeContent);
    }

    const originalBootstrap = readJson(bootstrapConfigPath);
    const validationBootstrap = createValidationBootstrapConfig(originalBootstrap, {
        baseUrl,
        expectedBytes: scenario.hasRemoteUpdate ? probeContent.length : 0,
        phase: scenario.releasePhase,
        remoteManifestUrl,
        remoteVersion: scenario.remoteVersion,
        reportPath,
        resumeDownload: scenario.resumeDownload,
        targetVersion: scenario.targetVersion,
        targetVersionId: scenario.targetVersionId
    });

    const backups = backupFiles([bootstrapConfigPath, assetLocalManifestPath, assetLocalManifestMetaPath]);
    setActiveBackups(backups);
    try {
        removeFileIfExists(assetLocalManifestPath);
        removeFileIfExists(assetLocalManifestMetaPath);
        writeJson(bootstrapConfigPath, validationBootstrap);

        let buildError = null;
        try {
            await runCreatorBuild(creatorExe);
            prepareValidationWindowsData(manifests.localManifest, unchangedContent);
        } catch (error) {
            buildError = error;
            console.warn(`[cocos-native-hot-update] Creator CLI native build did not produce a Windows executable: ${error instanceof Error ? error.message : String(error)}`);
        }
        try {
            prepareValidationWindowsData(manifests.localManifest, unchangedContent);
            await runNativeCmakeBuild(creatorExe);
        } catch (error) {
            buildError = error;
            console.warn(`[cocos-native-hot-update] Native CMake build did not produce a Windows executable: ${error instanceof Error ? error.message : String(error)}`);
        }
        prepareValidationWindowsData(manifests.localManifest, unchangedContent);
        syncWindowsDataToNativeResources();

        const exePath = findBuiltExecutable(windowsBuildPath);
        if (exePath) {
            const server = await startServer(serverRoot, serverPort, {
                failFirstPaths: scenario.failFirstPaths
            });
            try {
                const report = await runBuiltExecutableAndReadReport(exePath, reportPath, options.timeoutMs);
                const storageRoot = getNativeHotUpdateRoot();
                validateReport(report, scenario, probeContent.length, storageRoot, server.requests);
                const phaseReportPath = copyPhaseReport(reportPath, scenario.label);
                console.log(`[cocos-native-hot-update] validation passed: ${scenario.label} -> ${report.result.state} ${report.result.targetVersion}`);
                console.log(`[cocos-native-hot-update] report: ${reportPath}`);
                console.log(`[cocos-native-hot-update] phase report: ${phaseReportPath}`);
                console.log(`[cocos-native-hot-update] executable: ${exePath}`);
                return {
                    executable: exePath,
                    phaseReportPath,
                    report,
                    runtime: "windows-exe",
                    scenario
                };
            } finally {
                await stopServer(server.instance);
            }
        }

        const simulatorPath = resolveCreatorSimulatorExecutable(creatorExe);
        if (!fs.existsSync(path.join(windowsBuildDataPath, "main.js")) || !fs.existsSync(simulatorPath)) {
            if (buildError) {
                throw buildError;
            }
            throw new Error(`Windows native build finished but no runnable .exe was found under ${windowsBuildPath}`);
        }

        if (buildError) {
            console.warn("[cocos-native-hot-update] Falling back to Creator SimulatorApp-Win32 with generated Windows native data.");
        } else {
            console.warn("[cocos-native-hot-update] No built .exe was found; running generated Windows native data with Creator SimulatorApp-Win32.");
        }

        await wait(5000);
        ensureDirectory(simulatorWritableRoot);
        const report = await runSimulatorSubprocessAndReadReport(
            simulatorPath,
            reportPath,
            simulatorWritableRoot,
            serverRoot,
            serverPort,
            scenario.failFirstPaths,
            options.timeoutMs
        );
        const storageRoot = getSimulatorHotUpdateRoot();
        validateReport(report, scenario, probeContent.length, storageRoot, []);
        const phaseReportPath = copyPhaseReport(reportPath, scenario.label);
        console.log(`[cocos-native-hot-update] validation passed: ${scenario.label} -> ${report.result.state} ${report.result.targetVersion}`);
        console.log(`[cocos-native-hot-update] report: ${reportPath}`);
        console.log(`[cocos-native-hot-update] phase report: ${phaseReportPath}`);
        console.log(`[cocos-native-hot-update] simulator: ${simulatorPath}`);
        return {
            executable: simulatorPath,
            phaseReportPath,
            report,
            runtime: "creator-simulator",
            scenario
        };
    } finally {
        restoreFiles(backups);
        clearActiveBackups(backups);
    }
}

function parseArgs(argv) {
    const result = {
        cleanBuild: false,
        creator: process.env.COCOS_CREATOR_EXE || "",
        phase: "preload",
        remoteVersion: "",
        resetStorage: false,
        suite: "",
        targetVersion: "",
        timeoutMs: 120000
    };

    for (let index = 0; index < argv.length; index++) {
        const arg = argv[index];
        if (arg === "--creator") {
            result.creator = argv[++index] || "";
        } else if (arg === "--phase") {
            result.phase = argv[++index] || result.phase;
        } else if (arg === "--suite") {
            result.suite = argv[++index] || "full";
        } else if (arg === "--timeout-ms") {
            result.timeoutMs = Number.parseInt(argv[++index] || "", 10) || result.timeoutMs;
        } else if (arg === "--remote-version") {
            result.remoteVersion = argv[++index] || "";
        } else if (arg === "--target-version") {
            result.targetVersion = argv[++index] || "";
        } else if (arg === "--clean-build") {
            result.cleanBuild = true;
        } else if (arg === "--reset-storage") {
            result.resetStorage = true;
        }
    }

    if (!result.suite) {
        resolveScenario(result.phase, {
            remoteVersion: result.remoteVersion,
            targetVersion: result.targetVersion
        });
    }

    return result;
}

function parseSimulatorOnlyArgs(argv) {
    const result = {
        failFirstPaths: [],
        reportPath: "",
        serverPort: 0,
        serverRoot: "",
        simulator: "",
        timeoutMs: 120000,
        writablePath: ""
    };

    for (let index = 0; index < argv.length; index++) {
        const arg = argv[index];
        if (arg === "--simulator") {
            result.simulator = path.resolve(argv[++index] || "");
        } else if (arg === "--report") {
            result.reportPath = path.resolve(argv[++index] || "");
        } else if (arg === "--server-root") {
            result.serverRoot = path.resolve(argv[++index] || "");
        } else if (arg === "--server-port") {
            result.serverPort = Number.parseInt(argv[++index] || "", 10) || 0;
        } else if (arg === "--writable") {
            result.writablePath = path.resolve(argv[++index] || "");
        } else if (arg === "--fail-first") {
            result.failFirstPaths = parsePathList(argv[++index] || "");
        } else if (arg === "--timeout-ms") {
            result.timeoutMs = Number.parseInt(argv[++index] || "", 10) || result.timeoutMs;
        }
    }

    if (!result.simulator || !result.reportPath || !result.serverRoot || !result.serverPort || !result.writablePath) {
        throw new Error("--simulator-only requires --simulator, --report, --server-root, --server-port, and --writable.");
    }

    return result;
}

function resolveScenario(phase, overrides = {}) {
    const remoteVersion = overrides.remoteVersion || defaultRemoteVersion;
    const targetVersion = overrides.targetVersion;
    const base = {
        expectedActiveVersion: overrides.expectedActiveVersion || "",
        expectedPreviousVersion: overrides.expectedPreviousVersion || "",
        expectedRolledBackFrom: overrides.expectedRolledBackFrom || "",
        failFirstPaths: [],
        hasRemoteUpdate: true,
        label: overrides.label || phase,
        remoteVersion,
        resetBefore: overrides.resetBefore === true,
        resumeDownload: true,
        targetVersion: targetVersion || remoteVersion,
        targetVersionId: ""
    };

    switch (phase) {
        case "preload":
            return {
                ...base,
                expectDownload: true,
                expectIncremental: true,
                expectNoActivation: true,
                expectedState: "preloaded",
                phase,
                releasePhase: "preload",
                storageExpectation: "ready"
            };
        case "force_activate":
            return {
                ...base,
                expectActivation: true,
                expectDownload: true,
                expectIncremental: true,
                expectedState: "activated",
                phase,
                releasePhase: "force_activate",
                storageExpectation: "active"
            };
        case "activate_preloaded":
            return {
                ...base,
                expectActivation: true,
                expectDownload: false,
                expectIncremental: false,
                expectedState: "activated",
                phase,
                releasePhase: "activate",
                storageExpectation: "active"
            };
        case "up_to_date":
            return {
                ...base,
                hasRemoteUpdate: false,
                remoteVersion: overrides.remoteVersion || localVersion,
                targetVersion: overrides.targetVersion || localVersion,
                expectDownload: false,
                expectIncremental: false,
                expectNoActivation: true,
                expectedState: "up-to-date",
                phase,
                releasePhase: "preload",
                storageExpectation: "unchanged"
            };
        case "rollback_previous":
            return {
                ...base,
                targetVersion: "",
                expectDownload: false,
                expectRollback: true,
                expectedState: "rolled-back",
                phase,
                releasePhase: "rollback",
                storageExpectation: "active"
            };
        case "rollback_to_version":
            return {
                ...base,
                targetVersion: targetVersion || suitePreloadVersion,
                expectDownload: false,
                expectRollback: true,
                expectedState: "rolled-back",
                phase,
                releasePhase: "rollback",
                storageExpectation: "active"
            };
        case "rollback_to_embedded":
            return {
                ...base,
                targetVersion: "",
                expectDownload: false,
                expectRollback: true,
                expectRollbackEmbedded: true,
                expectedState: "rolled-back",
                phase,
                releasePhase: "rollback_to_embedded",
                storageExpectation: "embedded"
            };
        case "resume_retry":
            return {
                ...base,
                expectDownload: true,
                expectIncremental: true,
                expectNoActivation: true,
                expectResume: true,
                expectRetry: true,
                expectedState: "preloaded",
                failFirstPaths: [probeName],
                phase,
                releasePhase: "preload",
                storageExpectation: "ready"
            };
        default:
            throw new Error(`Unsupported validation phase: ${phase}. Use preload, force_activate, activate_preloaded, up_to_date, rollback_previous, rollback_to_version, rollback_to_embedded, resume_retry, or --suite full.`);
    }
}

function resolveCreatorExecutable(explicitPath) {
    if (explicitPath) {
        return path.resolve(explicitPath);
    }

    const profilePath = path.join(os.homedir(), ".Cocos", "profiles", "editor.json");
    if (fs.existsSync(profilePath)) {
        const profile = readJson(profilePath);
        const editors = [
            ...(profile.editor?.Creator3D || []),
            ...(profile.editor?.Creator || [])
        ];
        const preferred = editors
            .filter((item) => item.state === "success" && item.file)
            .sort((left, right) => compareCreatorVersion(right.version, left.version))[0];
        if (preferred?.file) {
            return preferred.file;
        }
    }

    return "C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\CocosCreator.exe";
}

function resolveCreatorSimulatorExecutable(creatorExe) {
    return path.join(
        path.dirname(creatorExe),
        "resources",
        "resources",
        "3d",
        "engine",
        "native",
        "simulator",
        "Release",
        "SimulatorApp-Win32.exe"
    );
}

function resolveCreatorCmakeExecutable(creatorExe) {
    const executableName = process.platform === "win32" ? "cmake.exe" : "cmake";
    const pathExecutable = resolvePathExecutable(executableName);
    if (pathExecutable) {
        return pathExecutable;
    }
    const bundled = path.join(path.dirname(creatorExe), "resources", "tools", "cmake", "bin", executableName);
    return fs.existsSync(bundled) ? bundled : executableName;
}

function resolvePathExecutable(executableName) {
    const lookupCommand = process.platform === "win32" ? "where.exe" : "which";
    try {
        const output = execFileSync(lookupCommand, [executableName], {
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
            windowsHide: true
        });
        const first = output.split(/\r?\n/).map((line) => line.trim()).find(Boolean);
        return first && fs.existsSync(first) ? first : "";
    } catch {
        return "";
    }
}

function compareCreatorVersion(left, right) {
    const leftParts = String(left || "").split(".").map((item) => Number.parseInt(item, 10) || 0);
    const rightParts = String(right || "").split(".").map((item) => Number.parseInt(item, 10) || 0);
    const length = Math.max(leftParts.length, rightParts.length);
    for (let index = 0; index < length; index++) {
        const diff = (leftParts[index] || 0) - (rightParts[index] || 0);
        if (diff !== 0) {
            return diff;
        }
    }
    return 0;
}

function createValidationManifests(values) {
    const unchangedHash = crypto.createHash("md5").update(values.unchangedContent).digest("hex");
    const unchangedAsset = {
        compressed: false,
        md5: unchangedHash,
        size: values.unchangedContent.length
    };
    const localAssets = {
        [unchangedName]: unchangedAsset
    };
    const remoteAssets = {
        [unchangedName]: unchangedAsset
    };
    if (values.withChangedAsset) {
        remoteAssets[probeName] = {
            compressed: false,
            md5: crypto.createHash("md5").update(values.probeContent).digest("hex"),
            size: values.probeContent.length
        };
    }

    return {
        localManifest: createManifest({
            assets: localAssets,
            packageUrl: values.baseUrl,
            remoteManifestUrl: values.remoteManifestUrl,
            remoteVersionUrl: values.remoteVersionUrl,
            version: localVersion
        }),
        remoteManifest: createManifest({
            assets: remoteAssets,
            packageUrl: values.baseUrl,
            remoteManifestUrl: values.remoteManifestUrl,
            remoteVersionUrl: values.remoteVersionUrl,
            version: values.remoteVersion
        })
    };
}

function createProbeContent(scenario) {
    const seed = Buffer.from(`fl-framework native hot update validation ${scenario.label} ${Date.now()}\n`, "utf8");
    const size = scenario.expectRetry ? 64 * 1024 : 4096;
    const content = Buffer.alloc(size);
    for (let index = 0; index < size; index++) {
        content[index] = seed[index % seed.length];
    }
    return content;
}

function createManifest(values) {
    return {
        assets: values.assets,
        packageUrl: values.packageUrl,
        remoteManifestUrl: values.remoteManifestUrl,
        remoteVersionUrl: values.remoteVersionUrl,
        searchPaths: [""],
        version: values.version
    };
}

function createVersionManifest(manifest) {
    return {
        packageUrl: manifest.packageUrl,
        remoteManifestUrl: manifest.remoteManifestUrl,
        remoteVersionUrl: manifest.remoteVersionUrl,
        searchPaths: manifest.searchPaths,
        version: manifest.version
    };
}

function prepareValidationWindowsData(localManifest, unchangedContent) {
    if (!fs.existsSync(windowsBuildDataPath)) {
        return;
    }

    assertFile(path.join(windowsBuildDataPath, "main.js"), "generated Windows native data entry");
    patchMainJsSearchPathsBoot(windowsBuildDataPath);
    fs.writeFileSync(path.join(windowsBuildDataPath, unchangedName), unchangedContent);
    writeManifestPair(windowsBuildDataPath, localManifest);
}

function patchMainJsSearchPathsBoot(directory) {
    const mainJsPath = path.join(directory, "main.js");
    if (!fs.existsSync(mainJsPath)) {
        return;
    }

    const content = stripMainJsSearchPathsBoot(fs.readFileSync(mainJsPath, "utf8"));
    if (content.includes(bootSearchPathsMarker) && content.includes(bootSearchPathsEndMarker)) {
        return;
    }

    fs.writeFileSync(mainJsPath, `${bootSearchPathsScript}\n${content}\n${bootSearchPathsEndScript}`, "utf8");
}

function stripMainJsSearchPathsBoot(content) {
    if (!content.includes(bootSearchPathsMarker)) {
        return content;
    }

    if (content.includes(bootSearchPathsEndMarker)) {
        return content;
    }

    const systemJsStart = content.indexOf("// SystemJS support.");
    if (content.trimStart().startsWith(bootSearchPathsMarker) && systemJsStart >= 0) {
        return content.slice(systemJsStart);
    }

    return content;
}

function writeManifestPair(dest, manifest) {
    ensureDirectory(dest);
    writeJson(path.join(dest, "project.manifest"), manifest);
    writeJson(path.join(dest, "version.manifest"), createVersionManifest(manifest));
}

function createValidationBootstrapConfig(original, values) {
    return {
        ...original,
        configVersion: "native-hot-update-validation",
        environment: "native-hot-update-validation",
        features: {
            ...(original.features || {}),
            enableHotUpdate: true
        },
        hotUpdate: {
            ...(original.hotUpdate || {}),
            allowDownloadOnActivate: values.phase === "force_activate",
            appId,
            changedBundles: [probeName],
            channel,
            currentVersion: localVersion,
            estimatedDownloadBytes: values.expectedBytes,
            localManifestUrl: packageLocalManifestUrl,
            manifestUrl: values.remoteManifestUrl,
            manifestVersion: `validation-manifest-${values.remoteVersion}`,
            packageBaseUrl: values.baseUrl,
            releasePhase: values.phase,
            resumeDownload: values.resumeDownload,
            targetVersion: values.targetVersion,
            targetVersionId: values.targetVersionId || "",
            useNativeUpdater: true,
            validationAutoQuit: true,
            validationReportPath: toCocosPath(values.reportPath)
        }
    };
}

async function runCreatorBuild(creatorExe) {
    const buildOptions = [
        "platform=windows",
        "debug=true",
        `buildPath=${toCocosPath(windowsBuildPath)}`,
        "md5Cache=false",
        "sourceMaps=true"
    ].join(";");
    const args = [
        "--project",
        projectRoot,
        "--build",
        buildOptions
    ];
    console.log(`[cocos-native-hot-update] build: ${creatorExe} ${args.map(quoteArg).join(" ")}`);
    const result = await runProcess(creatorExe, args, {
        cwd: projectRoot,
        env: createNativeCmakeEnv(),
        timeoutMs: 20 * 60 * 1000
    });
    const logPath = path.join(validationRoot, "creator-build.log");
    fs.writeFileSync(logPath, `${result.stdout}\n${result.stderr}`, "utf8");
    if (![0, 36].includes(result.code)) {
        throw new Error(`Cocos Creator build failed with exit code ${result.code}. See ${logPath}`);
    }
}

async function runNativeCmakeBuild(creatorExe) {
    const cachePath = path.join(windowsNativeProjectPath, "CMakeCache.txt");
    if (!fs.existsSync(cachePath)) {
        return;
    }
    if (findBuiltExecutable(windowsBuildPath)) {
        return;
    }

    const cmakeExe = resolveCreatorCmakeExecutable(creatorExe);
    const args = [
        "--build",
        windowsNativeProjectPath,
        "--config",
        "Debug"
    ];
    console.log(`[cocos-native-hot-update] native build: ${cmakeExe} ${args.map(quoteArg).join(" ")}`);
    const result = await runProcess(cmakeExe, args, {
        cwd: windowsNativeProjectPath,
        env: createNativeCmakeEnv(),
        timeoutMs: 45 * 60 * 1000
    });
    const logPath = path.join(validationRoot, "native-build.log");
    fs.writeFileSync(logPath, `${result.stdout}\n${result.stderr}`, "utf8");
    if (result.code !== 0) {
        throw new Error(`Native CMake build failed with exit code ${result.code}. See ${logPath}`);
    }
}

function syncWindowsDataToNativeResources() {
    if (!fs.existsSync(path.join(windowsBuildDataPath, "main.js")) || !fs.existsSync(windowsNativeProjectPath)) {
        return;
    }

    const resourcesPath = path.join(windowsNativeProjectPath, "Resources");
    ensureCleanGeneratedDirectory(resourcesPath);
    fs.cpSync(windowsBuildDataPath, resourcesPath, {
        recursive: true
    });
}

function findBuiltExecutable(root) {
    if (!fs.existsSync(root)) {
        return "";
    }

    const candidates = [];
    walk(root, (filePath) => {
        if (path.extname(filePath).toLowerCase() !== ".exe") {
            return;
        }
        const normalized = toCocosPath(filePath).toLowerCase();
        if (normalized.includes("/cmakefiles/") || normalized.includes("/cocosconsole/")) {
            return;
        }
        const stat = fs.statSync(filePath);
        candidates.push({
            filePath,
            score: scoreExecutableCandidate(filePath),
            size: stat.size
        });
    });

    candidates.sort((left, right) => right.score - left.score || right.size - left.size);
    return candidates[0]?.filePath || "";
}

function scoreExecutableCandidate(filePath) {
    const normalized = toCocosPath(filePath).toLowerCase();
    let score = 0;
    if (normalized.includes("/bin/")) {
        score += 10;
    }
    if (normalized.includes("/debug/")) {
        score += 6;
    }
    if (normalized.includes("cocos-start-template") || normalized.includes("fl-hot-update")) {
        score += 4;
    }
    return score;
}

async function runBuiltExecutableAndReadReport(exePath, reportPath, timeoutMs) {
    if (fs.existsSync(reportPath)) {
        fs.unlinkSync(reportPath);
    }

    console.log(`[cocos-native-hot-update] run: ${exePath}`);
    const child = spawn(exePath, [], {
        cwd: path.dirname(exePath),
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true
    });

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
    });

    const startedAt = Date.now();
    let exited = false;
    let exitCode = null;
    child.on("exit", (code) => {
        exited = true;
        exitCode = code;
    });

    while (Date.now() - startedAt < timeoutMs) {
        if (fs.existsSync(reportPath)) {
            await wait(1000);
            if (!exited) {
                killProcessTree(child.pid);
            }
            return readJson(reportPath);
        }
        if (exited) {
            break;
        }
        await wait(500);
    }

    if (!exited) {
        killProcessTree(child.pid);
    }
    const runLogPath = path.join(validationRoot, "native-run.log");
    fs.writeFileSync(runLogPath, `${stdout}\n${stderr}`, "utf8");
    throw new Error(`Native app exited without validation report (exit=${exitCode}). See ${runLogPath}`);
}

async function runSimulatorSubprocessAndReadReport(simulatorPath, reportPath, writablePath, serverRoot, serverPort, failFirstPaths, timeoutMs) {
    const args = [
        __filename,
        "--simulator-only",
        "--simulator",
        simulatorPath,
        "--report",
        reportPath,
        "--server-root",
        serverRoot,
        "--server-port",
        String(serverPort),
        "--writable",
        writablePath,
        "--fail-first",
        failFirstPaths.join(","),
        "--timeout-ms",
        String(timeoutMs)
    ];

    console.log(`[cocos-native-hot-update] run simulator subprocess: ${process.execPath} ${args.map(quoteArg).join(" ")}`);
    const result = await runProcess(process.execPath, args, {
        cwd: frameworkRoot,
        timeoutMs: timeoutMs + 30000
    });
    const logPath = path.join(validationRoot, "simulator-node.log");
    fs.writeFileSync(logPath, `${result.stdout}\n${result.stderr}`, "utf8");
    if (result.code !== 0) {
        throw new Error(`Creator simulator subprocess failed with exit code ${result.code}. See ${logPath}`);
    }
    return readJson(reportPath);
}

async function runSimulatorAndReadReport(simulatorPath, reportPath, writablePath, timeoutMs) {
    if (fs.existsSync(reportPath)) {
        fs.unlinkSync(reportPath);
    }

    const args = [
        "-workdir",
        windowsBuildDataPath,
        "-entry",
        "main.js",
        "-writable-path",
        writablePath,
        "-write-debug-log",
        path.join(validationRoot, "simulator-debug.log"),
        "-console",
        "disable",
        "-resolution",
        "960x640",
        "-scale",
        "0.25"
    ];

    console.log(`[cocos-native-hot-update] run simulator: ${simulatorPath} ${args.map(quoteArg).join(" ")}`);
    const child = spawn(simulatorPath, args, {
        cwd: path.dirname(simulatorPath),
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true
    });

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
    });

    const startedAt = Date.now();
    let exited = false;
    let exitCode = null;
    child.on("exit", (code) => {
        exited = true;
        exitCode = code;
    });

    while (Date.now() - startedAt < timeoutMs) {
        if (fs.existsSync(reportPath)) {
            await wait(1000);
            if (!exited) {
                killProcessTree(child.pid);
            }
            return readJson(reportPath);
        }
        if (exited) {
            break;
        }
        await wait(500);
    }

    if (!exited) {
        killProcessTree(child.pid);
    }
    const runLogPath = path.join(validationRoot, "simulator-run.log");
    fs.writeFileSync(runLogPath, `${stdout}\n${stderr}`, "utf8");
    throw new Error(`Creator simulator exited without validation report (exit=${exitCode}). See ${runLogPath}`);
}

function validateReport(report, scenario, expectedBytes, storageRoot, requests) {
    if (!report || report.ok !== true) {
        throw new Error(`Validation report failed: ${report?.error || "missing report body"}`);
    }
    if (!report.result) {
        throw new Error("Validation report does not contain a hot update result.");
    }

    const result = report.result;
    if (result.state !== scenario.expectedState) {
        throw new Error(`Unexpected hot update state for ${scenario.label}: ${result.state}, expected ${scenario.expectedState}`);
    }
    if (scenario.targetVersion && result.targetVersion !== scenario.targetVersion) {
        throw new Error(`Unexpected target version for ${scenario.label}: ${result.targetVersion}, expected ${scenario.targetVersion}`);
    }

    if (scenario.expectDownload) {
        const downloadedBytes = Number(result.downloadedBytes || 0);
        const downloadSizeBytes = Number(result.downloadSizeBytes || 0);
        if (Math.max(downloadedBytes, downloadSizeBytes) < expectedBytes) {
            throw new Error(`Downloaded bytes too small for ${scenario.label}: ${downloadedBytes}/${downloadSizeBytes}, expected at least ${expectedBytes}`);
        }
        if (!Array.isArray(result.progressSamples) || result.progressSamples.length <= 0) {
            throw new Error(`No native progress samples were captured for ${scenario.label}.`);
        }
        const totalFiles = Number(result.totalFiles || 0);
        const downloadedFiles = Number(result.downloadedFiles || 0);
        if (Math.max(totalFiles, downloadedFiles) <= 0) {
            throw new Error(`Downloaded file counters were not reported for ${scenario.label}.`);
        }
    }

    if (!scenario.expectDownload && Number(result.downloadedBytes || 0) > 0) {
        throw new Error(`Unexpected download bytes for ${scenario.label}: ${result.downloadedBytes}`);
    }

    if (scenario.expectActivation) {
        const expectedVersion = scenario.expectedActiveVersion || scenario.targetVersion || scenario.remoteVersion;
        if (!Array.isArray(result.appliedBundles) || !result.appliedBundles.includes(expectedVersion)) {
            throw new Error(`Activation result did not apply ${expectedVersion}: ${JSON.stringify(result.appliedBundles)}`);
        }
        if (result.activeVersionId !== expectedVersion) {
            throw new Error(`Unexpected active version in report: ${result.activeVersionId}, expected ${expectedVersion}`);
        }
        if (scenario.expectedPreviousVersion && result.previousVersionId !== scenario.expectedPreviousVersion) {
            throw new Error(`Unexpected previous version in report: ${result.previousVersionId}, expected ${scenario.expectedPreviousVersion}`);
        }
    }

    if (scenario.expectNoActivation && Array.isArray(result.appliedBundles) && result.appliedBundles.length > 0) {
        throw new Error(`Scenario ${scenario.label} must not activate bundles: ${JSON.stringify(result.appliedBundles)}`);
    }

    if (scenario.expectRollback) {
        if (!result.rollback) {
            throw new Error(`Rollback details are missing for ${scenario.label}.`);
        }
        if (scenario.expectedRolledBackFrom && result.rollback.rolledBackFrom !== scenario.expectedRolledBackFrom) {
            throw new Error(`Unexpected rollback source: ${result.rollback.rolledBackFrom}, expected ${scenario.expectedRolledBackFrom}`);
        }
        if (scenario.expectRollbackEmbedded && result.rollback.embedded !== true) {
            throw new Error(`Scenario ${scenario.label} expected embedded rollback.`);
        }
    }

    if (scenario.expectRetry) {
        const failedAssets = Array.isArray(result.failedAssets) ? result.failedAssets : [];
        if (result.sawRetry !== true && Number(result.retryCountMax || 0) <= 0 && failedAssets.length <= 0) {
            throw new Error(`Scenario ${scenario.label} did not observe failed-asset retry.`);
        }
    }

    if (scenario.expectResume && result.resumed !== true && result.sawResuming !== true) {
        throw new Error(`Scenario ${scenario.label} did not use the resume download path.`);
    }

    validateIncrementalRequests(scenario, requests);
    validateStorageState(scenario, storageRoot);
}

function validateIncrementalRequests(scenario, requests) {
    if (!Array.isArray(requests) || requests.length <= 0) {
        return;
    }

    const requestedNames = new Set(requests.map((item) => item.replace(/^\/+/, "")));
    if (scenario.expectIncremental && !requestedNames.has(probeName)) {
        throw new Error(`Changed asset was not requested for ${scenario.label}: ${requests.join(", ")}`);
    }
    if (requestedNames.has(unchangedName)) {
        throw new Error(`Unchanged asset was downloaded during ${scenario.label}: ${requests.join(", ")}`);
    }
    if (!scenario.expectDownload && requestedNames.has(probeName)) {
        throw new Error(`Probe asset was downloaded during non-download scenario ${scenario.label}.`);
    }
}

function validateStorageState(scenario, storageRoot) {
    const activeStatePath = path.join(storageRoot, "active.json");
    const activeState = readOptionalJson(activeStatePath);

    if (scenario.storageExpectation === "unchanged") {
        return;
    }

    if (scenario.storageExpectation === "embedded") {
        if (activeState?.activeVersionId) {
            throw new Error(`Expected embedded storage state, but active version is ${activeState.activeVersionId}.`);
        }
        return;
    }

    const expectedVersion = scenario.expectedActiveVersion || scenario.targetVersion || scenario.remoteVersion;
    const slotState = readOptionalJson(path.join(storageRoot, "slots", sanitizePathSegment(expectedVersion), "state.json"));
    if (!slotState) {
        throw new Error(`Missing hot update slot state for ${expectedVersion}: ${storageRoot}`);
    }

    if (scenario.storageExpectation === "ready") {
        if (activeState?.activeVersionId) {
            throw new Error(`Preload scenario unexpectedly activated ${activeState.activeVersionId}.`);
        }
        if (slotState.status !== "ready") {
            throw new Error(`Expected ready slot for ${expectedVersion}, got ${slotState.status}.`);
        }
        const probePath = path.join(storageRoot, "slots", sanitizePathSegment(expectedVersion), probeName);
        if (scenario.hasRemoteUpdate && !fs.existsSync(probePath)) {
            throw new Error(`Downloaded probe asset is missing: ${probePath}`);
        }
        return;
    }

    if (scenario.storageExpectation === "active") {
        if (activeState?.activeVersionId !== expectedVersion) {
            throw new Error(`Unexpected active version in storage: ${activeState?.activeVersionId}, expected ${expectedVersion}.`);
        }
        if (slotState.status !== "active") {
            throw new Error(`Expected active slot for ${expectedVersion}, got ${slotState.status}.`);
        }
    }
}

function copyPhaseReport(reportPath, label) {
    const phaseReportPath = path.join(reportsRoot, `hot-update-report.${label}.json`);
    ensureDirectory(path.dirname(phaseReportPath));
    fs.copyFileSync(reportPath, phaseReportPath);
    return phaseReportPath;
}

function reserveAvailablePort() {
    return new Promise((resolve, reject) => {
        const server = http.createServer();
        server.on("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const address = server.address();
            const port = address.port;
            server.close(() => resolve(port));
        });
    });
}

function startServer(root, port = 0, options = {}) {
    const requests = [];
    const failFirstPaths = new Set((options.failFirstPaths || []).map((item) => item.replace(/^\/+/, "")));
    const failedOnce = new Set();
    return new Promise((resolve, reject) => {
        const server = http.createServer((request, response) => {
            const pathname = decodeURIComponent(new URL(request.url || "/", "http://127.0.0.1").pathname);
            const requestName = pathname.replace(/^\/+/, "");
            requests.push(requestName);
            if (failFirstPaths.has(requestName) && !failedOnce.has(requestName)) {
                failedOnce.add(requestName);
                response.statusCode = 503;
                response.end("validation injected failure");
                return;
            }

            const requested = path.resolve(root, requestName);
            if (!isInside(root, requested) || !fs.existsSync(requested) || fs.statSync(requested).isDirectory()) {
                response.statusCode = 404;
                response.end("not found");
                return;
            }

            response.setHeader("Content-Type", contentType(requested));
            fs.createReadStream(requested).pipe(response);
        });
        server.on("error", reject);
        server.listen(port, "127.0.0.1", () => {
            const address = server.address();
            resolve({
                failedOnce,
                instance: server,
                port: address.port,
                requests
            });
        });
    });
}

function stopServer(server) {
    return new Promise((resolve) => {
        server.close(() => resolve());
    });
}

function runProcess(command, args, options) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd: options.cwd,
            env: createProcessEnv(options.env),
            stdio: ["ignore", "pipe", "pipe"],
            windowsHide: true
        });
        let stdout = "";
        let stderr = "";
        const timer = setTimeout(() => {
            killProcessTree(child.pid);
            reject(new Error(`Process timed out: ${command}`));
        }, options.timeoutMs);

        child.stdout.on("data", (chunk) => {
            const text = chunk.toString();
            stdout += text;
            process.stdout.write(text);
        });
        child.stderr.on("data", (chunk) => {
            const text = chunk.toString();
            stderr += text;
            process.stderr.write(text);
        });
        child.on("error", (error) => {
            clearTimeout(timer);
            reject(error);
        });
        child.on("exit", (code) => {
            clearTimeout(timer);
            resolve({
                code,
                stdout,
                stderr
            });
        });
    });
}

function createNativeCmakeEnv() {
    return {
        CMAKE_GENERATOR: "NMake Makefiles",
        CMAKE_GENERATOR_INSTANCE: null,
        CMAKE_GENERATOR_PLATFORM: null,
        CMAKE_GENERATOR_TOOLSET: null
    };
}

function createProcessEnv(overrides) {
    const env = {
        ...process.env
    };
    for (const [key, value] of Object.entries(overrides || {})) {
        if (value === null) {
            delete env[key];
        } else {
            env[key] = value;
        }
    }
    return env;
}

function backupFiles(files) {
    return files.map((filePath) => ({
        content: fs.existsSync(filePath) ? fs.readFileSync(filePath) : null,
        filePath
    }));
}

function setActiveBackups(backups) {
    activeFileBackups = backups;
}

function clearActiveBackups(backups) {
    if (activeFileBackups === backups) {
        activeFileBackups = null;
    }
}

function restoreActiveBackups() {
    if (!activeFileBackups || restoringActiveBackups) {
        return;
    }

    restoringActiveBackups = true;
    try {
        restoreFiles(activeFileBackups);
    } catch (error) {
        try {
            console.error(`[cocos-native-hot-update] restore temporary validation files failed: ${error instanceof Error ? error.message : String(error)}`);
        } catch {
            // Ignore logger failures during process shutdown.
        }
    } finally {
        activeFileBackups = null;
        restoringActiveBackups = false;
    }
}

function restoreFiles(backups) {
    for (const backup of backups) {
        if (backup.content === null) {
            if (fs.existsSync(backup.filePath)) {
                fs.unlinkSync(backup.filePath);
            }
            continue;
        }
        ensureDirectory(path.dirname(backup.filePath));
        fs.writeFileSync(backup.filePath, backup.content);
    }
}

function removeFileIfExists(filePath) {
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
}

function cleanKnownHotUpdateStorageRoots() {
    cleanKnownDirectory(getNativeHotUpdateRoot());
    cleanKnownDirectory(getSimulatorHotUpdateRoot());
}

function cleanKnownDirectory(target) {
    const resolved = path.resolve(target);
    const allowedRoots = [
        path.resolve(path.join(getLocalAppDataRoot(), "cocos-start-template", "fl-framework-hot-update")),
        path.resolve(path.join(buildRoot, "fl-hot-update-validation-storage"))
    ];
    if (!allowedRoots.some((root) => isInside(root, resolved))) {
        throw new Error(`Refusing to remove hot update storage outside known roots: ${target}`);
    }
    fs.rmSync(resolved, {
        force: true,
        recursive: true
    });
}

function getNativeHotUpdateRoot() {
    return path.join(
        getLocalAppDataRoot(),
        "cocos-start-template",
        "fl-framework-hot-update",
        sanitizePathSegment(appId),
        sanitizePathSegment(channel)
    );
}

function getSimulatorHotUpdateRoot() {
    return path.join(
        simulatorWritableRoot,
        "fl-framework-hot-update",
        sanitizePathSegment(appId),
        sanitizePathSegment(channel)
    );
}

function getLocalAppDataRoot() {
    return process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
}

function ensureCleanGeneratedDirectory(target) {
    const resolved = path.resolve(target);
    if (!isInside(buildRoot, resolved)) {
        throw new Error(`Refusing to remove generated directory outside build root: ${target}`);
    }
    fs.rmSync(resolved, {
        force: true,
        recursive: true
    });
}

function ensureDirectory(dirPath) {
    fs.mkdirSync(dirPath, {
        recursive: true
    });
}

function assertFile(filePath, label) {
    if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        throw new Error(`${label} not found: ${filePath}`);
    }
}

function readJson(filePath) {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function readOptionalJson(filePath) {
    if (!fs.existsSync(filePath)) {
        return null;
    }

    return readJson(filePath);
}

function writeJson(filePath, value) {
    ensureDirectory(path.dirname(filePath));
    fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function walk(root, visitor) {
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        const fullPath = path.join(root, entry.name);
        if (entry.isDirectory()) {
            walk(fullPath, visitor);
        } else if (entry.isFile()) {
            visitor(fullPath);
        }
    }
}

function killProcessTree(pid) {
    if (!pid) {
        return;
    }
    try {
        execFileSync("taskkill", ["/pid", String(pid), "/T", "/F"], {
            stdio: "ignore",
            windowsHide: true
        });
    } catch {
        // Process may already have exited.
    }
}

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function isInside(parent, child) {
    const relative = path.relative(path.resolve(parent), path.resolve(child));
    return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function toCocosPath(value) {
    return path.resolve(value).replace(/\\/g, "/");
}

function quoteArg(value) {
    return /\s/.test(value) ? `"${value}"` : value;
}

function parsePathList(value) {
    return String(value || "")
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
}

function sanitizePathSegment(value) {
    return String(value || "").trim().replace(/[^a-zA-Z0-9._-]/g, "_") || "default";
}

function contentType(filePath) {
    switch (path.extname(filePath).toLowerCase()) {
        case ".json":
        case ".manifest":
            return "application/json";
        case ".txt":
            return "text/plain; charset=utf-8";
        default:
            return "application/octet-stream";
    }
}
