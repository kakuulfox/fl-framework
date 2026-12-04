import type { Constructor } from "../base/data-struct/type";
import { FLLogger } from "../base/fl-logger";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import type { FLAssetHandle } from "../asset/handle/fl-asset-handle";
import type { IFLAssetModule } from "../asset/i-fl-asset-module";
import type { IAssetScope } from "../asset/interface/i-asset-scope";
import type { StorageModule } from "../storage/storage-module";
import { StorageScopes, StorageScopeInput } from "../storage/storage-scope";
import {
    AudioAssetSource,
    AudioBundleAssetDescriptor,
    AudioChannel,
    AudioChannelName,
    AudioChannelStateSnapshot,
    AudioClipLoader,
    AudioDiagnosticsSnapshot,
    AudioDirectClipDescriptor,
    AudioInstanceDiagnosticsInfo,
    AudioPlayOptions,
    AudioStorageBindingOptions,
    BgmPlayOptions,
    IAudioBackend,
    IAudioHandle,
    IAudioModule,
    PersistedAudioSettings,
    SfxPlayOptions,
    VoicePlayOptions
} from "./audio-types";
import { NullAudioBackend } from "./null-audio-backend";

const DEFAULT_STORAGE_KEY = "audio.settings";
const DEFAULT_AUDIO_BUNDLE = "audio";
const DEFAULT_SFX_COOLDOWN_SECONDS = 0.03;
const DEFAULT_DUCK_TARGET_VOLUME = 0.35;
const DEFAULT_DUCK_ATTACK_SECONDS = 0.12;
const DEFAULT_DUCK_RELEASE_SECONDS = 0.25;

type ChannelState = {
    name: string;
    volume: number;
    muted: boolean;
    maxInstances: number;
    activeCount: number;
};

type BgmStackEntry = {
    source: AudioAssetSource;
    options?: BgmPlayOptions;
};

type AudioInstanceState = {
    playId: number;
    channel: string;
    source: AudioAssetSource;
    assetKey: string;
    owner: object | string | null;
    priority: number;
    instanceVolume: number;
    pitch: number;
    pan: number;
    loop: boolean;
    startTimeSeconds: number;
    duckBgm: boolean;
    userPaused: boolean;
    focusPaused: boolean;
    isLoading: boolean;
    backendStarted: boolean;
    backendToken: unknown;
    disposed: boolean;

    fadeFactor: number;
    fadeStartFactor: number;
    fadeTargetFactor: number;
    fadeDuration: number;
    fadeElapsed: number;
    isFading: boolean;
    stopAfterFade: boolean;

    lastAppliedVolume: number;
    assetRelease: (() => void) | null;
    onComplete: ((completedNormally: boolean) => void) | null;
};

class AudioHandleImpl implements IAudioHandle {
    constructor(
        private readonly _module: AudioModule,
        public readonly playId: number,
        public readonly assetKey: string,
        public readonly channel: AudioChannelName
    ) {
    }

    public get isPlaying(): boolean {
        return this._module.isPlaying(this.playId);
    }

    public get isPaused(): boolean {
        return this._module.isInstancePaused(this.playId);
    }

    public stop(fadeOutSeconds = 0): void {
        this._module.stop(this.playId, fadeOutSeconds);
    }

    public pause(): void {
        this._module.pause(this.playId);
    }

    public resume(): void {
        this._module.resume(this.playId);
    }

    public setVolume(volume: number): void {
        this._module.setInstanceVolume(this.playId, volume);
    }

    public setPitch(pitch: number): void {
        this._module.setInstancePitch(this.playId, pitch);
    }
}

class DroppedAudioHandleImpl implements IAudioHandle {
    public readonly playId = 0;
    public readonly isPlaying = false;
    public readonly isPaused = false;

    constructor(
        public readonly assetKey: string,
        public readonly channel: AudioChannelName
    ) {
        Object.freeze(this);
    }

    public stop(): void {}
    public pause(): void {}
    public resume(): void {}
    public setVolume(): void {}
    public setPitch(): void {}
}

const DROPPED_HANDLE_CACHE = new Map<string, IAudioHandle>();
const MAX_DROPPED_HANDLE_CACHE = 128;

function createDroppedHandle(assetKey: string, channel: AudioChannelName): IAudioHandle {
    const cacheKey = `${channel}:${assetKey}`;
    let handle = DROPPED_HANDLE_CACHE.get(cacheKey);
    if (!handle) {
        if (DROPPED_HANDLE_CACHE.size >= MAX_DROPPED_HANDLE_CACHE) {
            const firstKey = DROPPED_HANDLE_CACHE.keys().next().value;
            if (firstKey !== undefined) {
                DROPPED_HANDLE_CACHE.delete(firstKey);
            }
        }
        handle = new DroppedAudioHandleImpl(assetKey, channel);
        DROPPED_HANDLE_CACHE.set(cacheKey, handle);
    }
    return handle;
}

function isDirectClipDescriptor(source: AudioAssetSource): source is AudioDirectClipDescriptor {
    return typeof source === "object" && source !== null && "clip" in source && source.clip != null;
}

function isBundleAssetDescriptor(source: AudioAssetSource): source is AudioBundleAssetDescriptor {
    return typeof source === "object" && source !== null && "assetPath" in source;
}

/**
 * 跨引擎通用音频管理模块。
 * 提供五路标准混音总线、BGM 交叉淡入淡出与栈恢复、语音自动压低 BGM（Ducking）、SFX 节流与并发淘汰、以及与 `FLAssetModule` / `StorageModule` 的自动协同。
 */
export class AudioModule extends FLFrameworkModule implements IAudioModule {
    private _backend: IAudioBackend = new NullAudioBackend();
    private _assetModule: IFLAssetModule | null = null;
    private _assetScope: IAssetScope | null = null;
    private _defaultBundle = DEFAULT_AUDIO_BUNDLE;
    private _defaultAssetType: Constructor<Object> = Object;
    private _useAssetModuleForStringSource = false;
    private _clipLoader: AudioClipLoader | null = null;

    private _storageModule: StorageModule | null = null;
    private _storageKey = DEFAULT_STORAGE_KEY;
    private _storageScope: StorageScopeInput = StorageScopes.global();

    private readonly _channels = new Map<string, ChannelState>();
    private readonly _activeInstances = new Map<number, AudioInstanceState>();
    private readonly _lastSfxTriggerTime = new Map<string, number>();
    private readonly _bgmStack: BgmStackEntry[] = [];

    private _activeBgm: AudioInstanceState | null = null;
    private _nextPlayId = 1;
    private _lifecycleEpoch = 0;
    private _clockSeconds = 0;
    private _fadingCount = 0;
    private _duckingVoiceCount = 0;
    private _bgmDuckingFactor = 1;

