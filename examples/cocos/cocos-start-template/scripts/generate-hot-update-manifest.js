const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const projectRoot = path.resolve(__dirname, "..");
const defaultSrc = path.resolve(projectRoot, "build/windows/data");
const defaultDest = path.resolve(projectRoot, "hot-update-manifests/local");
const defaultUrl = "http://127.0.0.1:8999/hotupdate/dev/";
const releaseGateField = "flReleaseGate";
const releasePhases = new Set([
    "disabled",
    "preload",
    "activate",
    "force_activate",
    "rollback",
    "rollback_to_embedded"
]);
const publishMarkerFileName = ".fl-hot-update-publish.json";
const bootSearchPathsMarker = "// FL_HOT_UPDATE_SEARCH_PATHS_BOOTSTRAP";
const bootSearchPathsEndMarker = "// FL_HOT_UPDATE_SEARCH_PATHS_BOOTSTRAP_END";
const bootBootstrapFileName = "fl-hot-update-bootstrap.js";
const bootBootstrapScript = `// FL_HOT_UPDATE_BOOTSTRAP
(function () {
function runFlHotUpdateBootstrap(startGame) {
if (!(function () {
    if (typeof window !== "object" || typeof window.jsb !== "object" || !jsb.fileUtils) {
        return false;
    }
    if (window.__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECTED__) {
        return false;
    }

    function normalizeStoredPaths(value) {
        if (!Array.isArray(value)) {
            return [];
        }

        var result = [];
        value.forEach(function (item) {
            if (typeof item !== "string" || item.length === 0) {
                return;
            }

            var normalized = normalizePath(item);
            if (isTransientSearchPath(normalized) || result.indexOf(normalized) >= 0) {
                return;
            }

            result.push(normalized);
        });
        return result;
    }

    function normalizePath(value) {
        return String(value || "").replace(/\\\\/g, "/").replace(/\\/+/g, "/");
    }

    function joinPath() {
        return normalizePath(Array.prototype.slice.call(arguments).filter(function (item) {
            return item != null && String(item).length > 0;
        }).join("/"));
    }

    function sanitizePathSegment(value) {
        return String(value || "").trim().replace(/[^a-zA-Z0-9._-]/g, "_") || "default";
    }

    function isTransientSearchPath(value) {
        var normalized = normalizePath(value).replace(/\\/+$/, "");
        var segments = normalized.split("/");
        return segments.indexOf("check-cache") >= 0 || segments.some(function (segment) {
            return /_temp$/.test(segment);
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
        var rootPath = joinPath(writablePath, "fl-framework-hot-update/godmud-template/dev");
        var activeStatePath = joinPath(rootPath, "active.json");
        var activeState = readJsonFile(activeStatePath);
        if (!activeState || !activeState.activeVersionId) {
            return [];
        }

        var activeVersion = readVersionState(rootPath, activeState.activeVersionId);
        if (!activeVersion) {
            return normalizeStoredPaths(activeState.searchPaths);
        }

        return createVersionSearchPathChain(rootPath, activeVersion);
    }

    function readVersionState(rootPath, versionId) {
        return readJsonFile(joinPath(rootPath, "slots", sanitizePathSegment(versionId), "state.json"));
    }

    function readHistoryVersionIds(rootPath) {
        var history = readJsonFile(joinPath(rootPath, "history.json"));
        if (!history || !Array.isArray(history.versionIds)) {
            return [];
        }

        return history.versionIds.filter(function (item) {
            return typeof item === "string" && item.length > 0;
        });
    }

    function createVersionSearchPathChain(rootPath, activeVersion) {
        var ids = readHistoryVersionIds(rootPath);
        if (ids.indexOf(activeVersion.versionId) < 0) {
            ids.push(activeVersion.versionId);
        }

        var versions = ids.map(function (versionId) {
            return readVersionState(rootPath, versionId);
        }).filter(function (version) {
            return version && version.searchPaths && (
                version.versionId === activeVersion.versionId ||
                (version.createdAt < activeVersion.createdAt && version.status !== "broken" && version.health !== "broken")
            );
        }).sort(function (left, right) {
            return right.createdAt - left.createdAt;
        });

        var paths = [];
        normalizeStoredPaths(activeVersion.searchPaths).forEach(function (item) {
            paths.push(item);
        });
        versions.forEach(function (version) {
            normalizeStoredPaths(version.searchPaths).forEach(function (item) {
                if (paths.indexOf(item) < 0) {
                    paths.push(item);
                }
            });
        });
        return paths;
    }

    function normalizeSearchPathKey(searchPath) {
        return normalizePath(searchPath).replace(/\\/+$/, "");
    }

    function mergeSearchPaths(updateSearchPaths, currentSearchPaths) {
        var merged = [];
        normalizeStoredPaths(updateSearchPaths).concat(normalizeStoredPaths(currentSearchPaths)).forEach(function (searchPath) {
            if (searchPath && merged.indexOf(searchPath) < 0) {
                merged.push(searchPath);
            }
        });
        return merged;
    }

    function readNativeSearchPaths() {
        if (!jsb.fileUtils.getSearchPaths) {
            return [];
        }

        try {
            return normalizeStoredPaths(jsb.fileUtils.getSearchPaths());
        } catch (error) {
            console.warn("[fl-framework][hot-update] read native search paths failed:", error);
            return [];
        }
    }

    function filterEmbeddedSearchPaths(rootPath, searchPaths) {
        var rootKey = normalizeSearchPathKey(rootPath);
        return normalizeStoredPaths(searchPaths).filter(function (searchPath) {
            var pathKey = normalizeSearchPathKey(searchPath);
            return pathKey !== rootKey && pathKey.indexOf(rootKey + "/") !== 0;
        });
    }

    function appendEmbeddedSearchPaths(rootPath, updateSearchPaths) {
        return mergeSearchPaths(updateSearchPaths, filterEmbeddedSearchPaths(rootPath, readNativeSearchPaths()));
    }

    function getPathDir(filePath) {
        var normalized = normalizePath(filePath).replace(/\\/+$/, "");
        var index = normalized.lastIndexOf("/");
        return index >= 0 ? normalized.slice(0, index) : "";
    }

    function ensureDirectory(dirPath) {
        if (!dirPath || jsb.fileUtils.isDirectoryExist(dirPath)) {
            return;
        }
        jsb.fileUtils.createDirectory(dirPath);
    }

    function writeJsonFile(filePath, value) {
        ensureDirectory(getPathDir(filePath));
        return jsb.fileUtils.writeStringToFile(JSON.stringify(value, null, 2), filePath);
    }

    function removeFileIfExists(filePath) {
        if (jsb.fileUtils.isFileExist(filePath)) {
            jsb.fileUtils.removeFile(filePath);
        }
    }

    function isBootTraceEnabled(rootPath) {
        return jsb.fileUtils.isFileExist(joinPath(rootPath, "boot-trace.enabled"));
    }

    function writeBootTrace(rootPath, eventName, details) {
        if (!isBootTraceEnabled(rootPath)) {
            return;
        }

        try {
            var tracePath = joinPath(rootPath, "boot-trace.jsonl");
            var previous = jsb.fileUtils.isFileExist(tracePath)
                ? jsb.fileUtils.getStringFromFile(tracePath)
                : "";
            var line = JSON.stringify({
                at: Date.now(),
                details: details || null,
                event: eventName
            });
            var lines = (previous || "").split("\\n").filter(function (item) {
                return item.length > 0;
            }).slice(-80);
            lines.push(line);
            jsb.fileUtils.writeStringToFile(lines.join("\\n") + "\\n", tracePath);
        } catch (error) {
            console.warn("[fl-framework][hot-update] write boot trace failed:", error);
        }
    }

    function collectRuntimeGlobals() {
        var result = [];
        function append(value) {
            if (!value || typeof value !== "object" || result.indexOf(value) >= 0) {
                return;
            }
            result.push(value);
        }

        append(window);
        if (typeof globalThis === "object") {
            append(globalThis);
            if (globalThis.jsb && typeof globalThis.jsb.window === "object") {
                append(globalThis.jsb.window);
            }
        }
        if (window.jsb && typeof window.jsb.window === "object") {
            append(window.jsb.window);
        }
        return result;
    }

    function writeRuntimeGlobalValue(key, value) {
        collectRuntimeGlobals().forEach(function (runtime) {
            try {
                runtime[key] = value;
            } catch (error) {
                console.warn("[fl-framework][hot-update] write runtime global failed:", key, error);
            }
        });
    }

    function writeHistoryVersionIds(rootPath, versionIds) {
        var result = [];
        versionIds.forEach(function (versionId) {
            if (typeof versionId === "string" && versionId.length > 0 && result.indexOf(versionId) < 0) {
                result.push(versionId);
            }
        });
        writeJsonFile(joinPath(rootPath, "history.json"), {
            updatedAt: Date.now(),
            versionIds: result
        });
    }

    function addVersionToHistory(rootPath, versionId) {
        var ids = readHistoryVersionIds(rootPath);
        if (ids.indexOf(versionId) < 0) {
            ids.push(versionId);
            writeHistoryVersionIds(rootPath, ids);
        }
    }

    function readProjectManifestForBoot(current) {
        var searchPaths = current.activeVersion ? normalizeStoredPaths(current.activeVersion.searchPaths) : [];
        for (var index = 0; index < searchPaths.length; index++) {
            var manifest = readJsonFile(joinPath(searchPaths[index], "project.manifest"));
            if (manifest && typeof manifest.remoteVersionUrl === "string") {
                return manifest;
            }
        }
        return readJsonFile("project.manifest");
    }

    function readCurrentVersionSnapshot(rootPath) {
        var activeState = readJsonFile(joinPath(rootPath, "active.json"));
        if (activeState && typeof activeState.activeVersionId === "string" && activeState.activeVersionId.length > 0) {
            var activeVersion = readVersionState(rootPath, activeState.activeVersionId);
            return {
                activeState: activeState,
                activeVersion: activeVersion,
                version: activeVersion && activeVersion.version ? activeVersion.version : activeState.activeVersionId,
                versionId: activeState.activeVersionId
            };
        }

        var manifest = readJsonFile("project.manifest");
        return {
            activeState: null,
            activeVersion: null,
            version: manifest && typeof manifest.version === "string" ? manifest.version : "",
            versionId: null
        };
    }

    function hasReadyVersion(rootPath) {
        var ids = readHistoryVersionIds(rootPath);
        for (var index = 0; index < ids.length; index++) {
            var version = readVersionState(rootPath, ids[index]);
            if (version && (version.status === "ready" || version.status === "candidate") && version.health !== "broken") {
                return true;
            }
        }
        return false;
    }

    function appendCacheBuster(url) {
        return url + (url.indexOf("?") >= 0 ? "&" : "?") + "_t=" + Date.now();
    }

    function ensureBootXmlHttpRequest() {
        if (typeof XMLHttpRequest === "function") {
            return true;
        }

        if (typeof require !== "function") {
            return false;
        }

        try {
            require("jsb-adapter/web-adapter.js");
        } catch (error) {
            console.warn("[fl-framework][hot-update] load web adapter for boot activate failed:", error);
        }
        return typeof XMLHttpRequest === "function";
    }

    function readRemoteVersionManifest(rootPath, url) {
        if (!url) {
            writeBootTrace(rootPath, "remote_gate_request_skipped", {
                reason: "empty_url"
            });
            return null;
        }
        if (!ensureBootXmlHttpRequest()) {
            writeBootTrace(rootPath, "remote_gate_request_skipped", {
                reason: "xhr_unavailable"
            });
            return null;
        }

        try {
            var xhr = new XMLHttpRequest();
            xhr.open("GET", appendCacheBuster(url), false);
            xhr.send();
            writeBootTrace(rootPath, "remote_gate_response", {
                responseLength: typeof xhr.responseText === "string" ? xhr.responseText.length : -1,
                status: xhr.status,
                url: url
            });
            if (xhr.status !== 0 && (xhr.status < 200 || xhr.status >= 300)) {
                return null;
            }
            var remote = JSON.parse(xhr.responseText || "null");
            recordBootVersionManifestSnapshot(rootPath, url, xhr.responseText || "", remote);
            return remote;
        } catch (error) {
            writeBootTrace(rootPath, "remote_gate_parse_failed", {
                error: error && error.message ? error.message : String(error),
                url: url
            });
            console.warn("[fl-framework][hot-update] boot activate version.manifest failed:", error);
            return null;
        }
    }

    function recordBootVersionManifestSnapshot(rootPath, url, text, remote) {
        if (!remote || typeof remote !== "object") {
            return;
        }

        try {
            var snapshot = {
                fetchedAt: Date.now(),
                raw: remote,
                releaseGate: remote.flReleaseGate || null,
                text: typeof text === "string" ? text : "",
                url: url || "",
                version: typeof remote.version === "string" ? remote.version : null
            };
            writeRuntimeGlobalValue("__FL_HOT_UPDATE_BOOT_VERSION_MANIFEST__", snapshot);
            var snapshotFileWritten = writeJsonFile(joinPath(rootPath, "boot-version-manifest-snapshot.json"), snapshot);
            writeBootTrace(rootPath, "remote_gate_snapshot_recorded", {
                remoteVersion: typeof remote.version === "string" ? remote.version : null,
                snapshotFileWritten: snapshotFileWritten,
                url: url || ""
            });
        } catch (error) {
            writeBootTrace(rootPath, "remote_gate_snapshot_failed", {
                error: error && error.message ? error.message : String(error),
                url: url || ""
            });
        }
    }

    function asStringList(value) {
        if (!Array.isArray(value)) {
            return [];
        }
        return value.filter(function (item) {
            return typeof item === "string" && item.length > 0;
        });
    }

    function gateAppliesToCurrent(gate, current) {
        var versions = asStringList(gate.appliesToVersions);
        if (versions.length > 0 && versions.indexOf(current.version) < 0) {
            return false;
        }

        var versionIds = asStringList(gate.appliesToVersionIds);
        if (versionIds.length > 0 && (!current.versionId || versionIds.indexOf(current.versionId) < 0)) {
            return false;
        }

        return true;
    }

    function gateTargetAlreadyActive(gate, current) {
        if (!current.versionId) {
            return false;
        }
        if (typeof gate.targetVersionId === "string" && gate.targetVersionId.length > 0 && gate.targetVersionId === current.versionId) {
            return true;
        }
        if (typeof gate.targetVersion === "string" && gate.targetVersion.length > 0) {
            return gate.targetVersion === current.version || gate.targetVersion === current.versionId;
        }
        return false;
    }

    function versionMatchesGateTarget(version, gate) {
        if (typeof gate.targetVersionId === "string" && gate.targetVersionId.length > 0 && version.versionId !== gate.targetVersionId) {
            return false;
        }
        if (typeof gate.targetVersion === "string" && gate.targetVersion.length > 0) {
            return version.version === gate.targetVersion || version.versionId === gate.targetVersion;
        }
        return true;
    }

    function findReadyVersionForGate(rootPath, gate) {
        return findVersionForGate(rootPath, gate, function (version) {
            return (version.status === "ready" || version.status === "candidate") && version.health !== "broken";
        });
    }

    function findRollbackVersionForGate(rootPath, gate) {
        return findVersionForGate(rootPath, gate, function (version) {
            return version.status !== "broken" && version.health !== "broken";
        });
    }

    function findVersionForGate(rootPath, gate, acceptVersion) {
        var ids = readHistoryVersionIds(rootPath);
        if (typeof gate.targetVersionId === "string" && gate.targetVersionId.length > 0 && ids.indexOf(gate.targetVersionId) < 0) {
            ids.push(gate.targetVersionId);
        }
        if (typeof gate.targetVersion === "string" && gate.targetVersion.length > 0 && ids.indexOf(gate.targetVersion) < 0) {
            ids.push(gate.targetVersion);
        }

        return ids.map(function (versionId) {
            return readVersionState(rootPath, versionId);
        }).filter(function (version) {
            return version
                && acceptVersion(version)
                && versionMatchesGateTarget(version, gate);
        }).sort(function (left, right) {
            return right.createdAt - left.createdAt;
        })[0] || null;
    }

    function activateVersionForBoot(rootPath, current, readyVersion, gate, reason) {
        var now = Date.now();
        if (current.activeVersion) {
            writeJsonFile(joinPath(rootPath, "slots", sanitizePathSegment(current.activeVersion.versionId), "state.json"), Object.assign({}, current.activeVersion, {
                health: reason === "rollback" ? "broken" : current.activeVersion.health,
                lastUsedAt: now,
                status: reason === "rollback" ? "broken" : "previous"
            }));
        }

        var activeVersion = Object.assign({}, readyVersion, {
            activatedAt: now,
            health: "pending",
            lastUsedAt: now,
            status: "active"
        });
        writeJsonFile(joinPath(rootPath, "slots", sanitizePathSegment(activeVersion.versionId), "state.json"), activeVersion);
        addVersionToHistory(rootPath, activeVersion.versionId);

        var paths = appendEmbeddedSearchPaths(rootPath, createVersionSearchPathChain(rootPath, activeVersion));
        writeJsonFile(joinPath(rootPath, "active.json"), {
            activeVersionId: activeVersion.versionId,
            activatedAt: now,
            pendingHealthBoots: 0,
            previousVersionId: current.versionId,
            requiresHealthCheck: true,
            searchPaths: paths
        });
        try {
            localStorage.setItem("HotUpdateSearchPaths", JSON.stringify(paths));
        } catch (error) {
            console.warn("[fl-framework][hot-update] write boot activation search paths failed:", error);
        }
        try {
            var activation = {
                activatedAt: now,
                gate: gate || null,
                previousVersionId: current.versionId,
                version: activeVersion.version,
                versionId: activeVersion.versionId
            };
            writeRuntimeGlobalValue("__FL_HOT_UPDATE_BOOT_ACTIVATION__", activation);
            writeJsonFile(joinPath(rootPath, "boot-activation.json"), activation);
        } catch (error) {
            console.warn("[fl-framework][hot-update] write boot activation marker failed:", error);
        }
        console.info("[fl-framework][hot-update] boot " + reason + " version:", activeVersion.versionId);
        return paths;
    }

    function resolveRemoteVersionUrlForBoot(rootPath, current) {
        var localManifest = readProjectManifestForBoot(current);
        var remoteVersionUrl = localManifest && typeof localManifest.remoteVersionUrl === "string"
            ? localManifest.remoteVersionUrl
            : "";
        writeBootTrace(rootPath, "remote_gate_manifest", {
            hasManifest: !!localManifest,
            remoteVersionUrl: remoteVersionUrl
        });
        return remoteVersionUrl;
    }

    function activateVersionFromRemoteGate(rootPath, current, remote) {
        var gate = remote && remote.flReleaseGate;
        writeBootTrace(rootPath, "remote_gate_loaded", {
            gate: gate || null,
            remoteVersion: remote && remote.version ? remote.version : null,
            xhrAvailable: typeof XMLHttpRequest === "function"
        });
        if (!gate || (gate.phase !== "activate" && gate.phase !== "rollback")) {
            writeBootTrace(rootPath, "remote_gate_ignored", {
                reason: "unsupported_phase",
                phase: gate && gate.phase ? gate.phase : null
            });
            return [];
        }
        if (!gateAppliesToCurrent(gate, current) || gateTargetAlreadyActive(gate, current)) {
            writeBootTrace(rootPath, "remote_gate_ignored", {
                reason: "not_applicable_or_already_active",
                phase: gate.phase
            });
            return [];
        }

        if (gate.phase === "rollback") {
            var rollbackVersion = findRollbackVersionForGate(rootPath, gate);
            if (!rollbackVersion) {
                writeBootTrace(rootPath, "remote_gate_ignored", {
                    reason: "rollback_target_not_found",
                    targetVersion: gate.targetVersion || null,
                    targetVersionId: gate.targetVersionId || null
                });
                return [];
            }
            writeBootTrace(rootPath, "remote_gate_rollback", {
                targetVersion: rollbackVersion.version,
                targetVersionId: rollbackVersion.versionId
            });
            return activateVersionForBoot(rootPath, current, rollbackVersion, gate, "rollback");
        }

        if (!hasReadyVersion(rootPath)) {
            return [];
        }

        var readyVersion = findReadyVersionForGate(rootPath, gate);
        if (!readyVersion) {
            return [];
        }
        return activateVersionForBoot(rootPath, current, readyVersion, gate, "activate");
    }

    function tryActivateReadyVersionFromRemoteGate(rootPath) {
        var current = readCurrentVersionSnapshot(rootPath);
        writeBootTrace(rootPath, "remote_gate_begin", {
            currentVersion: current.version,
            currentVersionId: current.versionId,
            mode: "sync"
        });
        var remoteVersionUrl = resolveRemoteVersionUrlForBoot(rootPath, current);
        var remote = readRemoteVersionManifest(rootPath, remoteVersionUrl);
        return activateVersionFromRemoteGate(rootPath, current, remote);
    }

    function tryActivateReadyVersionFromRemoteGateAsync(rootPath) {
        var current = readCurrentVersionSnapshot(rootPath);
        writeBootTrace(rootPath, "remote_gate_begin", {
            currentVersion: current.version,
            currentVersionId: current.versionId,
            mode: "async"
        });
        var remoteVersionUrl = resolveRemoteVersionUrlForBoot(rootPath, current);
        if (!remoteVersionUrl || !ensureBootXmlHttpRequest() || typeof XMLHttpRequest !== "function") {
            return false;
        }

        try {
            var finished = false;
            var watchdog = null;
            var xhr = new XMLHttpRequest();
            var finish = function (remote, reason) {
                if (finished) {
                    return;
                }
                finished = true;
                if (watchdog && typeof clearTimeout === "function") {
                    clearTimeout(watchdog);
                }
                writeBootTrace(rootPath, "remote_gate_async_finish", {
                    reason: reason
                });
                finishBoot(rootPath, activateVersionFromRemoteGate(rootPath, current, remote));
            };
            xhr.onreadystatechange = function () {
                if (xhr.readyState !== 4) {
                    return;
                }
                var text = xhr.responseText || "";
                writeBootTrace(rootPath, "remote_gate_response", {
                    async: true,
                    responseLength: typeof text === "string" ? text.length : -1,
                    status: xhr.status,
                    url: remoteVersionUrl
                });
                if (xhr.status !== 0 && (xhr.status < 200 || xhr.status >= 300)) {
                    finish(null, "http_status");
                    return;
                }
                try {
                    var remote = JSON.parse(text || "null");
                    recordBootVersionManifestSnapshot(rootPath, remoteVersionUrl, text, remote);
                    finish(remote, "loaded");
                } catch (error) {
                    writeBootTrace(rootPath, "remote_gate_parse_failed", {
                        async: true,
                        error: error && error.message ? error.message : String(error),
                        url: remoteVersionUrl
                    });
                    finish(null, "parse_failed");
                }
            };
            xhr.onerror = function () {
                finish(null, "error");
            };
            xhr.ontimeout = function () {
                finish(null, "timeout");
            };
            if ("timeout" in xhr) {
                xhr.timeout = 1500;
            }
            if (typeof setTimeout === "function") {
                watchdog = setTimeout(function () {
                    finish(null, "watchdog_timeout");
                }, 2000);
            }
            xhr.open("GET", appendCacheBuster(remoteVersionUrl), true);
            xhr.send();
            return true;
        } catch (error) {
            writeBootTrace(rootPath, "remote_gate_async_start_failed", {
                error: error && error.message ? error.message : String(error)
            });
            return false;
        }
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
        var storagePath = paths[0] || "";
        var activeMainPath = storagePath + "main.js";
        if (!storagePath || !jsb.fileUtils.isFileExist(activeMainPath)) {
            return false;
        }

        var previousMainPath = window.__FL_HOT_UPDATE_ACTIVE_MAIN_PATH__ || "";
        if (window.__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECTED__ && previousMainPath === activeMainPath) {
            return false;
        }

        var previousDepth = Number(window.__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECT_DEPTH__ || 0);
        if (previousDepth >= 2) {
            return false;
        }

        try {
            window.__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECTED__ = true;
            window.__FL_HOT_UPDATE_ACTIVE_MAIN_PATH__ = activeMainPath;
            window.__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECT_DEPTH__ = previousDepth + 1;
            require(activeMainPath);
            return true;
        } catch (error) {
            window.__FL_HOT_UPDATE_ACTIVE_MAIN_PATH__ = previousMainPath;
            window.__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECT_DEPTH__ = previousDepth;
            window.__FL_HOT_UPDATE_ACTIVE_MAIN_REDIRECTED__ = previousDepth > 0;
            console.error("[fl-framework][hot-update] run active main.js failed:", activeMainPath, error);
            return false;
        }
    }

    function finishBoot(rootPath, activatedPaths) {
        var paths = activatedPaths || [];
        if (paths.length === 0) {
            // active.json 是框架热更的真实激活状态，优先级必须高于 Cocos 本地缓存。
            paths = readBootSearchPathsFromActiveState();
        }
        if (paths.length === 0) {
            paths = readBootSearchPathsFromStorage();
        }
        if (paths.length > 0) {
            paths = appendEmbeddedSearchPaths(rootPath, paths);
            jsb.fileUtils.setSearchPaths(paths);
            try {
                localStorage.setItem("HotUpdateSearchPaths", JSON.stringify(paths));
            } catch (error) {
                console.warn("[fl-framework][hot-update] repair HotUpdateSearchPaths failed:", error);
            }
            repairInterruptedUpdate(paths);
        }
        if (paths.length > 0 && tryRunActiveMain(paths)) {
            writeBootTrace(rootPath, "active_main_redirected", {
                activatedThisBoot: !!(activatedPaths && activatedPaths.length > 0),
                mainSearchPath: paths[0] || ""
            });
            return true;
        }
        startGame();
        return true;
    }

    var writablePath = jsb.fileUtils.getWritablePath ? jsb.fileUtils.getWritablePath() : "";
    var rootPath = joinPath(writablePath, "fl-framework-hot-update/godmud-template/dev");
    removeFileIfExists(joinPath(rootPath, "boot-version-manifest-snapshot.json"));
    if (tryActivateReadyVersionFromRemoteGateAsync(rootPath)) {
        return true;
    }
    return finishBoot(rootPath, tryActivateReadyVersionFromRemoteGate(rootPath));
})()) {
    startGame();
}
}

if (typeof module === "object" && module.exports) {
    module.exports = runFlHotUpdateBootstrap;
} else if (typeof window === "object") {
    window.__FL_HOT_UPDATE_BOOTSTRAP__ = runFlHotUpdateBootstrap;
}
})();
`;
const bootSearchPathsScript = `${bootSearchPathsMarker}
(function (startGame) {
    function startFallback(error) {
        if (error) {
            console.warn("[fl-framework][hot-update] bootstrap fallback:", error);
        }
        startGame();
    }

    if (typeof window !== "object" || typeof require !== "function") {
        startFallback();
        return;
    }

    try {
        var bootstrap = require("${bootBootstrapFileName}");
        if (bootstrap && typeof bootstrap.default === "function") {
            bootstrap = bootstrap.default;
        }
        if (typeof bootstrap !== "function" && typeof window.__FL_HOT_UPDATE_BOOTSTRAP__ === "function") {
            bootstrap = window.__FL_HOT_UPDATE_BOOTSTRAP__;
        }
        if (typeof bootstrap !== "function") {
            startFallback("missing ${bootBootstrapFileName}");
            return;
        }
        bootstrap(startGame);
    } catch (error) {
        startFallback(error);
    }
})(function () {
`;
const bootSearchPathsEndScript = `${bootSearchPathsEndMarker}
});
`;

