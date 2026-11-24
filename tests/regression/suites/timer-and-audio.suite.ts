import * as assert from "assert";
import { AudioClip, Node } from "cc";
import { CocosAudioBackend } from "../../../adapter/cocos/audio/cocos-audio-backend";
import {
    GodotAudioBackend,
    GodotAudioStreamPlayerLike,
    godotLinearToDb
} from "../../../adapter/godot/audio/godot-audio-backend";
import { configureGodotHostBindings } from "../../../adapter/godot/runtime/godot-host-registry";
import { FLAssetHandle } from "../../../src/asset/handle/fl-asset-handle";
import { FLAssetModule } from "../../../src/asset/fl-asset-module";
import { IFLLoadAssetAgentHelper } from "../../../src/asset/i-fl-load-asset-agent-helper";
import { AudioChannel, AudioModule, NullAudioBackend } from "../../../src/audio";
import { FLFrameworkLaunch } from "../../../src/base/fl-framework-launch";
import {
    createAudioDiagnosticsProvider,
    createTimerDiagnosticsProvider,
    RuntimeDiagnosticsModule
} from "../../../src/diagnostics";
import { StorageModule, StorageScopes } from "../../../src/storage";
import { TimerCancelledException, TimerModule } from "../../../src/timer";
import { RegressionTestCase } from "./types";

function approxEqual(actual: number, expected: number, epsilon = 1e-4): void {
    assert.ok(
        Math.abs(actual - expected) <= epsilon,
        `Expected ${actual} to be within ${epsilon} of ${expected}`
    );
}

/**
 * 构建 `TimerModule` 与 `AudioModule` 跨引擎能力回归测试集。
 */