    private _appFocused = true;
    private _pauseOnBlur = true;
    private _defaultSfxCooldownSeconds = DEFAULT_SFX_COOLDOWN_SECONDS;
    private _bgmDuckTargetVolume = DEFAULT_DUCK_TARGET_VOLUME;
    private _bgmDuckAttackSeconds = DEFAULT_DUCK_ATTACK_SECONDS;
    private _bgmDuckReleaseSeconds = DEFAULT_DUCK_RELEASE_SECONDS;

    /**
     * 模块轮询优先级（晚于 UI/Entity 销毁并早于 FLAssetModule 销毁，确保销毁时可安全释放持有的音频资源句柄）。
     * @returns 模块优先级数值。
     */
    public override get priority(): number {
        return 25;
    }

    /**
     * 模块诊断标识，供诊断系统松耦合发现。
     * @returns 诊断标识字符串。
     */
    public override get diagnosticModuleId(): string {
        return "audio";
    }

    /**
     * 当前底层音频播放后端。
     * @returns 音频后端实例。
     */
    public get backend(): IAudioBackend {
        return this._backend;
    }

    /**
     * 当前活动音频实例总数。
     * @returns 活动实例数。
     */
    public get activeInstanceCount(): number {
        return this._activeInstances.size;
    }

    /**
     * 当前主背景音乐逻辑键名（未播放时为 `null`）。
     * @returns 当前 BGM 键名或 `null`。
     */
    public get currentBgmKey(): string | null {
        return this._activeBgm && !this._activeBgm.disposed ? this._activeBgm.assetKey : null;
    }

    /**
     * 获取切入后台时是否自动暂停全部活动音频。
     * @returns 开启时返回 `true`。
     */
    public get pauseOnBlur(): boolean {
        return this._pauseOnBlur;
    }

    /**
     * 设置切入后台时是否自动暂停全部活动音频。
     * @param value 是否自动暂停。
     */
    public set pauseOnBlur(value: boolean) {
        this._pauseOnBlur = Boolean(value);
    }

    /**
     * 获取同键名音效的默认触发冷却时间（秒）。
     * @returns 冷却秒数。
     */
    public get defaultSfxCooldownSeconds(): number {
        return this._defaultSfxCooldownSeconds;
    }

    /**
     * 设置同键名音效的默认触发冷却时间（秒，`>= 0`）。
     * @param value 冷却秒数。
     */
    public set defaultSfxCooldownSeconds(value: number) {
        this._defaultSfxCooldownSeconds = this.clampNonNegative(value);
    }

    /**
     * 获取语音播放期间压低 BGM 的目标倍率 `[0, 1]`。
     * @returns Ducking 目标音量倍率。
     */
    public get bgmDuckTargetVolume(): number {
        return this._bgmDuckTargetVolume;
    }

    /**
     * 设置语音播放期间压低 BGM 的目标倍率 `[0, 1]`。
     * @param value 目标音量倍率 `[0, 1]`。
     */
    public set bgmDuckTargetVolume(value: number) {
        this._bgmDuckTargetVolume = this.clamp01(value);
    }

    /**
     * 初始化音频模块与五路默认混音总线。
     */
    public override init(): void {
        super.init();
        this._lifecycleEpoch += 1;
        this._appFocused = true;
        this._bgmDuckingFactor = 1;
        this._duckingVoiceCount = 0;
        this._fadingCount = 0;
        this.initDefaultChannels();
    }

    /**
     * 每帧推进音频渐入渐出与语音 Ducking 包络（无渐变活动时零遍历零分配返回）。
     * @param _elapseSeconds 逻辑帧流逝秒数。
     * @param realElapseSeconds 真实帧流逝秒数（音频渐变默认按真实秒数推进，不受战斗暂停冻结）。
     */
    public override update(_elapseSeconds: number, realElapseSeconds: number): void {
        const dt = realElapseSeconds > 0 && Number.isFinite(realElapseSeconds) ? realElapseSeconds : 0;
        this._clockSeconds += dt;

        if (dt <= 0) {
            return;
        }

        const targetDuck = this._duckingVoiceCount > 0 ? this._bgmDuckTargetVolume : 1;
        const needsDuckStep = Math.abs(this._bgmDuckingFactor - targetDuck) > 1e-5;
        if (!needsDuckStep && this._fadingCount === 0) {
            return;
        }

        if (needsDuckStep) {
            const duration = targetDuck < this._bgmDuckingFactor
                ? this._bgmDuckAttackSeconds
                : this._bgmDuckReleaseSeconds;
            if (duration <= 0) {
                this._bgmDuckingFactor = targetDuck;
            } else {
                const maxDelta = dt / duration;
                const diff = targetDuck - this._bgmDuckingFactor;
                if (Math.abs(diff) <= maxDelta) {
                    this._bgmDuckingFactor = targetDuck;
                } else {
                    this._bgmDuckingFactor += Math.sign(diff) * maxDelta;
                }
            }
        }

        for (const instance of this._activeInstances.values()) {
            if (instance.disposed) {
                continue;
            }

            let volumeDirty = needsDuckStep && instance.channel === AudioChannel.BGM;
            if (instance.isFading && instance.backendStarted && !instance.userPaused && !instance.focusPaused) {
                instance.fadeElapsed += dt;
                if (instance.fadeDuration <= 0 || instance.fadeElapsed >= instance.fadeDuration) {
                    instance.fadeFactor = instance.fadeTargetFactor;
                    instance.isFading = false;
                    if (this._fadingCount > 0) {
                        this._fadingCount -= 1;
                    }
                    if (instance.stopAfterFade) {
                        this.stopInstanceImmediate(instance, false);
                        continue;
                    }
                } else {
                    const t = instance.fadeElapsed / instance.fadeDuration;
                    instance.fadeFactor = instance.fadeStartFactor + (instance.fadeTargetFactor - instance.fadeStartFactor) * t;
                }
                volumeDirty = true;
            }

            if (volumeDirty && instance.backendStarted) {
                this.applyInstanceVolume(instance);
            }
        }
    }

    /**
     * 销毁音频模块，停止全部音频并归还底层与资源模块引用。
     */
    public override destroy(): void {
        this._lifecycleEpoch += 1;
        this.stopAll();
        try {
            this._backend.destroy?.();
        } catch (error) {
            FLLogger.warn("[framework][audio] backend destroy failed", error);
        }
        this._backend = new NullAudioBackend();
        if (this._assetModule && this._assetScope && !this._assetScope.isDisposed) {
            try {
                this._assetModule.disposeAssetScope(this._assetScope);
            } catch {
                // Ignore if assetModule was already reset.
            }
        }
        this._assetScope = null;
        this._assetModule = null;
        this._clipLoader = null;
        this._storageModule = null;
        this._lastSfxTriggerTime.clear();
        this._bgmStack.length = 0;
        this._channels.clear();
        this.initDefaultChannels();
        this._appFocused = true;
        this._bgmDuckingFactor = 1;
        this._duckingVoiceCount = 0;
        this._fadingCount = 0;
    }