function normalizeUrl(url) {
    return url.endsWith("/") ? url : `${url}/`;
}

function normalizeAssetKey(sourceRoot, filePath) {
    return encodeURI(path.relative(sourceRoot, filePath).replace(/\\/g, "/"));
}

function createManifest(version, url) {
    const packageUrl = normalizeUrl(url);
    return {
        packageUrl,
        remoteManifestUrl: `${packageUrl}project.manifest`,
        remoteVersionUrl: `${packageUrl}version.manifest`,
        version,
        assets: {},
        searchPaths: []
    };
}

function parseArgs(argv) {
    const options = {
        src: defaultSrc,
        dest: defaultDest,
        url: defaultUrl,
        version: "",
        publish: "",
        copyToPublish: true,
        releasePhase: "",
        targetVersion: "",
        targetVersionId: "",
        versionManifestVersion: "",
        releaseGateId: "",
        appliesToVersions: [],
        appliesToVersionIds: [],
        once: null,
        allowDownloadOnActivate: null,
        resumeDownload: null
    };
    const positionals = [];

    for (let index = 2; index < argv.length; index++) {
        const arg = argv[index];
        switch (arg) {
            case "-h":
            case "--help":
                printUsage();
                process.exit(0);
                break;
            case "-v":
            case "--version":
            case "--manifest-version":
                options.version = readValue(argv, ++index, arg);
                break;
            case "-u":
            case "--url":
                options.url = readValue(argv, ++index, arg);
                break;
            case "-s":
            case "--src":
                options.src = resolveInputPath(readValue(argv, ++index, arg));
                break;
            case "-d":
            case "--dest":
                options.dest = resolveInputPath(readValue(argv, ++index, arg));
                break;
            case "-p":
            case "--publish":
                options.publish = resolveInputPath(readValue(argv, ++index, arg));
                break;
            case "--release-phase":
                options.releasePhase = readValue(argv, ++index, arg);
                break;
            case "--release-gate-id":
            case "--gate-id":
                options.releaseGateId = readValue(argv, ++index, arg);
                break;
            case "--target-version":
                options.targetVersion = readValue(argv, ++index, arg);
                break;
            case "--target-version-id":
                options.targetVersionId = readValue(argv, ++index, arg);
                break;
            case "--version-manifest-version":
                options.versionManifestVersion = readValue(argv, ++index, arg);
                break;
            case "--applies-to-version":
                options.appliesToVersions.push(readValue(argv, ++index, arg));
                break;
            case "--applies-to-versions":
                options.appliesToVersions.push(...parseStringList(readValue(argv, ++index, arg)));
                break;
            case "--applies-to-version-id":
                options.appliesToVersionIds.push(readValue(argv, ++index, arg));
                break;
            case "--applies-to-version-ids":
                options.appliesToVersionIds.push(...parseStringList(readValue(argv, ++index, arg)));
                break;
            case "--once":
                options.once = parseBoolean(readValue(argv, ++index, arg), arg);
                break;
            case "--allow-download-on-activate":
                options.allowDownloadOnActivate = parseBoolean(readValue(argv, ++index, arg), arg);
                break;
            case "--resume-download":
                options.resumeDownload = parseBoolean(readValue(argv, ++index, arg), arg);
                break;
            case "--manifest-only":
                options.copyToPublish = false;
                break;
            default:
                if (arg.startsWith("-")) {
                    throw new Error(`未知参数：${arg}`);
                }
                positionals.push(arg);
        }
    }

    applyPositionals(options, positionals);

    if (!options.version) {
        throw new Error("必须通过 -v/--version 指定 manifest 版本号。");
    }
    if (options.releasePhase && !releasePhases.has(options.releasePhase)) {
        throw new Error(`未知发布门控阶段：${options.releasePhase}`);
    }

    return options;
}

