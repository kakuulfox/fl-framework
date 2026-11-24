import type { Constructor } from "../base/data-struct/type";
import type { IFLAssetModule } from "../asset/i-fl-asset-module";
import type { StorageModule } from "../storage/storage-module";
import type { StorageScopeInput } from "../storage/storage-scope";

/**
 * 标准音频混音通道枚举。
 */
export enum AudioChannel {
    /** 全局主音量总线（控制所有子通道的最终乘算音量与静音）。 */
    Master = "master",
    /** 背景音乐通道。 */
    BGM = "bgm",
    /** 游戏音效通道。 */
    SFX = "sfx",
    /** 角色语音/配音通道。 */
    Voice = "voice",
    /** 界面交互音效通道。 */
    UI = "ui"
}

/**
 * 混音通道名称类型（支持内置枚举或自定义扩展总线名）。
 */
export type AudioChannelName = AudioChannel | string;

/**
 * 逻辑资源包路径描述。
 */
export interface AudioBundleAssetDescriptor {
    /**
     * 所属资源包名称（未传时使用 `AudioModule` 默认音频包名）。
     */
    bundle?: string;

    /**
     * 包内资源路径。
     */
    assetPath: string;

    /**
     * 可选逻辑键名（用于同音效节流和相同 BGM 判重；未传时默认取 `bundle:assetPath`）。
     */
    assetKey?: string;

    /**
     * 可选资源构造类型（传给 `FLAssetModule.loadAsset`）。
     */
    assetType?: Constructor<Object>;
}

/**
 * 直接携带已加载音频剪辑对象的描述。
 */
export interface AudioDirectClipDescriptor {
    /**
     * 音频逻辑键名（用于同音效节流与相同 BGM 判重）。
     */
    assetKey: string;

    /**
     * 已加载的宿主音频资源对象。
     */
    clip: Object;
}

/**
 * 音频播放源输入（支持纯字符串路径/键、`bundle + assetPath` 描述或直接传入已加载的 `clip` 对象）。
 */
export type AudioAssetSource = string | AudioBundleAssetDescriptor | AudioDirectClipDescriptor;

/**
 * 自定义异步音频剪辑加载器签名。
 */
export type AudioClipLoader = (
    source: AudioAssetSource,
    resolvedKey: string
) => Promise<{ clip?: Object; release?: () => void } | Object | undefined>;

/**
 * 底层音频宿主后端播放请求参数。
 */
export interface AudioBackendPlayParams {
    /**
     * 本次播放实例唯一编号。
     */
    readonly playId: number;

    /**
     * 所属音频通道。
     */
    readonly channel: AudioChannelName;

    /**
     * 归一化音频逻辑键名。
     */
    readonly assetKey: string;

    /**
     * 可选已加载的宿主音频剪辑对象（使用 URL/路径直播的小游戏或自定义宿主时可为空）。
     */
    readonly clip?: Object;

    /**
     * 初始最终合成音量 `[0, 1]`（已乘算 Master、Channel、Fade、Ducking 与单实例音量）。
     */
    readonly volume: number;

    /**
     * 播放速率/音高倍率（默认 `1`）。
     */
    readonly pitch: number;

    /**
     * 立体声声像偏移 `[-1, 1]`（默认 `0` 居中）。
     */
    readonly pan: number;

    /**
     * 是否循环播放。
     */
    readonly loop: boolean;

    /**
     * 起始播放时间偏移（秒，默认 `0`）。
     */
    readonly startTimeSeconds: number;

    /**
     * 非循环音频自然播放结束时由后端调用的通知回调。
     */
    readonly onEnded: () => void;

    /**
     * 后端播放异常通知回调。
     */
    readonly onError?: (error: unknown) => void;
}

/**
 * 跨引擎音频宿主播放后端契约。
 * 各引擎（Godot / Cocos / 微信小游戏 / Unity）仅需实现该薄接口即可接入 `AudioModule` 全套混音、渐变与并发治理能力。
 */
export interface IAudioBackend {
    /**
     * 启动底层音频实例播放。
     * @param params 播放参数。
     * @returns 可选的宿主侧实例令牌/句柄，后续控制调用会原样回传。
     */
    play(params: AudioBackendPlayParams): unknown;

    /**
     * 停止并释放指定播放实例。
     * @param playId 播放实例编号。
     * @param token `play` 返回的宿主令牌。
     */
    stop(playId: number, token?: unknown): void;

    /**
     * 暂停指定播放实例。
     * @param playId 播放实例编号。
     * @param token `play` 返回的宿主令牌。
     */
    pause(playId: number, token?: unknown): void;

    /**
     * 恢复指定播放实例。
     * @param playId 播放实例编号。
     * @param token `play` 返回的宿主令牌。
     */
    resume(playId: number, token?: unknown): void;

