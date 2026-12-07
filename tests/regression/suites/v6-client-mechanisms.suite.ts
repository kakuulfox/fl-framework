import * as assert from "node:assert/strict";

import {
    FLFrameworkLaunch,
    FLFrameworkModule,
    FLLowMemoryLevel,
    GameClock,
    GuideModule,
    RuntimeDiagnosticsModule,
    StorageModule,
    TimerModule,
    http,
    localization,
    objectPool,
    timer
} from "../../../src/fl-framework-core";
import { DataTableModule } from "../../../src/entries/subpaths/fl-framework.datatable";
import {
    FLHotUpdateService,
    HotUpdateSpeedTracker,
    formatHotUpdateEta,
    formatHotUpdateSpeed,
    type HotUpdateBackend,
    type HotUpdateCheckResult,
    type HotUpdateDownloadRequest,
    type HotUpdateDownloadResult,
    type HotUpdateProgress,
    type HotUpdateProgressReporter,
    type HotUpdateVersionInfo,
    type HotUpdateVersionStore
} from "../../../src/entries/subpaths/fl-framework.hot-update.core";
import {
    RuntimeCommandRegistry,
    installRuntimeProfiler,
    parseRuntimeCommandLine
} from "../../../src/entries/subpaths/fl-framework.profiler";
import { RegressionTestCase } from "./types";

class PooledTestItem extends objectPool.FLObjectBase {
    public released = false;
    public constructor(name: string, target: object) {
        super();
        this.init(target, name);
    }
    public override release(_isShutdown: boolean): void {
        this.released = true;
    }
}

class SpyUpdatableModule extends FLFrameworkModule {
    public updateCalls = 0;
    public lowMemoryLevels: FLLowMemoryLevel[] = [];

    public override get priority(): number {
        return 25;
    }

    public override update(): void {
        this.updateCalls++;
    }

    public override onLowMemory(level: FLLowMemoryLevel): void {
        this.lowMemoryLevels.push(level);
    }
}

class SpyStaticModule extends FLFrameworkModule {
    public updateCalls = 0;

    public override get needsUpdate(): boolean {
        return false;
    }

    public override update(): void {
        this.updateCalls++;
    }

    public override onLowMemory(): void {
        throw new Error("simulated low-memory failure");
    }
}

async function testLaunchUpdatableSeparationAndLowMemoryBroadcast(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    const baseSession = FLFrameworkLaunch.sessionVersion;

    const storageMod = FLFrameworkLaunch.getModule(StorageModule);
    const tableMod = FLFrameworkLaunch.getModule(DataTableModule);
    const i18nMod = FLFrameworkLaunch.getModule(localization.LocalizationModule);
    const guideMod = FLFrameworkLaunch.getModule(GuideModule);
    const diagMod = FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
    const spyStatic = FLFrameworkLaunch.getModule(SpyStaticModule);
    const spyUpdatable = FLFrameworkLaunch.getModule(SpyUpdatableModule);
    const timerMod = FLFrameworkLaunch.getModule(TimerModule);
    const poolMod = FLFrameworkLaunch.getModule(objectPool.FLObjectPoolModule);
    const httpMod = FLFrameworkLaunch.getModule(http.HttpModule);

    assert.equal(storageMod.needsUpdate, false);
    assert.equal(tableMod.needsUpdate, false);
    assert.equal(i18nMod.needsUpdate, false);
    assert.equal(guideMod.needsUpdate, false);
    assert.equal(diagMod.needsUpdate, false);

    const modSnap = FLFrameworkLaunch.dumpModuleDiagnosticsSnapshot();
    assert.equal(modSnap.moduleCount, 10);
    assert.equal(modSnap.updatableModuleCount, 4); // SpyUpdatable, TimerModule, FLObjectPoolModule, HttpModule

    // Run 5 frame ticks: static modules must never have update() invoked
    for (let i = 0; i < 5; i++) {
        FLFrameworkLaunch.update(0.016, 0.016);
    }
    assert.equal(spyStatic.updateCalls, 0);
    assert.equal(spyUpdatable.updateCalls, 5);
    assert.ok(timerMod);

    // Seed an unused pooled object and HTTP response cache to verify unified notifyLowMemory
    const itemPool = poolMod.createSingleSpawnObjectPool(PooledTestItem, "lowmem-pool");
    const pooledItem = new PooledTestItem("item-1", { id: 1 });
    itemPool.register(pooledItem, false);
    assert.equal(itemPool.count, 1);

    httpMod.setTransportBackend({
        async send() {
            return {
                status: http.HttpCodeEnum.SUCCESS,
                data: { ok: true },
                headers: {},
                httpStatus: 200,
                statusText: "OK"
            };
        }
    });
    const p1 = httpMod.get("https://example.com/a", "json", undefined, 3000, 60_000);
    const p2 = httpMod.get("https://example.com/b", "json", undefined, 3000, 60_000);
    FLFrameworkLaunch.update(0.016, 0.016);
    await Promise.all([p1, p2]);
    // 调整回上面统计的预期：此处额外执行了 1 次 update
    assert.equal(spyUpdatable.updateCalls, 6);
    assert.equal(spyStatic.updateCalls, 0);

    // Even when SpyStaticModule throws inside onLowMemory, other modules still receive the broadcast
    const criticalRes = FLFrameworkLaunch.notifyLowMemory("critical");
    assert.equal(criticalRes.level, "critical");
    assert.equal(criticalRes.errorCount, 1);
    assert.equal(criticalRes.handledModules.includes("SpyUpdatableModule"), true);
    assert.equal(criticalRes.handledModules.includes("FLObjectPoolModule"), true);
    assert.equal(criticalRes.handledModules.includes("HttpModule"), true);
    assert.deepEqual(spyUpdatable.lowMemoryLevels, ["critical"]);
    assert.equal(itemPool.count, 0);
    assert.equal(pooledItem.released, true);

    FLFrameworkLaunch.shutdown();
    assert.equal(FLFrameworkLaunch.sessionVersion, baseSession + 1);
}