function applyPositionals(options, positionals) {
    if (positionals[0] && !options.version) {
        options.version = positionals[0];
    }
    if (positionals[1] && options.url === defaultUrl) {
        options.url = positionals[1];
    }
    if (positionals[2] && options.src === defaultSrc) {
        options.src = resolveInputPath(positionals[2]);
    }
    if (positionals[3] && options.dest === defaultDest) {
        options.dest = resolveInputPath(positionals[3]);
    }
    if (positionals[4] && !options.publish) {
        options.publish = resolveInputPath(positionals[4]);
    }
}

function resolveInputPath(value) {
    return path.resolve(process.cwd(), value);
}

function readValue(argv, index, name) {
    const value = argv[index];
    if (!value || value.startsWith("-")) {
        throw new Error(`${name} 缺少参数值。`);
    }

    return value;
}

function parseBoolean(value, name) {
    if (value === "true" || value === "1" || value === "yes") {
        return true;
    }
    if (value === "false" || value === "0" || value === "no") {
        return false;
    }

    throw new Error(`${name} 只能为 true/false。`);
}

function parseStringList(value) {
    return value
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
}

function printUsage() {
    console.log([
        "用法：node scripts/generate-hot-update-manifest.js -v <version> [options]",
        "npm run 位置参数：npm run hotupdate:cocos-template -- <version> <url> <src> <dest> [publish]",
        "",
        "选项：",
        "  -v, --version <version>      资源版本号，例如 1.1.0",
        "      --manifest-version <v>   资源版本号；通过 npm run 传参时推荐使用",
        "  -u, --url <url>              远端热更根地址，默认 http://127.0.0.1:8999/hotupdate/dev/",
        "  -s, --src <dir>              Cocos native 构建 data 目录，默认 build/windows/data",
        "  -d, --dest <dir>             manifest 存档输出目录，默认 hot-update-manifests/local",
        "  -p, --publish <dir>          同步发布目录，例如 E:/work/hotupdate/dev",
        "      --release-phase <phase>  写入 version.manifest 的发布门控阶段",
        "      --gate-id <id>           发布门控编号，用于 once 去重",
        "      --target-version <v>      发布门控目标资源版本",
        "      --target-version-id <id>  发布门控目标版本槽编号",
        "      --version-manifest-version <v>  覆盖 version.manifest 的版本号；rollback 默认使用 target-version",
        "      --applies-to-version <v>  门控仅作用于指定当前资源版本，可重复",
        "      --applies-to-versions <v1,v2>  门控当前资源版本白名单",
        "      --applies-to-version-id <id>  门控仅作用于指定当前版本槽，可重复",
        "      --applies-to-version-ids <id1,id2>  门控当前版本槽白名单",
        "      --once <bool>            同一客户端是否只执行一次该门控",
        "      --allow-download-on-activate <bool>  激活时是否允许立即下载",
        "      --resume-download <bool>  下载时是否优先断点续传",
        "      --manifest-only          发布目录只写 manifest，不复制构建产物"
    ].join("\n"));
}