    /**
     * 注入底层音频播放后端（切换前自动停止旧后端上的活动实例）。
     * @param backend 音频后端实现。
     */
    public setBackend(backend: IAudioBackend): void {
        if (!backend) {
            throw new FlFrameworkException("Audio backend is invalid.");
        }
        if (this._backend === backend) {
            return;
        }
        this._lifecycleEpoch += 1;
        this.stopAll();
        this._backend.destroy?.();
        this._backend = backend;
    }

    /**
     * 绑定 `FLAssetModule` 以自动加载与释放音频剪辑资源。
     * @param assetModule 资源模块实例（传 `null` 解绑）。
     * @param defaultBundle 字符串源省略包名时使用的默认 Bundle，默认 `"audio"`。
     * @param defaultAssetType 默认音频剪辑构造函数，默认 `Object`。
     * @param useForStringSource 当播放参数为纯字符串（如 `"bgm/login"` 或 `"audio:bgm/login"`）时是否走 `FLAssetModule` 加载，默认 `true`。
     */
    public setAssetModule(
        assetModule: IFLAssetModule | null,
        defaultBundle = DEFAULT_AUDIO_BUNDLE,
        defaultAssetType: Constructor<Object> = Object,
        useForStringSource = true
    ): void {
        if (this._assetModule && this._assetModule !== assetModule && this._assetScope && !this._assetScope.isDisposed) {
            this._assetModule.disposeAssetScope(this._assetScope);
            this._assetScope = null;
        }
        this._assetModule = assetModule;
        this._defaultBundle = defaultBundle.trim() || DEFAULT_AUDIO_BUNDLE;
        this._defaultAssetType = defaultAssetType;
        this._useAssetModuleForStringSource = assetModule !== null && useForStringSource;
    }

    /**
     * 设置自定义异步剪辑加载器（优先级高于默认 `FLAssetModule` 加载）。
     * @param loader 自定义加载器（传 `null` 清除）。
     */
    public setClipLoader(loader: AudioClipLoader | null): void {
        this._clipLoader = loader;
    }

    /**
     * 绑定 `StorageModule` 实现各混音通道音量与静音开关自动持久化。
     * @param storageModule 存储模块实例。
     * @param options 存储键与作用域配置。
     */
    public bindStorage(storageModule: StorageModule, options?: AudioStorageBindingOptions): void {
        if (!storageModule) {
            throw new FlFrameworkException("StorageModule for AudioModule.bindStorage is invalid.");
        }
        this._storageModule = storageModule;
        this._storageKey = options?.storageKey?.trim() || DEFAULT_STORAGE_KEY;
        this._storageScope = options?.scope ?? StorageScopes.global();

        if (options?.loadImmediately ?? true) {
            this.loadSettingsFromStorage();
        }
    }

    /**
     * 解除与 `StorageModule` 的持久化绑定。
     */
    public unbindStorage(): void {
        this._storageModule = null;
    }

    /**
     * 设置指定通道的最大并发发声实例上限。
     * @param channel 通道名称。
     * @param maxInstances 最大并发数（`>= 1`）。
     */
    public setChannelMaxInstances(channel: AudioChannelName, maxInstances: number): void {
        if (typeof maxInstances !== "number" || (!Number.isFinite(maxInstances) && maxInstances !== Number.POSITIVE_INFINITY) || maxInstances < 1) {
            throw new FlFrameworkException(`Invalid maxInstances ${maxInstances} for audio channel "${channel}".`);
        }
        const state = this.ensureChannel(channel);
        state.maxInstances = maxInstances === Number.POSITIVE_INFINITY ? Number.POSITIVE_INFINITY : Math.floor(maxInstances);
    }

    /**
     * 获取指定通道的最大并发发声实例上限。
     * @param channel 通道名称。
     * @returns 最大并发数。
     */
    public getChannelMaxInstances(channel: AudioChannelName): number {
        return this.ensureChannel(channel).maxInstances;
    }

    /**
     * 设置指定混音通道音量 `[0, 1]` 并实时同步活动实例与持久化。
     * @param channel 混音通道名称。
     * @param volume 音量值 `[0, 1]`。
     */
    public setVolume(channel: AudioChannelName, volume: number): void {
        const state = this.ensureChannel(channel);
        const clamped = this.clamp01(volume);
        if (state.volume === clamped) {
            return;
        }
        state.volume = clamped;
        this.refreshChannelVolumes(state.name === AudioChannel.Master ? null : state.name);
        this.persistSettingsToStorage();
    }

    /**
     * 获取指定混音通道设置音量 `[0, 1]`。
     * @param channel 混音通道名称。
     * @returns 通道音量。
     */
    public getVolume(channel: AudioChannelName): number {
        return this.ensureChannel(channel).volume;
    }

    /**
     * 设置指定混音通道静音状态并实时同步活动实例与持久化。
     * @param channel 混音通道名称。
     * @param muted 是否静音。
     */
    public setMuted(channel: AudioChannelName, muted: boolean): void {
        const state = this.ensureChannel(channel);
        const nextMuted = Boolean(muted);
        if (state.muted === nextMuted) {
            return;
        }
        state.muted = nextMuted;
        this.refreshChannelVolumes(state.name === AudioChannel.Master ? null : state.name);
        this.persistSettingsToStorage();
    }

    /**
     * 获取指定混音通道自身是否静音。
     * @param channel 混音通道名称。
     * @returns 静音时返回 `true`。
     */
    public isMuted(channel: AudioChannelName): boolean {
        return this.ensureChannel(channel).muted;
    }

    /**
     * 获取指定混音通道叠加 Master 与前后台焦点后的有效总线音量 `[0, 1]`。
     * @param channel 混音通道名称。
     * @returns 有效总线音量。
     */
    public getEffectiveVolume(channel: AudioChannelName): number {
        const master = this.ensureChannel(AudioChannel.Master);
        if (master.muted || (!this._appFocused && this._pauseOnBlur)) {
            return 0;
        }
        const state = this.ensureChannel(channel);
        if (state.muted) {
            return 0;
        }
        if (state.name === AudioChannel.Master) {
            return master.volume;
        }
        return this.clamp01(master.volume * state.volume);
    }