export function createTimerAndAudioRegressionCases(): RegressionTestCase[] {
    return [
        {
            name: "timer module supports pause timeScale group scale and unscaled clock",
            run: async () => {
                FLFrameworkLaunch.shutdown();
                try {
                    const timerModule = FLFrameworkLaunch.getModule(TimerModule);
                    let onceFired = 0;
                    let battleTicks = 0;
                    let uiUnscaledTicks = 0;
                    let frameCompleted = false;

                    timerModule.once(1.0, () => {
                        onceFired += 1;
                    });

                    timerModule.repeat(0.2, 4, () => {
                        battleTicks += 1;
                    }, { group: "battle", immediate: true, maxTicksPerFrame: 2 });

                    timerModule.loop(0.5, () => {
                        uiUnscaledTicks += 1;
                    }, { group: "ui", useUnscaledTime: true });

                    timerModule.everyFrame(() => {
                        // Track bounded every-frame completion
                    }, {
                        durationSeconds: 0.4,
                        onComplete: () => {
                            frameCompleted = true;
                        }
                    });

                    // Global pause freezes scaled timers, while unscaled UI timer keeps ticking!
                    timerModule.pause();
                    FLFrameworkLaunch.update(0.5, 0.5);
                    assert.equal(onceFired, 0);
                    assert.equal(battleTicks, 0);
                    assert.equal(uiUnscaledTicks, 1);

                    // Resume with global 2x speed, battle group at 0.5x (net 1.0x for battle)
                    timerModule.resume();
                    timerModule.timeScale = 2.0;
                    timerModule.setGroupTimeScale("battle", 0.5);

                    // 0.25s logic * 2.0 global = 0.5s scaled; frame timer (0.4s) finishes!
                    // Battle: immediate tick (1) + floor(0.25 / 0.2) = 1 tick => 2 ticks total
                    FLFrameworkLaunch.update(0.25, 0.25);
                    assert.equal(frameCompleted, true);
                    assert.equal(onceFired, 0);
                    assert.equal(battleTicks, 2);

                    // Pause only battle group; global once timer reaches 1.0s at next 0.25s * 2 = 0.5s
                    timerModule.pauseGroup("battle");
                    FLFrameworkLaunch.update(0.25, 0.25);
                    assert.equal(onceFired, 1);
                    assert.equal(battleTicks, 2);
                    assert.equal(uiUnscaledTicks, 2);

                    // Resume battle group and send huge hitch (5.0s): maxTicksPerFrame=2 caps single-frame catch-up
                    timerModule.resumeGroup("battle");
                    FLFrameworkLaunch.update(5.0, 0.1);
                    assert.equal(battleTicks, 4);
                } finally {
                    FLFrameworkLaunch.shutdown();
                }
            }
        },
        {
            name: "timer module supports reentrant cancel owner cleanup countdown and waitSeconds",
            run: async () => {
                FLFrameworkLaunch.shutdown();
                try {
                    const timerModule = FLFrameworkLaunch.getModule(TimerModule);
                    const executionOrder: string[] = [];

                    let handleB!: ReturnType<TimerModule["once"]>;
                    let handleC!: ReturnType<TimerModule["once"]>;

                    const handleA = timerModule.once(0, () => {
                        executionOrder.push("A");
                        handleA.cancel();
                        handleB.cancel();
                        handleC.cancel();
                        // Newly spawned timer inside update must wait until next frame!
                        timerModule.once(0, () => {
                            executionOrder.push("spawned-next-frame");
                        });
                    });
                    handleB = timerModule.once(0, () => {
                        executionOrder.push("B-should-not-run");
                    });
                    handleC = timerModule.once(0, () => {
                        executionOrder.push("C-should-not-run");
                    });
                    timerModule.once(0, () => {
                        executionOrder.push("D");
                    });

                    FLFrameworkLaunch.update(0.016, 0.016);
                    assert.deepEqual(executionOrder, ["A", "D"]);

                    FLFrameworkLaunch.update(0.016, 0.016);
                    assert.deepEqual(executionOrder, ["A", "D", "spawned-next-frame"]);

                    // Owner scoping cleanup
                    const mockUiOwner = { uiId: "BagPanel" };
                    timerModule.loop(0.1, () => {}, { owner: mockUiOwner });
                    timerModule.once(1.0, () => {}, { owner: mockUiOwner });
                    assert.equal(timerModule.cancelByOwner(mockUiOwner), 2);
                    assert.equal(timerModule.activeCount, 0);

                    // Countdown steps accurately even across multi-step frame delta
                    const remainingSteps: number[] = [];
                    let countdownDone = false;
                    timerModule.countdown(3.0, 1.0, (remaining) => {
                        remainingSteps.push(Math.round(remaining * 100) / 100);
                    }, () => {
                        countdownDone = true;
                    });
                    assert.deepEqual(remainingSteps, [3]);
                    FLFrameworkLaunch.update(2.0, 2.0);
                    assert.deepEqual(remainingSteps, [3, 2, 1]);
                    assert.equal(countdownDone, false);
                    FLFrameworkLaunch.update(1.0, 1.0);
                    assert.deepEqual(remainingSteps, [3, 2, 1, 0]);
                    assert.equal(countdownDone, true);

                    // waitSeconds normal completion + AbortSignal cancellation
                    const waitOk = timerModule.waitSeconds(0.3, { group: "cutscene" });
                    const abortListeners = new Set<() => void>();
                    const manualSignal = {
                        aborted: false,
                        addEventListener(_type: "abort", fn: () => void) {
                            abortListeners.add(fn);
                        },
                        removeEventListener(_type: "abort", fn: () => void) {
                            abortListeners.delete(fn);
                        },
                        abort() {
                            this.aborted = true;
                            for (const fn of Array.from(abortListeners)) {
                                fn();
                            }
                        }
                    };

                    const waitAbortedReject = timerModule.waitSeconds(1.0, { signal: manualSignal });
                    const waitGroupCancelSoft = timerModule.waitSeconds(1.0, {
                        group: "temp",
                        resolveOnCancel: true
                    });

                    manualSignal.abort();
                    await assert.rejects(waitAbortedReject, (err: unknown) => err instanceof TimerCancelledException);

                    timerModule.cancelGroup("temp");
                    assert.equal(await waitGroupCancelSoft, false);

                    FLFrameworkLaunch.update(0.35, 0.35);
                    assert.equal(await waitOk, true);
                } finally {
                    FLFrameworkLaunch.shutdown();
                }
            }
        },
        {
            name: "audio module supports 5-bus mixing bgm crossfade stack and voice ducking",
            run: async () => {
                FLFrameworkLaunch.shutdown();
                try {
                    const audioModule = FLFrameworkLaunch.getModule(AudioModule);
                    const backend = new NullAudioBackend();
                    audioModule.setBackend(backend);

                    audioModule.setVolume(AudioChannel.Master, 0.8);
                    audioModule.setVolume(AudioChannel.BGM, 0.5);
                    approxEqual(audioModule.getEffectiveVolume(AudioChannel.BGM), 0.4);

                    // Play lobby BGM with 0.4s fade-in
                    const lobbyHandle = audioModule.playBgm("bgm/lobby", { fadeInSeconds: 0.4 });
                    assert.equal(audioModule.currentBgmKey, "bgm/lobby");
                    approxEqual(backend.getVoiceVolume(lobbyHandle.playId), 0);

                    FLFrameworkLaunch.update(0.2, 0.2);
                    approxEqual(backend.getVoiceVolume(lobbyHandle.playId), 0.2);

                    FLFrameworkLaunch.update(0.2, 0.2);
                    approxEqual(backend.getVoiceVolume(lobbyHandle.playId), 0.4);

                    // Calling playBgm with same track reuses active instance without restarting
                    const sameLobbyHandle = audioModule.playBgm("bgm/lobby");
                    assert.equal(sameLobbyHandle.playId, lobbyHandle.playId);
                    assert.equal(backend.activeVoiceCount, 1);

                    // Push boss BGM with 0.5s crossfade: both voices exist during crossfade, then old stops!
                    const bossHandle = audioModule.pushBgm("bgm/boss", { crossfadeSeconds: 0.5 });
                    assert.notEqual(bossHandle.playId, lobbyHandle.playId);
                    assert.equal(backend.activeVoiceCount, 2);

                    FLFrameworkLaunch.update(0.25, 0.25);
                    approxEqual(backend.getVoiceVolume(lobbyHandle.playId), 0.2);
                    approxEqual(backend.getVoiceVolume(bossHandle.playId), 0.2);

                    FLFrameworkLaunch.update(0.3, 0.3);
                    assert.equal(backend.activeVoiceCount, 1);
                    approxEqual(backend.getVoiceVolume(bossHandle.playId), 0.4);

                    // Play voice with ducking: BGM ducks from 0.4 -> 0.4 * 0.35 = 0.14, then restores on voice end
                    const voiceHandle = audioModule.playVoice("voice/intro", { duckBgm: true });
                    FLFrameworkLaunch.update(0.5, 0.5);
                    approxEqual(backend.getVoiceVolume(bossHandle.playId), 0.4 * 0.35);

                    backend.simulateEnded(voiceHandle.playId);
                    FLFrameworkLaunch.update(0.5, 0.5);
                    approxEqual(backend.getVoiceVolume(bossHandle.playId), 0.4);

                    // Pop BGM restores lobby track
                    const restored = audioModule.popBgm(0);
                    assert.ok(restored);
                    assert.equal(audioModule.currentBgmKey, "bgm/lobby");
                } finally {
                    FLFrameworkLaunch.shutdown();
                }
            }
        },
        {
            name: "audio module enforces sfx cooldown concurrency priority eviction and blur pause",
            run: async () => {
                FLFrameworkLaunch.shutdown();
                try {
                    const audioModule = FLFrameworkLaunch.getModule(AudioModule);
                    const backend = new NullAudioBackend();
                    audioModule.setBackend(backend);

                    // Cooldown throttle (default 0.03s) blocks same-frame duplicate SFX
                    const hit1 = audioModule.playSfx("sfx/hit");
                    const hit2Dropped = audioModule.playSfx("sfx/hit");
                    assert.ok(hit1.playId > 0);
                    assert.equal(hit2Dropped.playId, 0);

                    FLFrameworkLaunch.update(0.05, 0.05);
                    const hit3Allowed = audioModule.playSfx("sfx/hit");
                    assert.ok(hit3Allowed.playId > 0);
                    audioModule.stopAll();

                    // Concurrency cap & priority eviction
                    audioModule.setChannelMaxInstances(AudioChannel.SFX, 2);
                    const lowPrio = audioModule.playSfx("sfx/footstep", { priority: 1, minIntervalSeconds: 0 });
                    const highPrio = audioModule.playSfx("sfx/explosion", { priority: 10, minIntervalSeconds: 0 });
                    assert.equal(audioModule.activeInstanceCount, 2);

                    // Incoming priority 0 < lowest active priority (1) => dropped!
                    const rejected = audioModule.playSfx("sfx/ambient_leaf", { priority: 0, minIntervalSeconds: 0 });
                    assert.equal(rejected.playId, 0);
                    assert.equal(lowPrio.isPlaying, true);

                    // Incoming priority 5 >= lowest active priority (1) => evicts lowPrio, keeps highPrio!
                    const accepted = audioModule.playSfx("sfx/crit", { priority: 5, minIntervalSeconds: 0 });
                    assert.ok(accepted.playId > 0);
                    assert.equal(lowPrio.isPlaying, false);
                    assert.equal(highPrio.isPlaying, true);

                    // User-paused sound stays paused across app blur/focus cycle
                    highPrio.pause();
                    assert.equal(highPrio.isPaused, true);
                    assert.equal(accepted.isPaused, false);

                    audioModule.setAppFocused(false);
                    assert.equal(accepted.isPaused, true);

                    audioModule.setAppFocused(true);
                    assert.equal(accepted.isPaused, false);
                    assert.equal(highPrio.isPaused, true);
                } finally {
                    FLFrameworkLaunch.shutdown();
                }
            }
        },
        {
            name: "audio module integrates with storage asset race guard diagnostics and engine backends",
            run: async () => {
                FLFrameworkLaunch.shutdown();
                try {
                    // 1. Storage persistence round-trip
                    const storageModule = FLFrameworkLaunch.getModule(StorageModule);
                    const audioModule = FLFrameworkLaunch.getModule(AudioModule);
                    audioModule.bindStorage(storageModule, {
                        storageKey: "test.audio",
                        scope: StorageScopes.global()
                    });
                    audioModule.setVolume(AudioChannel.BGM, 0.25);
                    audioModule.setMuted(AudioChannel.Voice, true);

                    const savedJson = storageModule.getString("test.audio", StorageScopes.global());
                    assert.ok(savedJson);

                    // Re-create audio state and verify restore from storage
                    audioModule.setVolume(AudioChannel.BGM, 1.0);
                    audioModule.setMuted(AudioChannel.Voice, false);
                    storageModule.setString("test.audio", savedJson!, StorageScopes.global());
                    audioModule.bindStorage(storageModule, {
                        storageKey: "test.audio",
                        scope: StorageScopes.global()
                    });
                    approxEqual(audioModule.getVolume(AudioChannel.BGM), 0.25);
                    assert.equal(audioModule.isMuted(AudioChannel.Voice), true);
                    audioModule.unbindStorage();
                    audioModule.setVolume(AudioChannel.BGM, 1.0);
                    audioModule.setMuted(AudioChannel.Voice, false);

                    // 2. FLAssetModule async clip loading & cancel-before-loaded race safety
                    const pendingResolvers = new Map<string, () => void>();
                    const mockClips = new Map<string, AudioClip>([
                        ["bgm/first", new AudioClip()],
                        ["bgm/second", new AudioClip()]
                    ]);
                    const assetModule = FLFrameworkLaunch.getModule(FLAssetModule);
                    const helper: IFLLoadAssetAgentHelper = {
                        loadAsset() {},
                        loadAssetAsync<T>(_bundle: string, assetName: string): Promise<FLAssetHandle<T>> {
                            return new Promise<FLAssetHandle<T>>((resolve) => {
                                pendingResolvers.set(assetName, () => {
                                    resolve(FLAssetHandle.create<T>(mockClips.get(assetName) ?? new AudioClip(), 0.01, null as unknown as Error));
                                });
                            });
                        },
                        loadPrefab() {},
                        async loadPrefabAsync() {
                            return FLAssetHandle.create(new Object(), 0, null as unknown as Error);
                        },
                        loadRemote() {},
                        async loadRemoteAsync<T>() {
                            return {} as T;
                        },
                        loadBundle() {},
                        async loadBundleAsync<T>() {
                            return {} as T;
                        }
                    } as unknown as IFLLoadAssetAgentHelper;
                    assetModule.addLoadAssetAgentHelper(helper);
                    audioModule.setAssetModule(assetModule, "audio", AudioClip);

                    // CocosAudioBackend integration
                    const cocosRoot = new Node("Canvas");
                    const cocosBackend = new CocosAudioBackend({ hostRoot: cocosRoot });
                    audioModule.setBackend(cocosBackend);

                    // Start bgm/first, then immediately switch to bgm/second BEFORE bgm/first finishes loading!
                    audioModule.playBgm("bgm/first");
                    const secondBgm = audioModule.playBgm("bgm/second");

                    pendingResolvers.get("bgm/first")?.();
                    await new Promise<void>((resolve) => setImmediate(resolve));
                    // Stale bgm/first must NOT retain an active lease!
                    const firstRecord = assetModule.getAssetRecordInfo("asset:audio:bgm/first:AudioClip");
                    assert.equal(firstRecord?.refCount ?? 0, 0);

                    pendingResolvers.get("bgm/second")?.();
                    await new Promise<void>((resolve) => setImmediate(resolve));
                    const secondRecord = assetModule.getAssetRecordInfo("asset:audio:bgm/second:AudioClip");
                    assert.equal(secondRecord?.refCount, 1);
                    assert.equal(secondBgm.isPlaying, true);

                    secondBgm.stop();
                    assert.equal(assetModule.getAssetRecordInfo("asset:audio:bgm/second:AudioClip")?.refCount, 0);

                    // 3. GodotAudioBackend pure-JS AudioStreamPlayer pooling & dB conversion
                    assert.equal(godotLinearToDb(0), -80);
                    assert.equal(godotLinearToDb(1), 0);
                    approxEqual(godotLinearToDb(0.5), 20 * Math.log10(0.5), 1e-3);

                    const createdPlayers: Array<GodotAudioStreamPlayerLike & { triggerFinished: () => void }> = [];
                    configureGodotHostBindings({
                        createAudioPlayer(nodeName: string) {
                            const listeners = new Set<() => void>();
                            const player: GodotAudioStreamPlayerLike & { triggerFinished: () => void } = {
                                name: nodeName,
                                stream: null,
                                volume_db: 0,
                                pitch_scale: 1,
                                stream_paused: false,
                                finished: {
                                    connect(cb) {
                                        listeners.add(cb);
                                    },
                                    disconnect(cb) {
                                        listeners.delete(cb);
                                    },
                                    is_connected(cb) {
                                        return listeners.has(cb);
                                    }
                                },
                                play() {},
                                stop() {},
                                queue_free() {},
                                triggerFinished() {
                                    for (const cb of Array.from(listeners)) {
                                        cb();
                                    }
                                }
                            };
                            createdPlayers.push(player);
                            return player;
                        }
                    });

                    audioModule.setAssetModule(null);
                    const godotBackend = new GodotAudioBackend({ resourceLoader: null });
                    audioModule.setBackend(godotBackend);

                    let sfxCompletedNormally = false;
                    const sfxHandle = audioModule.playSfx(
                        { assetKey: "sfx/slash", clip: { streamId: 1 } },
                        {
                            volume: 0.5,
                            minIntervalSeconds: 0,
                            onComplete(normal) {
                                sfxCompletedNormally = normal;
                            }
                        }
                    );
                    assert.equal(createdPlayers.length, 1);
                    approxEqual(createdPlayers[0].volume_db ?? 0, godotLinearToDb(0.5), 1e-3);

                    // Trigger Godot signal finished -> recycles player into idle pool!
                    createdPlayers[0].triggerFinished();
                    assert.equal(sfxCompletedNormally, true);
                    assert.equal(sfxHandle.isPlaying, false);
                    assert.equal(godotBackend.idlePlayerCount, 1);

                    // Next SFX reuses pooled AudioStreamPlayer instead of creating a second one!
                    audioModule.playSfx({ assetKey: "sfx/slash2", clip: { streamId: 2 } }, { minIntervalSeconds: 0 });
                    assert.equal(createdPlayers.length, 1);
                    assert.equal(godotBackend.idlePlayerCount, 0);

                    // 4. Optional Timer & Audio Diagnostics Providers
                    FLFrameworkLaunch.getModule(TimerModule).once(5.0, () => {}, { tag: "diag-test" });
                    const diag = FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
                    diag.registerProvider(createTimerDiagnosticsProvider());
                    diag.registerProvider(createAudioDiagnosticsProvider());
                    const snap = diag.captureSnapshot();
                    assert.ok(snap.sections.some((s) => s.id === "timer"));
                    assert.ok(snap.sections.some((s) => s.id === "audio"));
                } finally {
                    configureGodotHostBindings(null);
                    FLFrameworkLaunch.shutdown();
                }
            }
        }
    ];
}