function assertDirectory(directory, label) {
    if (!fs.existsSync(directory) || !fs.statSync(directory).isDirectory()) {
        throw new Error(`${label} 不存在或不是目录：${directory}`);
    }
}

function assertNoValidationOnlyConfig(sourceRoot) {
    const matches = [];
    scanTextFiles(sourceRoot, (filePath, content) => {
        if (content.includes("native-hot-update-validation")
            || /"validationAutoQuit"\s*:\s*true/.test(content)) {
            matches.push(path.relative(sourceRoot, filePath).replace(/\\/g, "/"));
        }
    });

    if (matches.length > 0) {
        throw new Error(`构建产物包含原生热更验证专用配置，禁止发布：${matches.slice(0, 5).join(", ")}`);
    }
}

function scanTextFiles(directory, visitor) {
    for (const name of fs.readdirSync(directory)) {
        if (name.startsWith(".")) {
            continue;
        }

        const fullPath = path.join(directory, name);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
            scanTextFiles(fullPath, visitor);
            continue;
        }
        if (!stat.isFile() || stat.size > 4 * 1024 * 1024 || !isScannableTextFile(fullPath)) {
            continue;
        }

        visitor(fullPath, fs.readFileSync(fullPath, "utf8"));
    }
}

function isScannableTextFile(filePath) {
    return new Set([".js", ".json", ".manifest"]).has(path.extname(filePath).toLowerCase());
}