async function testParameterizedGameClockAndResetCalendar(): Promise<void> {
    // 固定结算时区 UTC+8 (480 分钟)，凌晨 05:00 刷新，周一 (1) 为周起点
    const rule: timer.ResetScheduleOptions = {
        resetHour: 5,
        resetMinute: 0,
        utcOffsetMinutes: 480,
        weekStartDay: 1
    };

    // 2026-12-07 为周一；构造 UTC+8 下的时间点：
    // 2026-12-07 04:59:59 UTC+8 = 2026-12-06T20:59:59.000Z
    const monBefore5am = Date.parse("2026-12-06T20:59:59.000Z");
    // 2026-12-07 05:00:00 UTC+8 = 2026-12-06T21:00:00.000Z
    const monAt5am = Date.parse("2026-12-06T21:00:00.000Z");
    // 2026-12-06 12:00:00 UTC+8 (周日中午) = 2026-12-06T04:00:00.000Z
    const sunNoon = Date.parse("2026-12-06T04:00:00.000Z");

    // 周一 04:59:59 仍归属周日逻辑结算日与上一结算周
    assert.equal(timer.isSameResetDay(sunNoon, monBefore5am, rule), true);
    assert.equal(timer.isSameResetDay(monBefore5am, monAt5am, rule), false);
    assert.equal(timer.getCrossedResetDays(sunNoon, monBefore5am, rule), 0);
    assert.equal(timer.getCrossedResetDays(monBefore5am, monAt5am, rule), 1);

    // 跨周判定（周一 05:00 切换新周）
    assert.equal(timer.isSameResetWeek(sunNoon, monBefore5am, rule), true);
    assert.equal(timer.isSameResetWeek(monBefore5am, monAt5am, rule), false);
    assert.equal(timer.getCrossedResetWeeks(sunNoon, monAt5am, rule), 1);

    // 距离下次日刷新与周刷新秒数
    assert.equal(timer.getNextDailyResetMs(monBefore5am, rule), monAt5am);
    assert.equal(timer.getSecondsUntilNextDailyReset(monBefore5am, rule), 1);
    assert.equal(timer.getSecondsUntilNextDailyReset(monAt5am, rule), 86400);
    assert.equal(timer.getNextWeeklyResetMs(monBefore5am, rule), monAt5am);
    assert.equal(timer.getSecondsUntilNextWeeklyReset(monAt5am, rule), 7 * 86400);

    // 跨月判定：2026-02-01 04:30 UTC+8 仍属于 1 月结算月，05:00 进入 2 月结算月
    const feb1Before5am = Date.parse("2026-01-31T20:30:00.000Z");
    const feb1At5am = Date.parse("2026-01-31T21:00:00.000Z");
    const jan31Noon = Date.parse("2026-01-31T04:00:00.000Z");
    assert.equal(timer.isSameResetMonth(jan31Noon, feb1Before5am, rule), true);
    assert.equal(timer.isSameResetMonth(feb1Before5am, feb1At5am, rule), false);

    // GameClock 单调时钟锚定（防系统挂钟被篡改跳变）
    let fakeWallMs = 1_700_000_000_000;
    let fakeMonoMs = 10_000;
    const clock = new GameClock(rule, {
        wallNowMs: () => fakeWallMs,
        monotonicNowMs: () => fakeMonoMs
    });
    assert.equal(clock.isSynced, false);
    assert.equal(clock.nowMs(), fakeWallMs);

    clock.syncTimeMs(monBefore5am);
    assert.equal(clock.isSynced, true);

    // 即使玩家把手机系统时间往后调了 10 天，nowMs 只跟随单调时钟前进 2 秒
    fakeWallMs += 10 * 86_400_000;
    fakeMonoMs += 2_000;
    assert.equal(clock.nowMs(), monBefore5am + 2_000);
    assert.equal(clock.isSameResetDayAsNow(monBefore5am), false);
    assert.equal(clock.getCrossedResetDaysToNow(monBefore5am), 1);
}