    /**
     * 更新指定播放实例的实时最终音量 `[0, 1]`。
     * @param playId 播放实例编号。
     * @param volume 合成后的最终音量 `[0, 1]`。
     * @param token `play` 返回的宿主令牌。
     */
    setVolume(playId: number, volume: number, token?: unknown): void;

    /**
     * 更新指定播放实例的音高/倍速（可选能力）。
     * @param playId 播放实例编号。
     * @param pitch 音高倍率。
     * @param token `play` 返回的宿主令牌。
     */
    setPitch?(playId: number, pitch: number, token?: unknown): void;

    /**
     * 更新指定播放实例的立体声声像（可选能力）。
     * @param playId 播放实例编号。
     * @param pan 声像 `[-1, 1]`。
     * @param token `play` 返回的宿主令牌。
     */
    setPan?(playId: number, pan: number, token?: unknown): void;

    /**
     * 跳转到指定播放秒数（可选能力）。
     * @param playId 播放实例编号。
     * @param timeSeconds 目标播放秒数。
     * @param token `play` 返回的宿主令牌。
     */
    seek?(playId: number, timeSeconds: number, token?: unknown): void;

    /**
     * 获取当前播放进度秒数（可选能力）。
     * @param playId 播放实例编号。
     * @param token `play` 返回的宿主令牌。
     * @returns 当前秒数。
     */
    getPosition?(playId: number, token?: unknown): number;

    /**
     * 销毁后端并释放底层音频池资源（可选能力）。
     */
    destroy?(): void;
}

/**
 * 通用单次播放配置。
 */
export interface AudioPlayOptions {
    /**
     * 单实例相对音量 `[0, 1]`，默认 `1`。
     */
    volume?: number;

    /**
     * 音高/倍速倍率（`> 0`），默认 `1`。
     */
    pitch?: number;

    /**
     * 立体声声像 `[-1, 1]`，默认 `0`。
     */
    pan?: number;

    /**
     * 是否循环播放，默认 `false`（`playBgm` 默认 `true`）。
     */
    loop?: boolean;

    /**
     * 起始播放偏移秒数，默认 `0`。
     */
    startTimeSeconds?: number;

    /**
     * 渐入时长（秒），默认 `0`。
     */
    fadeInSeconds?: number;

    /**
     * 并发淘汰优先级（数值越大优先级越高，池满时优先保留高优先级实例），默认 `0`。
     */
    priority?: number;

    /**
     * 绑定的业务宿主（如 UI 控制器或场景实体），支持 `stopByOwner(owner)` 批量清理。
     */
    owner?: object | string;

    /**
     * 播放完成或被停止时的回调（传入 `completedNormally` 表示是否自然播放完毕）。
     */
    onComplete?: (completedNormally: boolean) => void;
}

/**
 * BGM 播放配置。
 */
export interface BgmPlayOptions extends AudioPlayOptions {
    /**
     * 若目标 BGM 与当前正在播放的 BGM 相同，是否强制从头重播，默认 `false`（平滑复用当前实例）。
     */
    restartIfSame?: boolean;

    /**
     * 切换 BGM 时的交叉淡入淡出时长（秒）；设置后同时作为旧曲淡出与新曲淡入默认时长。
     */
    crossfadeSeconds?: number;

    /**
     * 旧 BGM 单独指定的淡出时长（秒）；未传时取 `crossfadeSeconds ?? 0`。
     */
    fadeOutSeconds?: number;
}

/**
 * 音效（SFX）播放配置。
 */
export interface SfxPlayOptions extends AudioPlayOptions {
    /**
     * 同一 `assetKey` 最小触发冷却间隔（秒）；未传时使用模块默认 `defaultSfxCooldownSeconds`（传 `0` 可关闭单次节流）。
     */
    minIntervalSeconds?: number;

    /**
     * 同一 `assetKey` 允许同时发声的最大实例数；未传时使用模块默认上限。
     */
    maxSameSoundInstances?: number;
}

/**
 * 语音（Voice）播放配置。
 */
export interface VoicePlayOptions extends AudioPlayOptions {
    /**
     * 播放语音期间是否自动压低 BGM 音量（Ducking），默认 `true`。
     */
    duckBgm?: boolean;

    /**
     * 是否打断当前正在播放的其他语音，默认 `true`。
     */
    interruptPreviousVoice?: boolean;
}

/**
 * 音频设置与 `StorageModule` 绑定配置。
 */
export interface AudioStorageBindingOptions {
    /**
     * 存储键名，默认 `"audio.settings"`。
     */
    storageKey?: string;

    /**
     * 存储作用域（默认全局作用域 `Global`，全账号共享设备音量偏好；也可指定账号级作用域）。
     */
    scope?: StorageScopeInput;