    /**
     * 播放或交叉淡入切换背景音乐（BGM）。
     * @param source 音频源。
     * @param options BGM 播放配置。
     * @returns 音频控制句柄。
     */
    public playBgm(source: AudioAssetSource, options?: BgmPlayOptions): IAudioHandle {
        const assetKey = this.resolveAssetKey(source);
        const crossfade = this.clampNonNegative(options?.crossfadeSeconds ?? 0);
        const fadeIn = this.clampNonNegative(options?.fadeInSeconds ?? crossfade);
        const fadeOut = this.clampNonNegative(options?.fadeOutSeconds ?? crossfade);

        if (!options?.restartIfSame && this._activeBgm && !this._activeBgm.disposed && this._activeBgm.assetKey === assetKey) {
            const current = this._activeBgm;
            if (options?.volume !== undefined) {
                current.instanceVolume = this.clamp01(options.volume);
            }
            if (options?.pitch !== undefined && options.pitch > 0 && Number.isFinite(options.pitch)) {
                current.pitch = options.pitch;
                if (current.backendStarted) {
                    this._backend.setPitch?.(current.playId, current.pitch, current.backendToken);
                }
            }
            current.stopAfterFade = false;
            this.startFade(current, 1, fadeIn, false);
            if (current.backendStarted) {
                this.applyInstanceVolume(current);
            }
            return new AudioHandleImpl(this, current.playId, current.assetKey, current.channel);
        }

        if (this._activeBgm && !this._activeBgm.disposed) {
            const previousBgm = this._activeBgm;
            this._activeBgm = null;
            if (fadeOut > 0 && previousBgm.backendStarted && !previousBgm.userPaused) {
                this.startFade(previousBgm, 0, fadeOut, true);
            } else {
                this.stopInstanceImmediate(previousBgm, false);
            }
        }

        const instance = this.spawnInstance(AudioChannel.BGM, source, assetKey, {
            ...options,
            loop: options?.loop ?? true,
            fadeInSeconds: fadeIn,
            priority: options?.priority ?? 100
        }, false);
        if (!instance) {
            return createDroppedHandle(assetKey, AudioChannel.BGM);
        }

        this._activeBgm = instance;
        return new AudioHandleImpl(this, instance.playId, instance.assetKey, instance.channel);
    }

    /**
     * 压入临时背景音乐（保存当前 BGM 入栈，后续可通过 `popBgm` 恢复）。
     * @param source 临时 BGM 源。
     * @param options BGM 播放配置。
     * @returns 临时 BGM 控制句柄。
     */
    public pushBgm(source: AudioAssetSource, options?: BgmPlayOptions): IAudioHandle {
        if (this._activeBgm && !this._activeBgm.disposed) {
            this._bgmStack.push({
                source: this._activeBgm.source,
                options: {
                    volume: this._activeBgm.instanceVolume,
                    pitch: this._activeBgm.pitch,
                    pan: this._activeBgm.pan,
                    loop: this._activeBgm.loop
                }
            });
        }
        return this.playBgm(source, options);
    }

    /**
     * 弹出当前临时 BGM 并恢复栈顶上一首 BGM；若历史栈为空则停止当前 BGM。
     * @param crossfadeSeconds 恢复切换时的交叉淡入淡出秒数，默认 `0`。
     * @returns 恢复后的 BGM 控制句柄；栈为空时返回 `null`。
     */
    public popBgm(crossfadeSeconds = 0): IAudioHandle | null {
        const previous = this._bgmStack.pop();
        if (!previous) {
            this.stopBgm(crossfadeSeconds);
            return null;
        }
        return this.playBgm(previous.source, {
            ...previous.options,
            crossfadeSeconds
        });
    }

    /**
     * 停止当前背景音乐并清空 BGM 压栈历史。
     * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
     */
    public stopBgm(fadeOutSeconds = 0): void {
        this._bgmStack.length = 0;
        if (!this._activeBgm || this._activeBgm.disposed) {
            this._activeBgm = null;
            return;
        }
        const bgm = this._activeBgm;
        this._activeBgm = null;
        const safeFade = this.clampNonNegative(fadeOutSeconds);
        if (safeFade > 0 && bgm.backendStarted && !bgm.userPaused) {
            this.startFade(bgm, 0, safeFade, true);
        } else {
            this.stopInstanceImmediate(bgm, false);
        }
    }

    /**
     * 暂停当前背景音乐。
     */
    public pauseBgm(): void {
        if (this._activeBgm && !this._activeBgm.disposed) {
            this.pause(this._activeBgm.playId);
        }
    }

    /**
     * 恢复当前背景音乐。
     */
    public resumeBgm(): void {
        if (this._activeBgm && !this._activeBgm.disposed) {
            this.resume(this._activeBgm.playId);
        }
    }