async function testHotUpdateSpeedTrackerAndServiceEnrichment(): Promise<void> {
    const tracker = new HotUpdateSpeedTracker({ maxSamples: 8, windowMs: 2000 });
    tracker.reset(1000);

    // 模拟断点续传启动瞬间已有 4 MB 本地缓存：实时网速不应虚高
    const baseSnap = tracker.recordResumedBaseline(4 * 1024 * 1024, 6 * 1024 * 1024, 1005);
    assert.equal(baseSnap.bytesPerSecond, 0);
    assert.equal(baseSnap.etaSeconds, null);

    // 随后 1 秒真实下载了 1 MB（累计 5 MB / 6 MB），剩余 1 MB -> 速度 ~1 MB/s，剩余 1s
    const snap1 = tracker.sample(5 * 1024 * 1024, 6 * 1024 * 1024, 2005);
    assert.equal(snap1.bytesPerSecond > 900_000 && snap1.bytesPerSecond < 1_150_000, true);
    assert.equal(snap1.etaSeconds, 1);

    assert.equal(formatHotUpdateSpeed(0), "0 B/s");
    assert.equal(formatHotUpdateSpeed(512 * 1024), "512 KB/s");
    assert.equal(formatHotUpdateSpeed(2.5 * 1024 * 1024), "2.50 MB/s");
    assert.equal(formatHotUpdateEta(null), "--:--");
    assert.equal(formatHotUpdateEta(65), "01:05");
    assert.equal(formatHotUpdateEta(3661), "01:01:01");

    // 验证 FLHotUpdateService 对后端上报 0 网速的进度自动补齐 bytesPerSecond 与 etaSeconds
    let fakeNow = 50_000;
    const versions = new Map<string, HotUpdateVersionInfo>();
    let activeState: any = null;
    const store: HotUpdateVersionStore = {
        getVersion: async (id) => versions.get(id) ?? null,
        saveVersion: async (v) => { versions.set(v.versionId, v); },
        listVersions: async () => Array.from(versions.values()),
        deleteVersion: async (id) => versions.delete(id),
        getActiveState: async () => activeState,
        writeActiveState: async (s) => { activeState = s; },
        clearActiveState: async () => { activeState = null; }
    };

    const backend: HotUpdateBackend = {
        async checkForUpdate(): Promise<HotUpdateCheckResult> {
            return {
                supported: true,
                hasUpdate: true,
                localVersion: "1.0.0",
                remoteVersion: "1.1.0",
                remoteVersionId: "v_1.1.0",
                totalFiles: 2,
                totalBytes: 2000,
                forceUpdate: false,
                preloadAllowed: true,
                manifest: { version: "1.1.0" }
            };
        },
        async downloadUpdate(req: HotUpdateDownloadRequest, report: HotUpdateProgressReporter): Promise<HotUpdateDownloadResult> {
            fakeNow += 500;
            report({
                phase: "download_assets",
                downloadedFiles: 1,
                totalFiles: 2,
                downloadedBytes: 1000,
                totalBytes: 2000,
                percentByFile: 0.5,
                percentByBytes: 0.5,
                currentAssetId: "a.bin",
                speedBytesPerSecond: 0,
                estimatedRemainingSeconds: null,
                isResuming: false,
                retryCount: 0
            });
            fakeNow += 500;
            report({
                phase: "download_assets",
                downloadedFiles: 2,
                totalFiles: 2,
                downloadedBytes: 2000,
                totalBytes: 2000,
                percentByFile: 1,
                percentByBytes: 1,
                currentAssetId: "b.bin",
                speedBytesPerSecond: 0,
                estimatedRemainingSeconds: null,
                isResuming: false,
                retryCount: 0
            });
            return {
                versionId: req.versionId,
                version: "1.1.0",
                manifestHash: "hash_110",
                totalFiles: 2,
                totalBytes: 2000,
                downloadedFiles: 2,
                downloadedBytes: 2000,
                searchPaths: [],
                resumed: false,
                failedAssets: [],
                manifest: { version: "1.1.0" }
            };
        }
    };

    const service = new FLHotUpdateService({
        appId: "test-app",
        channel: "dev",
        backend,
        versionStore: store,
        now: () => fakeNow
    });

    const seenProgress: HotUpdateProgress[] = [];
    service.onProgress((p) => seenProgress.push(p));

    await service.checkForUpdate();
    await service.preDownload();

    assert.equal(seenProgress.length, 2);
    assert.equal(seenProgress[0].bytesPerSecond, 2000);
    assert.equal(seenProgress[0].speedBytesPerSecond, 2000);
    assert.equal(seenProgress[0].etaSeconds, 1);
    assert.equal(seenProgress[1].etaSeconds, 0);
}