    /**
     * 绑定时是否立即从存储加载已有设置，默认 `true`。
     */
    loadImmediately?: boolean;
}

/**
 * 持久化的音频混音偏好数据结构。
 */
export interface PersistedAudioSettings {
    /**
     * 各通道音量映射。
     */
    volumes: Record<string, number>;

    /**
     * 各通道静音开关映射。
     */
    muted: Record<string, boolean>;
}

/**
 * 单个播放实例控制句柄。
 */
export interface IAudioHandle {
    /**
     * 播放实例唯一编号（被节流或并发丢弃时为 `0`）。
     */
    readonly playId: number;

    /**
     * 音频逻辑键名。
     */
    readonly assetKey: string;

    /**
     * 所属混音通道。
     */
    readonly channel: AudioChannelName;

    /**
     * 当前实例是否仍在播放或异步加载队列中。
     */
    readonly isPlaying: boolean;

    /**
     * 当前实例是否处于暂停状态。
     */
    readonly isPaused: boolean;

    /**
     * 停止该音频实例（可指定淡出秒数）。
     * @param fadeOutSeconds 可选淡出秒数，默认 `0` 立即停止。
     */
    stop(fadeOutSeconds?: number): void;

    /**
     * 暂停该音频实例。
     */
    pause(): void;

    /**
     * 恢复该音频实例。
     */
    resume(): void;

    /**
     * 动态调整该音频实例自身相对音量 `[0, 1]`。
     * @param volume 实例相对音量 `[0, 1]`。
     */
    setVolume(volume: number): void;

    /**
     * 动态调整该音频实例音高倍率。
     * @param pitch 音高倍率（`> 0`）。
     */
    setPitch(pitch: number): void;
}

/**
 * 通道状态快照。
 */
export interface AudioChannelStateSnapshot {
    /**
     * 通道名称。
     */
    readonly channel: string;

    /**
     * 通道设置音量 `[0, 1]`。
     */
    readonly volume: number;

    /**
     * 通道自身是否静音。
     */
    readonly muted: boolean;

    /**
     * 叠加 Master 与焦点状态后的有效总线音量 `[0, 1]`。
     */
    readonly effectiveVolume: number;

    /**
     * 当前活动实例数。
     */
    readonly activeCount: number;

    /**
     * 通道最大并发上限。
     */
    readonly maxInstances: number;
}

/**
 * 活动音频实例诊断信息。
 */
export interface AudioInstanceDiagnosticsInfo {
    /**
     * 播放编号。
     */
    readonly playId: number;

    /**
     * 通道名称。
     */
    readonly channel: string;

    /**
     * 资源键名。
     */
    readonly assetKey: string;

    /**
     * 是否仍在异步加载剪辑中。
     */
    readonly isLoading: boolean;

    /**
     * 是否暂停。
     */
    readonly isPaused: boolean;

    /**
     * 是否循环。
     */
    readonly loop: boolean;

    /**
     * 当前最终合成音量。
     */
    readonly finalVolume: number;
}

/**
 * 音频模块运行时诊断快照。
 */
export interface AudioDiagnosticsSnapshot {
    /**
     * 当前后端名称。
     */
    readonly backendName: string;

    /**
     * 当前活动实例总数。
     */
    readonly activeInstanceCount: number;

    /**
     * 当前正在播放的主 BGM 键名（无则为 `null`）。
     */
    readonly activeBgmKey: string | null;

    /**
     * BGM 历史栈深度。
     */
    readonly bgmStackDepth: number;

    /**
     * 当前应用窗口是否处于焦点激活状态。
     */
    readonly appFocused: boolean;

    /**
     * 当前语音压低 BGM 的实时系数 `[0, 1]`。
     */
    readonly bgmDuckingFactor: number;

    /**
     * 各通道状态快照。
     */
    readonly channels: AudioChannelStateSnapshot[];

    /**
     * 活动实例列表。
     */
    readonly activeInstances: AudioInstanceDiagnosticsInfo[];
}

/**
 * 跨引擎音频管理模块公共契约。
 */
export interface IAudioModule {
    /**
     * 当前音频后端实例。
     */
    readonly backend: IAudioBackend;

    /**
     * 当前活动播放实例总数。
     */
    readonly activeInstanceCount: number;

    /**
     * 当前主 BGM 逻辑键名（未播放时为 `null`）。
     */
    readonly currentBgmKey: string | null;

    /**
     * 注入底层音频播放后端。
     * @param backend 音频后端实现。
     */
    setBackend(backend: IAudioBackend): void;

    /**
     * 绑定 `FLAssetModule` 以自动按引用计数加载与释放音频剪辑资源。
     * @param assetModule 资源模块实例（传 `null` 解绑）。
     * @param defaultBundle 默认音频 Bundle 名称（默认 `"audio"`）。
     * @param defaultAssetType 默认音频剪辑构造函数。
     */
    setAssetModule(
        assetModule: IFLAssetModule | null,
        defaultBundle?: string,
        defaultAssetType?: Constructor<Object>
    ): void;