function ensureDirectory(directory) {
    fs.mkdirSync(directory, { recursive: true });
}

function addFileToManifest(sourceRoot, filePath, assets) {
    if (path.basename(filePath) === "project.manifest" || path.basename(filePath) === "version.manifest") {
        return;
    }

    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
        return;
    }

    const key = normalizeAssetKey(sourceRoot, filePath);
    const item = {
        size: stat.size,
        md5: crypto.createHash("md5").update(fs.readFileSync(filePath)).digest("hex")
    };

    if (path.extname(filePath).toLowerCase() === ".zip") {
        item.compressed = true;
    }

    assets[key] = item;
}

function readDirectory(sourceRoot, directory, assets) {
    if (!fs.existsSync(directory)) {
        return;
    }

    for (const name of fs.readdirSync(directory)) {
        if (name.startsWith(".")) {
            continue;
        }

        const fullPath = path.join(directory, name);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
            readDirectory(sourceRoot, fullPath, assets);
        } else if (stat.isFile()) {
            addFileToManifest(sourceRoot, fullPath, assets);
        }
    }
}

function readRootFiles(sourceRoot, assets) {
    for (const name of fs.readdirSync(sourceRoot)) {
        if (name.startsWith(".")) {
            continue;
        }

        const fullPath = path.join(sourceRoot, name);
        if (fs.statSync(fullPath).isFile()) {
            addFileToManifest(sourceRoot, fullPath, assets);
        }
    }
}