async function testProfilerCommandRegistryAndInspectorIntegration(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    assert.deepEqual(
        parseRuntimeCommandLine("grant_item \"iron sword\" 'lv 5' 10"),
        ["grant_item", "iron sword", "lv 5", "10"]
    );

    const standalone = new RuntimeCommandRegistry();
    assert.equal(standalone.hasCommand("help"), true);
    assert.equal(standalone.hasCommand("modules"), true);
    assert.equal(standalone.hasCommand("lowmem"), true);

    const profiler = installRuntimeProfiler();
    let grantedLog = "";
    const disposeCmd = profiler.registerCommand({
        name: "grant_gold",
        aliases: ["gg"],
        description: "Test gold command",
        usage: "grant_gold <amount>",
        presets: ["grant_gold 1000"],
        handler: (args, ctx) => {
            grantedLog = `gold+${args[0] ?? "0"}`;
            ctx.print(`Granted ${grantedLog}`);
        }
    });

    assert.equal(profiler.getCommandSuggestions("gr").includes("grant_gold"), true);
    assert.equal(profiler.getCommandSuggestions("g").includes("gg"), true);

    // 通过命令别名直接执行
    const res1 = profiler.executeCommand("gg 500");
    assert.equal(res1.handled, true);
    assert.equal(res1.success, true);
    assert.equal(grantedLog, "gold+500");

    // 通过 Inspector View 与 executeInspectorAction 执行预设按钮与自由输入
    const view = profiler.captureInspectorView({ panelId: "commands" });
    assert.equal(view.selectedPanelId, "commands");
    assert.equal(view.actions.some((a) => a.id === "commands.execute" && a.requiresValue === true), true);
    assert.equal(view.actions.some((a) => a.label === "grant_gold 1000"), true);

    const presetAction = view.actions.find((a) => a.label === "grant_gold 1000")!;
    const actionRes = profiler.executeInspectorAction({ actionId: presetAction.id });
    assert.equal(actionRes.success, true);
    assert.equal(grantedLog, "gold+1000");

    const customActionRes = profiler.executeInspectorAction({
        actionId: "commands.execute",
        value: "modules"
    });
    assert.equal(customActionRes.success, true);
    assert.equal(Boolean(customActionRes.text?.includes("RuntimeProfilerModule")), true);

    // 异步命令执行测试
    profiler.registerCommand({
        name: "async_ping",
        handler: async (args) => {
            await Promise.resolve();
            return `pong:${args[0] ?? "ok"}`;
        }
    });
    const asyncRes = await profiler.executeCommandAsync("async_ping fast");
    assert.equal(asyncRes.success, true);
    assert.equal(asyncRes.message, "pong:fast");

    disposeCmd();
    assert.equal(profiler.commands.hasCommand("grant_gold"), false);
    assert.equal(profiler.commands.hasCommand("gg"), false);

    FLFrameworkLaunch.shutdown();
}

export function createV6ClientMechanismsRegressionCases(): RegressionTestCase[] {
    return [
        {
            name: "v6-launch-updatable-separation-and-low-memory-broadcast",
            run: testLaunchUpdatableSeparationAndLowMemoryBroadcast
        },
        {
            name: "v6-parameterized-game-clock-and-reset-calendar",
            run: testParameterizedGameClockAndResetCalendar
        },
        {
            name: "v6-hot-update-sliding-window-speed-and-eta",
            run: testHotUpdateSpeedTrackerAndServiceEnrichment
        },
        {
            name: "v6-profiler-command-registry-and-inspector-panel",
            run: testProfilerCommandRegistryAndInspectorIntegration
        }
    ];
}