    /**
     * 播放游戏音效（支持同音效冷却节流、单音效并发上限与通道优先级淘汰）。
     * @param source 音频源。
     * @param options 音效配置。
     * @returns 音频控制句柄。
     */
    public playSfx(source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle {
        return this.playThrottledSound(AudioChannel.SFX, source, options);
    }

    /**
     * 播放界面交互音效（独立 `UI` 通道，支持同音效冷却节流与并发淘汰）。
     * @param source 音频源。
     * @param options 音效配置。
     * @returns 音频控制句柄。
     */
    public playUiSound(source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle {
        return this.playThrottledSound(AudioChannel.UI, source, options);
    }

    /**
     * 播放角色语音/配音（默认打断上一条语音并自动压低 BGM）。
     * @param source 音频源。
     * @param options 语音配置。
     * @returns 音频控制句柄。
     */
    public playVoice(source: AudioAssetSource, options?: VoicePlayOptions): IAudioHandle {
        const assetKey = this.resolveAssetKey(source);
        if (options?.interruptPreviousVoice ?? true) {
            this.stopChannel(AudioChannel.Voice, 0);
        }

        const duckBgm = options?.duckBgm ?? true;
        const instance = this.spawnInstance(AudioChannel.Voice, source, assetKey, {
            ...options,
            loop: options?.loop ?? false,
            priority: options?.priority ?? 50
        }, duckBgm);
        if (!instance) {
            return createDroppedHandle(assetKey, AudioChannel.Voice);
        }
        return new AudioHandleImpl(this, instance.playId, instance.assetKey, instance.channel);
    }

    /**
     * 在任意自定义或标准通道播放音频。
     * @param channel 目标混音通道。
     * @param source 音频源。
     * @param options 播放配置。
     * @returns 音频控制句柄。
     */
    public play(channel: AudioChannelName, source: AudioAssetSource, options?: AudioPlayOptions): IAudioHandle {
        const normalizedChannel = this.normalizeChannelName(channel);
        const assetKey = this.resolveAssetKey(source);
        const instance = this.spawnInstance(normalizedChannel, source, assetKey, options, false);
        if (!instance) {
            return createDroppedHandle(assetKey, normalizedChannel);
        }
        return new AudioHandleImpl(this, instance.playId, instance.assetKey, instance.channel);
    }

    /**
     * 判断指定播放编号是否仍处于活动状态。
     * @param playId 播放实例编号。
     * @returns 活动时返回 `true`。
     */
    public isPlaying(playId: number): boolean {
        const instance = this._activeInstances.get(playId);
        return Boolean(instance && !instance.disposed);
    }

    /**
     * 判断指定播放编号是否处于暂停状态。
     * @param playId 播放实例编号。
     * @returns 暂停时返回 `true`。
     */
    public isInstancePaused(playId: number): boolean {
        const instance = this._activeInstances.get(playId);
        return Boolean(instance && (instance.userPaused || instance.focusPaused));
    }

    /**
     * 停止指定播放编号的音频实例。
     * @param playId 播放实例编号。
     * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
     * @returns 命中活动实例时返回 `true`。
     */
    public stop(playId: number, fadeOutSeconds = 0): boolean {
        const instance = this._activeInstances.get(playId);
        if (!instance || instance.disposed) {
            return false;
        }
        if (this._activeBgm === instance) {
            this._activeBgm = null;
        }
        const safeFade = this.clampNonNegative(fadeOutSeconds);
        if (safeFade > 0 && instance.backendStarted && !instance.userPaused) {
            this.startFade(instance, 0, safeFade, true);
        } else {
            this.stopInstanceImmediate(instance, false);
        }
        return true;
    }

    /**
     * 暂停指定播放编号的音频实例。
     * @param playId 播放实例编号。
     * @returns 命中活动实例时返回 `true`。
     */
    public pause(playId: number): boolean {
        const instance = this._activeInstances.get(playId);
        if (!instance || instance.disposed) {
            return false;
        }
        if (!instance.userPaused) {
            instance.userPaused = true;
            if (instance.backendStarted && !instance.focusPaused) {
                this._backend.pause(instance.playId, instance.backendToken);
            }
        }
        return true;
    }

    /**
     * 恢复指定播放编号的音频实例。
     * @param playId 播放实例编号。
     * @returns 命中活动实例时返回 `true`。
     */
    public resume(playId: number): boolean {
        const instance = this._activeInstances.get(playId);
        if (!instance || instance.disposed) {
            return false;
        }
        if (instance.userPaused) {
            instance.userPaused = false;
            if (instance.backendStarted && !instance.focusPaused) {
                this._backend.resume(instance.playId, instance.backendToken);
                this.applyInstanceVolume(instance);
            }
        }
        return true;
    }

    /**
     * 动态修改指定播放实例的自身相对音量 `[0, 1]`。
     * @param playId 播放实例编号。
     * @param volume 相对音量 `[0, 1]`。
     * @returns 命中活动实例时返回 `true`。
     */
    public setInstanceVolume(playId: number, volume: number): boolean {
        const instance = this._activeInstances.get(playId);
        if (!instance || instance.disposed) {
            return false;
        }
        instance.instanceVolume = this.clamp01(volume);
        if (instance.backendStarted) {
            this.applyInstanceVolume(instance);
        }
        return true;
    }

    /**
     * 动态修改指定播放实例的音高倍率。
     * @param playId 播放实例编号。
     * @param pitch 音高倍率（`> 0`）。
     * @returns 命中活动实例时返回 `true`。
     */
    public setInstancePitch(playId: number, pitch: number): boolean {
        const instance = this._activeInstances.get(playId);
        if (!instance || instance.disposed || typeof pitch !== "number" || !Number.isFinite(pitch) || pitch <= 0) {
            return false;
        }
        instance.pitch = pitch;
        if (instance.backendStarted) {
            this._backend.setPitch?.(instance.playId, pitch, instance.backendToken);
        }
        return true;
    }

    /**
     * 停止绑定到指定业务宿主对象的全部音频实例。
     * @param owner 业务宿主对象或标识。
     * @returns 停止的实例数量。
     */
    public stopByOwner(owner: object | string): number {
        if (owner == null || this._activeInstances.size === 0) {
            return 0;
        }
        let stopped = 0;
        for (const instance of this._activeInstances.values()) {
            if (!instance.disposed && instance.owner === owner) {
                if (this._activeBgm === instance) {
                    this._activeBgm = null;
                }
                this.stopInstanceImmediate(instance, false);
                stopped += 1;
            }
        }
        return stopped;
    }

    /**
     * 停止指定通道的全部活动音频实例。
     * @param channel 混音通道名称。
     * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
     * @returns 受影响的实例数量。
     */
    public stopChannel(channel: AudioChannelName, fadeOutSeconds = 0): number {
        const channelName = this.normalizeChannelName(channel);
        const safeFade = this.clampNonNegative(fadeOutSeconds);
        let count = 0;
        for (const instance of this._activeInstances.values()) {
            if (!instance.disposed && instance.channel === channelName) {
                if (this._activeBgm === instance) {
                    this._activeBgm = null;
                }
                if (safeFade > 0 && instance.backendStarted && !instance.userPaused) {
                    this.startFade(instance, 0, safeFade, true);
                } else {
                    this.stopInstanceImmediate(instance, false);
                }
                count += 1;
            }
        }
        return count;
    }

    /**
     * 立即停止所有通道的全部音频实例并清空 BGM 栈。
     */
    public stopAll(): void {
        this._bgmStack.length = 0;
        this._activeBgm = null;
        for (const instance of this._activeInstances.values()) {
            if (!instance.disposed) {
                this.stopInstanceImmediate(instance, false);
            }
        }
        this._activeInstances.clear();
        this._fadingCount = 0;
        this._duckingVoiceCount = 0;
        this._bgmDuckingFactor = 1;
    }

    /**
     * 通知应用前后台焦点状态（失焦时自动暂停活动实例，恢复焦点时仅恢复因失焦被暂停的实例，不误恢复用户手动暂停的音频）。
     * @param focused 是否处于前台焦点。
     */
    public setAppFocused(focused: boolean): void {
        const nextFocused = Boolean(focused);
        if (this._appFocused === nextFocused) {
            return;
        }
        this._appFocused = nextFocused;

        if (!this._pauseOnBlur) {
            return;
        }

        for (const instance of this._activeInstances.values()) {
            if (instance.disposed) {
                continue;
            }
            if (!nextFocused) {
                if (!instance.userPaused && !instance.focusPaused) {
                    instance.focusPaused = true;
                    if (instance.backendStarted) {
                        this._backend.pause(instance.playId, instance.backendToken);
                    }
                }
            } else if (instance.focusPaused) {
                instance.focusPaused = false;
                if (!instance.userPaused && instance.backendStarted) {
                    this._backend.resume(instance.playId, instance.backendToken);
                    this.applyInstanceVolume(instance);
                }
            }
        }
    }

    /**
     * 导出音频模块运行时诊断快照。
     * @returns 诊断快照。
     */
    public dumpDiagnosticsSnapshot(): AudioDiagnosticsSnapshot {
        const channels: AudioChannelStateSnapshot[] = [];
        for (const state of this._channels.values()) {
            channels.push({
                channel: state.name,
                volume: state.volume,
                muted: state.muted,
                effectiveVolume: this.getEffectiveVolume(state.name),
                activeCount: state.activeCount,
                maxInstances: state.maxInstances
            });
        }

        const activeInstances: AudioInstanceDiagnosticsInfo[] = [];
        for (const inst of this._activeInstances.values()) {
            if (!inst.disposed) {
                activeInstances.push({
                    playId: inst.playId,
                    channel: inst.channel,
                    assetKey: inst.assetKey,
                    isLoading: inst.isLoading,
                    isPaused: inst.userPaused || inst.focusPaused,
                    loop: inst.loop,
                    finalVolume: inst.lastAppliedVolume
                });
            }
        }

        const backendCtorName = (this._backend as { name?: string }).name ?? this._backend.constructor?.name ?? "UnknownAudioBackend";
        return {
            backendName: backendCtorName,
            activeInstanceCount: this._activeInstances.size,
            activeBgmKey: this.currentBgmKey,
            bgmStackDepth: this._bgmStack.length,
            appFocused: this._appFocused,
            bgmDuckingFactor: this._bgmDuckingFactor,
            channels,
            activeInstances
        };
    }

    private playThrottledSound(channel: AudioChannel, source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle {
        const assetKey = this.resolveAssetKey(source);
        const cooldown = options?.minIntervalSeconds !== undefined
            ? this.clampNonNegative(options.minIntervalSeconds)
            : this._defaultSfxCooldownSeconds;

        if (cooldown > 0) {
            const lastTime = this._lastSfxTriggerTime.get(assetKey);
            if (lastTime !== undefined && this._clockSeconds - lastTime < cooldown) {
                return createDroppedHandle(assetKey, channel);
            }
        }

        const maxSame = options?.maxSameSoundInstances;
        if (maxSame !== undefined && maxSame >= 1) {
            const cap = Math.floor(maxSame);
            let sameCount = 0;
            let lowestSame: AudioInstanceState | null = null;
            for (const inst of this._activeInstances.values()) {
                if (!inst.disposed && inst.channel === channel && inst.assetKey === assetKey) {
                    sameCount += 1;
                    if (!lowestSame || inst.priority < lowestSame.priority) {
                        lowestSame = inst;
                    }
                }
            }
            if (sameCount >= cap) {
                const incomingPriority = options?.priority ?? 0;
                if (!lowestSame || incomingPriority < lowestSame.priority) {
                    return createDroppedHandle(assetKey, channel);
                }
                this.stopInstanceImmediate(lowestSame, false);
            }
        }

        const instance = this.spawnInstance(channel, source, assetKey, options, false);
        if (!instance) {
            return createDroppedHandle(assetKey, channel);
        }

        if (cooldown > 0) {
            this._lastSfxTriggerTime.set(assetKey, this._clockSeconds);
            if (this._lastSfxTriggerTime.size > 512) {
                const oldestKey = this._lastSfxTriggerTime.keys().next().value;
                if (oldestKey !== undefined) {
                    this._lastSfxTriggerTime.delete(oldestKey);
                }
            }
        }

        return new AudioHandleImpl(this, instance.playId, instance.assetKey, instance.channel);
    }

    private spawnInstance(
        channelName: string,
        source: AudioAssetSource,
        assetKey: string,
        options: AudioPlayOptions | undefined,
        duckBgm: boolean
    ): AudioInstanceState | null {
        const channelState = this.ensureChannel(channelName);
        const incomingPriority = options?.priority ?? 0;

        if (channelState.activeCount >= channelState.maxInstances) {
            const victim = this.selectEvictionVictim(channelName, incomingPriority);
            if (!victim) {
                return null;
            }
            if (this._activeBgm === victim) {
                this._activeBgm = null;
            }
            this.stopInstanceImmediate(victim, false);
        }

        const playId = this.allocatePlayId();
        const fadeIn = this.clampNonNegative(options?.fadeInSeconds ?? 0);
        const instance: AudioInstanceState = {
            playId,
            channel: channelName,
            source,
            assetKey,
            owner: options?.owner ?? null,
            priority: incomingPriority,
            instanceVolume: options?.volume !== undefined ? this.clamp01(options.volume) : 1,
            pitch: options?.pitch !== undefined && options.pitch > 0 && Number.isFinite(options.pitch) ? options.pitch : 1,
            pan: options?.pan !== undefined && Number.isFinite(options.pan) ? Math.max(-1, Math.min(1, options.pan)) : 0,
            loop: Boolean(options?.loop),
            startTimeSeconds: this.clampNonNegative(options?.startTimeSeconds ?? 0),
            duckBgm,
            userPaused: false,
            focusPaused: !this._appFocused && this._pauseOnBlur,
            isLoading: false,
            backendStarted: false,
            backendToken: undefined,
            disposed: false,
            fadeFactor: fadeIn > 0 ? 0 : 1,
            fadeStartFactor: fadeIn > 0 ? 0 : 1,
            fadeTargetFactor: 1,
            fadeDuration: fadeIn,
            fadeElapsed: 0,
            isFading: fadeIn > 0,
            stopAfterFade: false,
            lastAppliedVolume: 0,
            assetRelease: null,
            onComplete: options?.onComplete ?? null
        };

        if (instance.isFading) {
            this._fadingCount += 1;
        }
        if (instance.duckBgm) {
            this._duckingVoiceCount += 1;
        }

        this._activeInstances.set(playId, instance);
        channelState.activeCount += 1;

        if (isDirectClipDescriptor(source)) {
            this.startBackendPlayback(instance, source.clip);
        } else if (this._clipLoader) {
            this.loadClipAsync(instance, source);
        } else if (this._assetModule && (isBundleAssetDescriptor(source) || this._useAssetModuleForStringSource)) {
            this.loadFromAssetModuleAsync(instance, source);
        } else {
            this.startBackendPlayback(instance, undefined);
        }

        return instance;
    }

    private loadClipAsync(instance: AudioInstanceState, source: AudioAssetSource): void {
        const loader = this._clipLoader;
        if (!loader) {
            this.startBackendPlayback(instance, undefined);
            return;
        }

        const epoch = this._lifecycleEpoch;
        instance.isLoading = true;
        loader(source, instance.assetKey).then((result) => {
            instance.isLoading = false;
            const hasReleaseWrapper = result != null && typeof result === "object" && ("clip" in result || "release" in result);
            const clip = hasReleaseWrapper ? (result as { clip?: Object }).clip : (result as Object | undefined);
            const releaseFn = hasReleaseWrapper ? (result as { release?: () => void }).release ?? null : null;

            if (epoch !== this._lifecycleEpoch || instance.disposed) {
                releaseFn?.();
                return;
            }

            instance.assetRelease = releaseFn;
            this.startBackendPlayback(instance, clip);
        }).catch((error) => {
            instance.isLoading = false;
            if (epoch === this._lifecycleEpoch && !instance.disposed) {
                FLLogger.warn(`[framework][audio] clip loader failed for "${instance.assetKey}"`, error);
                if (this._activeBgm === instance) {
                    this._activeBgm = null;
                }
                this.stopInstanceImmediate(instance, false);
            }
        });
    }

    private loadFromAssetModuleAsync(instance: AudioInstanceState, source: AudioAssetSource): void {
        const assetModule = this._assetModule;
        if (!assetModule) {
            this.startBackendPlayback(instance, undefined);
            return;
        }

        const resolved = this.resolveBundleAndPath(source);
        const epoch = this._lifecycleEpoch;
        instance.isLoading = true;

        assetModule.loadAssetAsync(resolved.bundle, resolved.assetPath, resolved.assetType).then((handle: FLAssetHandle<Object>) => {
            instance.isLoading = false;
            const loadedClip = handle?.asset ?? undefined;
            const loadError = handle?.error ?? null;
            if (handle) {
                try {
                    ReferencePool.release(handle);
                } catch {
                    // Custom test helpers may return plain non-pooled handles.
                }
            }

            if (epoch !== this._lifecycleEpoch || instance.disposed) {
                return;
            }

            if (loadError || !loadedClip) {
                FLLogger.warn(`[framework][audio] audio asset load returned empty/error for "${instance.assetKey}"`, loadError);
                if (this._activeBgm === instance) {
                    this._activeBgm = null;
                }
                this.stopInstanceImmediate(instance, false);
                return;
            }

            if (!this._assetScope || this._assetScope.isDisposed) {
                this._assetScope = assetModule.createAssetScope("AudioModule");
            }
            const lease = assetModule.retainLoadedAsset(loadedClip, this._assetScope);
            instance.assetRelease = lease
                ? () => {
                    assetModule.releaseAsset(lease);
                }
                : null;
            this.startBackendPlayback(instance, loadedClip);
        }).catch((error: unknown) => {
            instance.isLoading = false;
            if (epoch === this._lifecycleEpoch && !instance.disposed) {
                FLLogger.warn(`[framework][audio] failed to load audio asset "${instance.assetKey}"`, error);
                if (this._activeBgm === instance) {
                    this._activeBgm = null;
                }
                this.stopInstanceImmediate(instance, false);
            }
        });
    }

    private startBackendPlayback(instance: AudioInstanceState, clip: Object | undefined): void {
        if (instance.disposed) {
            return;
        }

        const initialVolume = this.computeInstanceFinalVolume(instance);
        instance.lastAppliedVolume = initialVolume;

        try {
            const token = this._backend.play({
                playId: instance.playId,
                channel: instance.channel,
                assetKey: instance.assetKey,
                clip,
                volume: initialVolume,
                pitch: instance.pitch,
                pan: instance.pan,
                loop: instance.loop,
                startTimeSeconds: instance.startTimeSeconds,
                onEnded: () => {
                    if (instance.disposed) {
                        return;
                    }
                    if (this._activeBgm === instance) {
                        this._activeBgm = null;
                    }
                    this.finalizeInstance(instance, true, false);
                },
                onError: (error) => {
                    if (instance.disposed) {
                        return;
                    }
                    FLLogger.warn(`[framework][audio] backend playback error for "${instance.assetKey}"`, error);
                    if (this._activeBgm === instance) {
                        this._activeBgm = null;
                    }
                    this.finalizeInstance(instance, false, true);
                }
            });
            instance.backendToken = token;
            instance.backendStarted = true;

            if (instance.userPaused || instance.focusPaused) {
                this._backend.pause(instance.playId, token);
            }
        } catch (error) {
            FLLogger.warn(`[framework][audio] backend.play threw for "${instance.assetKey}"`, error);
            if (this._activeBgm === instance) {
                this._activeBgm = null;
            }
            this.finalizeInstance(instance, false, false);
        }
    }

    private startFade(instance: AudioInstanceState, targetFactor: number, durationSeconds: number, stopAfterFade: boolean): void {
        const clampedTarget = this.clamp01(targetFactor);
        if (durationSeconds <= 0) {
            if (instance.isFading) {
                instance.isFading = false;
                if (this._fadingCount > 0) {
                    this._fadingCount -= 1;
                }
            }
            instance.fadeFactor = clampedTarget;
            instance.stopAfterFade = false;
            if (stopAfterFade) {
                this.stopInstanceImmediate(instance, false);
            } else if (instance.backendStarted) {
                this.applyInstanceVolume(instance);
            }
            return;
        }

        if (!instance.isFading) {
            instance.isFading = true;
            this._fadingCount += 1;
        }
        instance.fadeStartFactor = instance.fadeFactor;
        instance.fadeTargetFactor = clampedTarget;
        instance.fadeDuration = durationSeconds;
        instance.fadeElapsed = 0;
        instance.stopAfterFade = stopAfterFade;
    }

    private stopInstanceImmediate(instance: AudioInstanceState, completedNormally: boolean): void {
        this.finalizeInstance(instance, completedNormally, instance.backendStarted);
    }

    private finalizeInstance(instance: AudioInstanceState, completedNormally: boolean, invokeBackendStop: boolean): void {
        if (instance.disposed) {
            return;
        }
        instance.disposed = true;

        if (instance.isFading) {
            instance.isFading = false;
            if (this._fadingCount > 0) {
                this._fadingCount -= 1;
            }
        }
        if (instance.duckBgm && this._duckingVoiceCount > 0) {
            this._duckingVoiceCount -= 1;
        }

        this._activeInstances.delete(instance.playId);
        const channelState = this._channels.get(instance.channel);
        if (channelState && channelState.activeCount > 0) {
            channelState.activeCount -= 1;
        }

        if (invokeBackendStop) {
            try {
                this._backend.stop(instance.playId, instance.backendToken);
            } catch (error) {
                FLLogger.warn("[framework][audio] backend.stop failed", error);
            }
        }

        const releaseAsset = instance.assetRelease;
        instance.assetRelease = null;
        if (releaseAsset) {
            try {
                releaseAsset();
            } catch (error) {
                FLLogger.warn("[framework][audio] asset release failed", error);
            }
        }

        const onComplete = instance.onComplete;
        instance.onComplete = null;
        instance.owner = null;
        instance.backendToken = undefined;
        onComplete?.(completedNormally);
    }

    private selectEvictionVictim(channelName: string, incomingPriority: number): AudioInstanceState | null {
        let candidate: AudioInstanceState | null = null;
        for (const inst of this._activeInstances.values()) {
            if (inst.disposed || inst.channel !== channelName) {
                continue;
            }
            if (!candidate || inst.priority < candidate.priority) {
                candidate = inst;
            }
        }
        if (!candidate || incomingPriority < candidate.priority) {
            return null;
        }
        return candidate;
    }

    private computeInstanceFinalVolume(instance: AudioInstanceState): number {
        const busVolume = this.getEffectiveVolume(instance.channel);
        if (busVolume <= 0) {
            return 0;
        }
        const duckFactor = instance.channel === AudioChannel.BGM ? this._bgmDuckingFactor : 1;
        return this.clamp01(busVolume * duckFactor * instance.fadeFactor * instance.instanceVolume);
    }

    private applyInstanceVolume(instance: AudioInstanceState): void {
        const finalVolume = this.computeInstanceFinalVolume(instance);
        instance.lastAppliedVolume = finalVolume;
        this._backend.setVolume(instance.playId, finalVolume, instance.backendToken);
    }

    private refreshChannelVolumes(targetChannel: string | null): void {
        for (const instance of this._activeInstances.values()) {
            if (!instance.disposed && instance.backendStarted) {
                if (targetChannel === null || instance.channel === targetChannel) {
                    this.applyInstanceVolume(instance);
                }
            }
        }
    }

    private loadSettingsFromStorage(): void {
        if (!this._storageModule) {
            return;
        }
        try {
            const saved = this._storageModule.getJson<PersistedAudioSettings>(this._storageKey, this._storageScope);
            if (!saved || typeof saved !== "object") {
                return;
            }
            if (saved.volumes && typeof saved.volumes === "object") {
                for (const [channel, vol] of Object.entries(saved.volumes)) {
                    if (typeof vol === "number" && Number.isFinite(vol)) {
                        this.ensureChannel(channel).volume = this.clamp01(vol);
                    }
                }
            }
            if (saved.muted && typeof saved.muted === "object") {
                for (const [channel, isMuted] of Object.entries(saved.muted)) {
                    if (typeof isMuted === "boolean") {
                        this.ensureChannel(channel).muted = isMuted;
                    }
                }
            }
            this.refreshChannelVolumes(null);
        } catch (error) {
            FLLogger.warn("[framework][audio] failed to load persisted audio settings, using defaults", error);
        }
    }

    private persistSettingsToStorage(): void {
        if (!this._storageModule) {
            return;
        }
        const volumes: Record<string, number> = {};
        const muted: Record<string, boolean> = {};
        for (const state of this._channels.values()) {
            volumes[state.name] = state.volume;
            muted[state.name] = state.muted;
        }
        try {
            this._storageModule.setJson(this._storageKey, { volumes, muted } satisfies PersistedAudioSettings, this._storageScope);
        } catch (error) {
            FLLogger.warn("[framework][audio] failed to persist audio settings", error);
        }
    }

    private resolveAssetKey(source: AudioAssetSource): string {
        if (typeof source === "string") {
            const key = source.trim();
            if (!key) {
                throw new FlFrameworkException("Audio asset source string cannot be empty.");
            }
            return key;
        }
        if (isDirectClipDescriptor(source)) {
            const key = String(source.assetKey ?? "").trim();
            if (!key) {
                throw new FlFrameworkException("Audio direct clip descriptor requires a non-empty assetKey.");
            }
            return key;
        }
        if (isBundleAssetDescriptor(source)) {
            if (source.assetKey && source.assetKey.trim()) {
                return source.assetKey.trim();
            }
            const pathPart = String(source.assetPath ?? "").trim();
            if (!pathPart) {
                throw new FlFrameworkException("Audio bundle descriptor requires a non-empty assetPath.");
            }
            const bundlePart = (source.bundle ?? this._defaultBundle).trim();
            return bundlePart ? `${bundlePart}:${pathPart}` : pathPart;
        }
        throw new FlFrameworkException("Unsupported audio asset source.");
    }

    private resolveBundleAndPath(source: AudioAssetSource): { bundle: string; assetPath: string; assetType: Constructor<Object> } {
        if (isBundleAssetDescriptor(source)) {
            return {
                bundle: (source.bundle ?? this._defaultBundle).trim() || DEFAULT_AUDIO_BUNDLE,
                assetPath: source.assetPath.trim(),
                assetType: source.assetType ?? this._defaultAssetType
            };
        }
        const text = String(source).trim();
        const colonIndex = text.indexOf(":");
        if (colonIndex > 0 && !text.startsWith("res://") && !text.startsWith("http://") && !text.startsWith("https://")) {
            return {
                bundle: text.slice(0, colonIndex),
                assetPath: text.slice(colonIndex + 1),
                assetType: this._defaultAssetType
            };
        }
        return {
            bundle: this._defaultBundle,
            assetPath: text,
            assetType: this._defaultAssetType
        };
    }

    private initDefaultChannels(): void {
        this.registerDefaultChannel(AudioChannel.Master, Number.POSITIVE_INFINITY);
        this.registerDefaultChannel(AudioChannel.BGM, 4);
        this.registerDefaultChannel(AudioChannel.SFX, 16);
        this.registerDefaultChannel(AudioChannel.Voice, 2);
        this.registerDefaultChannel(AudioChannel.UI, 8);
    }

    private registerDefaultChannel(name: AudioChannel, maxInstances: number): void {
        if (!this._channels.has(name)) {
            this._channels.set(name, {
                name,
                volume: 1,
                muted: false,
                maxInstances,
                activeCount: 0
            });
        }
    }

    private ensureChannel(channel: AudioChannelName): ChannelState {
        const name = this.normalizeChannelName(channel);
        let state = this._channels.get(name);
        if (!state) {
            state = {
                name,
                volume: 1,
                muted: false,
                maxInstances: 16,
                activeCount: 0
            };
            this._channels.set(name, state);
        }
        return state;
    }

    private normalizeChannelName(channel: AudioChannelName): string {
        const name = String(channel ?? "").trim();
        if (!name) {
            throw new FlFrameworkException("Audio channel name cannot be empty.");
        }
        return name;
    }

    private allocatePlayId(): number {
        let id = this._nextPlayId;
        this._nextPlayId = id >= 0x7fffffff ? 1 : id + 1;
        while (this._activeInstances.has(id)) {
            id = this._nextPlayId;
            this._nextPlayId = id >= 0x7fffffff ? 1 : id + 1;
        }
        return id;
    }

    private clamp01(value: number): number {
        if (typeof value !== "number" || Number.isNaN(value)) {
            return 0;
        }
        if (value <= 0) {
            return 0;
        }
        if (value >= 1) {
            return 1;
        }
        return value;
    }

    private clampNonNegative(value: number): number {
        if (typeof value !== "number" || Number.isNaN(value) || value <= 0) {
            return 0;
        }
        return value;
    }
}