    /**
     * 绑定 `StorageModule` 实现各通道音量与静音状态自动持久化。
     * @param storageModule 存储模块实例。
     * @param options 存储键与作用域配置。
     */
    bindStorage(storageModule: StorageModule, options?: AudioStorageBindingOptions): void;

    /**
     * 解除与 `StorageModule` 的自动持久化绑定。
     */
    unbindStorage(): void;

    /**
     * 设置指定混音通道音量 `[0, 1]`。
     * @param channel 混音通道名。
     * @param volume 音量值 `[0, 1]`。
     */
    setVolume(channel: AudioChannelName, volume: number): void;

    /**
     * 获取指定混音通道设置音量 `[0, 1]`。
     * @param channel 混音通道名。
     * @returns 通道音量。
     */
    getVolume(channel: AudioChannelName): number;

    /**
     * 设置指定混音通道静音状态。
     * @param channel 混音通道名。
     * @param muted 是否静音。
     */
    setMuted(channel: AudioChannelName, muted: boolean): void;

    /**
     * 获取指定混音通道自身是否静音。
     * @param channel 混音通道名。
     * @returns 静音时返回 `true`。
     */
    isMuted(channel: AudioChannelName): boolean;

    /**
     * 获取指定通道叠加 Master 后的有效总线音量 `[0, 1]`。
     * @param channel 混音通道名。
     * @returns 有效总线音量。
     */
    getEffectiveVolume(channel: AudioChannelName): number;

    /**
     * 播放或交叉淡入切换背景音乐（BGM）。
     * @param source 音频源。
     * @param options BGM 播放与渐变配置。
     * @returns 音频控制句柄。
     */
    playBgm(source: AudioAssetSource, options?: BgmPlayOptions): IAudioHandle;

    /**
     * 压入临时背景音乐（如进入 Boss 阶段或小玩法），后续可通过 `popBgm` 恢复上一首 BGM。
     * @param source 临时 BGM 音频源。
     * @param options BGM 播放与渐变配置。
     * @returns 音频控制句柄。
     */
    pushBgm(source: AudioAssetSource, options?: BgmPlayOptions): IAudioHandle;

    /**
     * 弹出当前临时 BGM 并恢复栈顶上一首 BGM；若栈为空则停止当前 BGM。
     * @param crossfadeSeconds 恢复切换时的交叉淡入淡出秒数。
     * @returns 恢复后的 BGM 控制句柄（栈为空时返回 `null`）。
     */
    popBgm(crossfadeSeconds?: number): IAudioHandle | null;

    /**
     * 停止当前背景音乐（同时清空压栈记录）。
     * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
     */
    stopBgm(fadeOutSeconds?: number): void;

    /**
     * 暂停当前背景音乐。
     */
    pauseBgm(): void;

    /**
     * 恢复当前背景音乐。
     */
    resumeBgm(): void;

    /**
     * 播放游戏音效（自动执行同音效冷却节流与并发上限淘汰）。
     * @param source 音频源。
     * @param options 音效配置。
     * @returns 音频控制句柄。
     */
    playSfx(source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle;

    /**
     * 播放界面交互音效（走 `AudioChannel.UI` 独立总线）。
     * @param source 音频源。
     * @param options 音效配置。
     * @returns 音频控制句柄。
     */
    playUiSound(source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle;

    /**
     * 播放角色语音/配音（默认打断上一条语音并自动平滑压低 BGM 音量）。
     * @param source 音频源。
     * @param options 语音配置。
     * @returns 音频控制句柄。
     */
    playVoice(source: AudioAssetSource, options?: VoicePlayOptions): IAudioHandle;

    /**
     * 停止绑定到指定业务宿主的全部音频实例。
     * @param owner 宿主对象或标识。
     * @returns 停止的实例数量。
     */
    stopByOwner(owner: object | string): number;

    /**
     * 停止指定通道的全部音频实例。
     * @param channel 通道名称。
     * @param fadeOutSeconds 可选淡出秒数。
     * @returns 停止或进入淡出的实例数量。
     */
    stopChannel(channel: AudioChannelName, fadeOutSeconds?: number): number;

    /**
     * 立即停止全部通道音频实例。
     */
    stopAll(): void;

    /**
     * 通知应用前后台焦点状态切换（适配微信小游戏 `onShow/onHide` 与桌面切后台静音恢复）。
     * @param focused 是否处于前台焦点。
     */
    setAppFocused(focused: boolean): void;

    /**
     * 导出音频模块诊断快照。
     * @returns 诊断快照。
     */
    dumpDiagnosticsSnapshot(): AudioDiagnosticsSnapshot;
}