function buildAssets(sourceRoot) {
    const assets = {};
    readRootFiles(sourceRoot, assets);
    for (const folderName of ["src", "assets", "jsb-adapter"]) {
        readDirectory(sourceRoot, path.join(sourceRoot, folderName), assets);
    }

    return assets;
}

function writeJson(filePath, value) {
    ensureDirectory(path.dirname(filePath));
    fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function patchMainJsSearchPathsBoot(directory) {
    const mainJsPath = path.join(directory, "main.js");
    if (!fs.existsSync(mainJsPath) || !fs.statSync(mainJsPath).isFile()) {
        return false;
    }

    let content = stripMainJsSearchPathsBoot(fs.readFileSync(mainJsPath, "utf8"));
    if (!looksLikeCocosNativeMainJs(content)) {
        const recovered = createCocosNativeMainJs(directory);
        if (!recovered) {
            throw new Error(`main.js 内容不完整，且无法从构建目录恢复：${mainJsPath}`);
        }

        content = recovered;
        console.warn(`[fl-framework] 已从构建文件恢复 main.js 原始入口：${mainJsPath}`);
    }

    if (content.includes(bootSearchPathsMarker) && content.includes(bootSearchPathsEndMarker)) {
        return false;
    }

    fs.writeFileSync(mainJsPath, `${bootSearchPathsScript}\n${content}\n${bootSearchPathsEndScript}`, "utf8");
    writeBootBootstrapFile(directory);
    console.log(`[fl-framework] 已给 main.js 写入热更搜索路径恢复逻辑：${mainJsPath}`);
    return true;
}

function writeBootBootstrapFile(directory) {
    fs.writeFileSync(path.join(directory, bootBootstrapFileName), `${bootBootstrapScript}\n`, "utf8");
}

function stripMainJsSearchPathsBoot(content) {
    const start = content.indexOf(bootSearchPathsMarker);
    if (start < 0) {
        return content;
    }

    const end = content.indexOf(bootSearchPathsEndMarker, start);
    if (end >= 0) {
        const wrappedBodyOpen = content.indexOf("})(function () {", start);
        if (wrappedBodyOpen >= start && wrappedBodyOpen < end) {
            const bodyStart = content.indexOf("\n", wrappedBodyOpen);
            if (bodyStart >= 0) {
                return content.slice(bodyStart + 1, end);
            }
        }

        const fallbackOpen = content.lastIndexOf("})()) {", end);
        if (fallbackOpen >= start) {
            const bodyStart = content.indexOf("\n", fallbackOpen);
            if (bodyStart >= 0) {
                return content.slice(bodyStart + 1, end);
            }
        }
    }

    const systemJsStart = content.indexOf("// SystemJS support.");
    if (content.trimStart().startsWith(bootSearchPathsMarker) && systemJsStart >= 0) {
        return content.slice(systemJsStart);
    }

    return content;
}

function looksLikeCocosNativeMainJs(content) {
    return content.includes("System.import") && content.includes("jsb-adapter/engine-adapter.js");
}

function createCocosNativeMainJs(directory) {
    const srcDir = path.join(directory, "src");
    const systemBundle = findBuildFile(srcDir, /^system\.bundle(?:\.[^.]+)?\.js$/);
    const importMap = findBuildFile(srcDir, /^import-map(?:\.[^.]+)?\.json$/);
    const application = findBuildFile(directory, /^application(?:\.[^.]+)?\.js$/);
    if (!systemBundle || !importMap || !application) {
        return "";
    }

    return `
// SystemJS support.
window.self = window;
require("src/${systemBundle}");

const importMapJson = jsb.fileUtils.getStringFromFile("src/${importMap}");
const importMap = JSON.parse(importMapJson);
System.warmup({
    importMap,
    importMapUrl: 'src/${importMap}',
    defaultHandler: (urlNoSchema) => {
        require(urlNoSchema.startsWith('/') ? urlNoSchema.substr(1) : urlNoSchema);
    },
});

System.import('./${application}')
.then(({ Application }) => {
    return new Application();
}).then((application) => {
    return System.import('cc').then((cc) => {
        require('jsb-adapter/engine-adapter.js');
        return application.init(cc);
    }).then(() => {
        return application.start();
    });
}).catch((err) => {
    console.error(err.toString() + ', stack: ' + err.stack);
});
`;
}

function findBuildFile(directory, pattern) {
    if (!fs.existsSync(directory) || !fs.statSync(directory).isDirectory()) {
        return "";
    }

    return fs.readdirSync(directory)
        .filter((name) => pattern.test(name) && fs.statSync(path.join(directory, name)).isFile())
        .sort()[0] || "";
}

function copyDirectoryContents(source, dest) {
    ensureDirectory(dest);
    for (const name of fs.readdirSync(source)) {
        if (name.startsWith(".")) {
            continue;
        }

        const from = path.join(source, name);
        const to = path.join(dest, name);
        const stat = fs.statSync(from);
        if (stat.isDirectory()) {
            copyDirectoryContents(from, to);
        } else if (stat.isFile()) {
            ensureDirectory(path.dirname(to));
            fs.copyFileSync(from, to);
        }
    }
}

function cleanPublishDirectory(dest) {
    ensureDirectory(dest);
    const entries = fs.readdirSync(dest, { withFileTypes: true });
    if (!isManagedPublishDirectory(dest, entries)) {
        throw new Error(`发布目录不是受管理的热更目录，拒绝清空：${dest}`);
    }

    for (const entry of entries) {
        fs.rmSync(path.join(dest, entry.name), {
            force: true,
            recursive: true
        });
    }
}

function cleanWindowsReleaseResourcesDirectory(dest) {
    const resolved = path.resolve(dest);
    if (
        path.basename(resolved) !== "Resources"
        || path.basename(path.dirname(resolved)) !== "Release"
        || path.basename(path.dirname(path.dirname(resolved))) !== "proj"
    ) {
        throw new Error(`Windows Release Resources 路径异常，拒绝清空：${resolved}`);
    }

    ensureDirectory(resolved);
    for (const entry of fs.readdirSync(resolved, { withFileTypes: true })) {
        fs.rmSync(path.join(resolved, entry.name), {
            force: true,
            recursive: true
        });
    }
}

function isManagedPublishDirectory(dest, entries) {
    if (entries.length === 0) {
        return true;
    }

    const names = new Set(entries.map((entry) => entry.name));
    return names.has(publishMarkerFileName)
        || (names.has("project.manifest") && names.has("version.manifest"));
}

function writePublishMarker(dest, manifest, releaseGate) {
    writeJson(path.join(dest, publishMarkerFileName), {
        generatedAt: new Date().toISOString(),
        releaseGate,
        version: manifest.version
    });
}

function createReleaseGate(options) {
    if (!options.releasePhase) {
        return null;
    }

    const releaseGate = {
        phase: options.releasePhase
    };
    if (options.releaseGateId) {
        releaseGate.id = options.releaseGateId;
    }
    if (options.targetVersion) {
        releaseGate.targetVersion = options.targetVersion;
    }
    if (options.targetVersionId) {
        releaseGate.targetVersionId = options.targetVersionId;
    }
    if (options.appliesToVersions.length > 0) {
        releaseGate.appliesToVersions = Array.from(new Set(options.appliesToVersions));
    }
    if (options.appliesToVersionIds.length > 0) {
        releaseGate.appliesToVersionIds = Array.from(new Set(options.appliesToVersionIds));
    }
    if (options.once != null) {
        releaseGate.once = options.once;
    }
    if (options.allowDownloadOnActivate != null) {
        releaseGate.allowDownloadOnActivate = options.allowDownloadOnActivate;
    }
    if (options.resumeDownload != null) {
        releaseGate.resumeDownload = options.resumeDownload;
    }

    return releaseGate;
}

function resolveVersionManifestVersion(options, releaseGate, manifest) {
    if (options.versionManifestVersion) {
        return options.versionManifestVersion;
    }
    if (releaseGate?.phase === "rollback" && releaseGate.targetVersion) {
        return releaseGate.targetVersion;
    }

    return manifest.version;
}

function writeManifestPair(dest, manifest, releaseGate = null, versionManifestVersion = manifest.version) {
    writeJson(path.join(dest, "project.manifest"), manifest);

    const versionManifest = {
        packageUrl: manifest.packageUrl,
        remoteManifestUrl: manifest.remoteManifestUrl,
        remoteVersionUrl: manifest.remoteVersionUrl,
        version: versionManifestVersion
    };
    if (releaseGate) {
        versionManifest[releaseGateField] = releaseGate;
    }
    writeJson(path.join(dest, "version.manifest"), versionManifest);
}

function writeLocalManifestToNativeBuild(sourceRoot, manifest, releaseGate, versionManifestVersion) {
    writeManifestPair(sourceRoot, manifest, releaseGate, versionManifestVersion);
    console.log(`[fl-framework] 已写入构建 data 本地 manifest：${path.join(sourceRoot, "project.manifest")}`);

    const releaseResources = resolveWindowsReleaseResources(sourceRoot);
    if (!releaseResources) {
        return;
    }

    cleanWindowsReleaseResourcesDirectory(releaseResources);
    copyDirectoryContents(sourceRoot, releaseResources);
    console.log(`[fl-framework] 已同步构建 data 到 Windows Release Resources：${releaseResources}`);
    patchMainJsSearchPathsBoot(releaseResources);
    writeManifestPair(releaseResources, manifest, releaseGate, versionManifestVersion);
    console.log(`[fl-framework] 已写入 Windows Release 本地 manifest：${path.join(releaseResources, "project.manifest")}`);
}

function resolveWindowsReleaseResources(sourceRoot) {
    if (path.basename(sourceRoot) !== "data") {
        return null;
    }

    const outputRoot = path.dirname(sourceRoot);
    const releaseResources = path.join(outputRoot, "proj", "Release", "Resources");
    if (!fs.existsSync(releaseResources) || !fs.statSync(releaseResources).isDirectory()) {
        return null;
    }

    return releaseResources;
}

function main() {
    const options = parseArgs(process.argv);
    assertDirectory(options.src, "Cocos native 构建 data 目录");
    assertNoValidationOnlyConfig(options.src);

    patchMainJsSearchPathsBoot(options.src);
    const manifest = createManifest(options.version, options.url);
    const releaseGate = createReleaseGate(options);
    const versionManifestVersion = resolveVersionManifestVersion(options, releaseGate, manifest);
    manifest.assets = buildAssets(options.src);
    writeManifestPair(options.dest, manifest, releaseGate, versionManifestVersion);
    if (options.copyToPublish) {
        writeLocalManifestToNativeBuild(options.src, manifest, releaseGate, versionManifestVersion);
    }

    console.log(`[fl-framework] 已生成 manifest 存档：${path.join(options.dest, "project.manifest")}`);
    console.log(`[fl-framework] 资源版本：${manifest.version}`);
    console.log(`[fl-framework] 资源数量：${Object.keys(manifest.assets).length}`);
    if (releaseGate) {
        console.log(`[fl-framework] 已写入 version.manifest 发布门控：${releaseGate.phase}`);
    }

    if (options.publish) {
        ensureDirectory(options.publish);
        if (options.copyToPublish) {
            cleanPublishDirectory(options.publish);
            copyDirectoryContents(options.src, options.publish);
            console.log(`[fl-framework] 已同步热更文件到发布目录：${options.publish}`);
        }
        writeManifestPair(options.publish, manifest, releaseGate, versionManifestVersion);
        writePublishMarker(options.publish, manifest, releaseGate);
        console.log(`[fl-framework] 已生成远端 manifest：${path.join(options.publish, "project.manifest")}`);
    }
}

try {
    main();
} catch (error) {
    console.error(`[fl-framework] 生成热更 manifest 失败：${error.message}`);
    process.exitCode = 1;
}
