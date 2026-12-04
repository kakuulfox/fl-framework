import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { GodotResourceLoaderHost, resolveGodotAudioPlayerFactory, resolveGodotResourceLoader } from "../runtime/godot-host-registry";

/**
 * 纯 JS 层的 Godot `AudioStreamPlayer` 鸭子类型契约（兼容官方 GodotJS 下划线风格与自研类 GodotJS 驼峰风格）。
 */
export interface GodotAudioStreamPlayerLike {
    /** 节点名称（兼容 `string` 与 `StringName` 对象）。 */
    name?: string | Object;
    /** 音频流资源对象。 */
    stream?: Object | null;
    /** 分贝音量（Godot 默认 `volume_db`，静音底噪 `-80` dB，`0` dB 为单位增益）。 */
    volume_db?: number;
    /** 驼峰风格分贝音量兼容字段。 */
    volumeDb?: number;
    /** 音高倍率（Godot `pitch_scale`）。 */
    pitch_scale?: number;
    /** 驼峰风格音高倍率兼容字段。 */
    pitchScale?: number;
    /** 暂停状态（Godot `stream_paused`）。 */
    stream_paused?: boolean;
    /** 驼峰风格暂停状态兼容字段。 */
    streamPaused?: boolean;
    /** Godot 音频总线名（兼容 `string` 与 `StringName` 对象）。 */
    bus?: string | Object;
    /** 播放结束信号对象（支持 `.connect(cb)` / `.disconnect(cb)`）。 */
    finished?: {
        connect?(callback: any, ...args: any[]): unknown;
        disconnect?(callback: any): unknown;
        is_connected?(callback: any): boolean;
        isConnected?(callback: any): boolean;
    };
    /**
     * 连接 Godot 节点信号（兼容 GDExtension `Object.connect("finished", cb)`）。
     * @param signal 信号名。
     * @param listener 回调函数。
     * @param args 可选标志参数。
     * @returns 连接状态或返回值。
     */
    connect?(signal: any, listener: any, ...args: any[]): unknown;
    /**
     * 断开 Godot 节点信号（兼容 GDExtension `Object.disconnect("finished", cb)`）。
     * @param signal 信号名。
     * @param listener 回调函数。
     * @returns 断开状态或返回值。
     */
    disconnect?(signal: any, listener: any): unknown;
    /**
     * 启动播放。
     * @param fromPosition 起始播放秒数。
     */
    play?(fromPosition?: number): void;
    /** 停止播放。 */
    stop?(): void;
    /**
     * 跳转播放秒数。
     * @param toPosition 目标播放秒数。
     */
    seek?(toPosition: number): void;
    /**
     * 获取当前播放秒数（下划线风格）。
     * @returns 当前播放秒数。
     */
    get_playback_position?(): number;
    /**
     * 获取当前播放秒数（驼峰风格）。
     * @returns 当前播放秒数。
     */
    getPlaybackPosition?(): number;
    /** 销毁节点（下划线风格）。 */
    queue_free?(): void;
    /** 销毁节点（驼峰风格）。 */
    queueFree?(): void;
}

/**
 * 纯 JS 层的 Godot 父挂载节点契约。
 */
export interface GodotAudioParentNodeLike {
    /**
     * 添加子节点（下划线风格）。
     * @param child 子节点对象。
     * @param args 可选宿主扩展参数。
     */
    add_child?(child: any, ...args: any[]): void;
    /**
     * 添加子节点（驼峰风格）。
     * @param child 子节点对象。
     * @param args 可选宿主扩展参数。
     */
    addChild?(child: any, ...args: any[]): void;
    /**
     * 移除子节点（下划线风格）。
     * @param child 子节点对象。
     */
    remove_child?(child: any): void;
    /**
     * 移除子节点（驼峰风格）。
     * @param child 子节点对象。
     */
    removeChild?(child: any): void;
}

/**
 * Godot 函数式音频桥接 Hook 类型别名。
 */
export type GodotAudioBackendHooks<TToken = unknown> = fl.audio.HookAudioBackendHooks<TToken>;

/**
 * Godot `AudioStreamPlayer` 池化后端构造配置。
 */
export interface GodotAudioPlayerBackendOptions {
    /**
     * 挂载池化 `AudioStreamPlayer` 节点的宿主父节点（可选）。
     */
    hostRoot?: GodotAudioParentNodeLike;

    /**
     * 创建 `AudioStreamPlayer` 节点的工厂函数；未传时通过 `resolveGodotAudioPlayerFactory` 从宿主注册表解析。
     */
    createPlayer?: (nodeName: string) => GodotAudioStreamPlayerLike;

    /**
     * 可选 `AudioStreamPlayer` 构造函数。
     */
    AudioStreamPlayer?: new () => GodotAudioStreamPlayerLike;

    /**
     * 当 `params.clip` 未由 `FLAssetModule` 预加载提供时，用于按 `assetKey` 同步加载音频流的 `ResourceLoader`。
     */
    resourceLoader?: GodotResourceLoaderHost | null;

    /**
     * 空闲池最大缓存 `AudioStreamPlayer` 数量，默认 `16`。
     */
    maxIdlePlayers?: number;

    /**
     * 通道名到 Godot `AudioServer` 总线名的可选映射函数。
     */
    resolveBusName?: (channel: fl.audio.AudioChannelName) => string | undefined;

    /**
     * 线性音量 `[0, 1]` 转分贝（dB）的自定义转换函数（默认 `<= 0.0001` 映射为 `-80` dB，其余为 `20 * log10(volume)`）。
     */
    linearToDb?: (linearVolume: number) => number;
}

type ActiveGodotVoice = {
    playId: number;
    player: GodotAudioStreamPlayerLike;
    loop: boolean;
    startTimeSeconds: number;
    finishedHandler: () => void;
    stopped: boolean;
};

const MIN_GODOT_VOLUME_DB = -80;

/**
 * 将 `[0, 1]` 线性音量转换为 Godot `volume_db` 分贝值。
 * @param linear 线性音量 `[0, 1]`。
 * @returns 对应的分贝值 `[-80, 0]`。
 */
export function godotLinearToDb(linear: number): number {
    if (typeof linear !== "number" || !Number.isFinite(linear) || linear <= 0.0001) {
        return MIN_GODOT_VOLUME_DB;
    }
    if (linear >= 1) {
        return 0;
    }
    return Math.max(MIN_GODOT_VOLUME_DB, 20 * Math.log10(linear));
}

/**
 * 纯 JS 注入式 Godot 音频后端（零顶层 `import "godot"`，兼容官方 GodotJS 与自研类 GodotJS 运行时）。
 * 既支持直接传入自定义函数 `hooks`，也支持基于 `AudioStreamPlayer` 自动池化复用。
 */
export class GodotAudioBackend implements fl.audio.IAudioBackend {
    /**
     * 后端诊断名称。
     */
    public readonly name = "GodotAudioBackend";

    private readonly _hookDelegate: fl.audio.HookAudioBackend | null;
    private readonly _options: GodotAudioPlayerBackendOptions;
    private readonly _idlePlayers: GodotAudioStreamPlayerLike[] = [];
    private readonly _activeVoices = new Map<number, ActiveGodotVoice>();
    private _createdCounter = 0;

    constructor(optionsOrHooks: GodotAudioPlayerBackendOptions | GodotAudioBackendHooks = {}) {
        if (isHookConfig(optionsOrHooks)) {
            this._hookDelegate = new fl.audio.HookAudioBackend(optionsOrHooks, { name: "GodotAudioBackend" });
            this._options = {};
        } else {
            this._hookDelegate = null;
            this._options = optionsOrHooks;
        }
    }

    /**
     * 当前空闲池中的 `AudioStreamPlayer` 节点数。
     * @returns 空闲播放器数量。
     */
    public get idlePlayerCount(): number {
        return this._idlePlayers.length;
    }

    /**
     * 启动音频播放。
     * @param params 播放参数。
     * @returns 内部播放令牌。
     */
    public play(params: fl.audio.AudioBackendPlayParams): unknown {
        if (this._hookDelegate) {
            return this._hookDelegate.play(params);
        }

        const stream = this.resolveStream(params);
        const player = this.acquirePlayer();
        this.applyVolumeDb(player, params.volume);
        this.applyPitch(player, params.pitch);
        this.applyPaused(player, false);

        if (this._options.resolveBusName) {
            const busName = this._options.resolveBusName(params.channel);
            if (busName) {
                player.bus = busName;
            }
        }

        player.stream = stream;

        const voice: ActiveGodotVoice = {
            playId: params.playId,
            player,
            loop: params.loop,
            startTimeSeconds: params.startTimeSeconds,
            stopped: false,
            finishedHandler: () => {
                if (voice.stopped) {
                    return;
                }
                if (voice.loop) {
                    voice.player.play?.(0);
                    return;
                }
                this.releaseVoice(voice, false);
                params.onEnded();
            }
        };

        if (player.finished?.connect) {
            const alreadyConnected = player.finished.is_connected?.(voice.finishedHandler)
                || player.finished.isConnected?.(voice.finishedHandler);
            if (!alreadyConnected) {
                player.finished.connect(voice.finishedHandler);
            }
        } else if (typeof player.connect === "function") {
            try {
                player.connect("finished", voice.finishedHandler);
            } catch {
                // Ignore if already connected or unsupported by mock player.
            }
        }

        this._activeVoices.set(params.playId, voice);
        player.play?.(params.startTimeSeconds);
        return voice;
    }

    /**
     * 停止指定音频实例并回收到播放器池。
     * @param playId 播放编号。
     * @param token 播放令牌。
     */
    public stop(playId: number, token?: unknown): void {
        if (this._hookDelegate) {
            this._hookDelegate.stop(playId, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.releaseVoice(voice, true);
        }
    }

    /**
     * 暂停指定音频实例。
     * @param playId 播放编号。
     * @param token 播放令牌。
     */
    public pause(playId: number, token?: unknown): void {
        if (this._hookDelegate) {
            this._hookDelegate.pause(playId, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.applyPaused(voice.player, true);
        }
    }

    /**
     * 恢复指定音频实例。
     * @param playId 播放编号。
     * @param token 播放令牌。
     */
    public resume(playId: number, token?: unknown): void {
        if (this._hookDelegate) {
            this._hookDelegate.resume(playId, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.applyPaused(voice.player, false);
        }
    }

    /**
     * 更新指定音频实例音量 `[0, 1]`（自动转换为分贝 `volume_db`）。
     * @param playId 播放编号。
     * @param volume 线性音量 `[0, 1]`。
     * @param token 播放令牌。
     */
    public setVolume(playId: number, volume: number, token?: unknown): void {
        if (this._hookDelegate) {
            this._hookDelegate.setVolume(playId, volume, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.applyVolumeDb(voice.player, volume);
        }
    }

    /**
     * 更新指定音频实例音高倍率。
     * @param playId 播放编号。
     * @param pitch 音高倍率。
     * @param token 播放令牌。
     */
    public setPitch(playId: number, pitch: number, token?: unknown): void {
        if (this._hookDelegate) {
            this._hookDelegate.setPitch(playId, pitch, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.applyPitch(voice.player, pitch);
        }
    }

    /**
     * 跳转到指定播放进度秒数。
     * @param playId 播放编号。
     * @param timeSeconds 目标秒数。
     * @param token 播放令牌。
     */
    public seek(playId: number, timeSeconds: number, token?: unknown): void {
        if (this._hookDelegate) {
            this._hookDelegate.seek(playId, timeSeconds, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            voice.player.seek?.(Math.max(0, timeSeconds));
        }
    }

    /**
     * 获取当前播放位置秒数。
     * @param playId 播放编号。
     * @param token 播放令牌。
     * @returns 当前播放秒数。
     */
    public getPosition(playId: number, token?: unknown): number {
        if (this._hookDelegate) {
            return this._hookDelegate.getPosition(playId, token);
        }
        const voice = this._activeVoices.get(playId);
        if (!voice) {
            return 0;
        }
        if (typeof voice.player.get_playback_position === "function") {
            return voice.player.get_playback_position();
        }
        if (typeof voice.player.getPlaybackPosition === "function") {
            return voice.player.getPlaybackPosition();
        }
        return 0;
    }

    /**
     * 销毁后端并释放全部池化 `AudioStreamPlayer` 节点。
     */
    public destroy(): void {
        if (this._hookDelegate) {
            this._hookDelegate.destroy();
            return;
        }

        for (const voice of this._activeVoices.values()) {
            this.releaseVoice(voice, true);
        }
        this._activeVoices.clear();

        while (this._idlePlayers.length > 0) {
            const player = this._idlePlayers.pop()!;
            this.destroyPlayerNode(player);
        }
    }

    private resolveStream(params: fl.audio.AudioBackendPlayParams): Object {
        if (params.clip) {
            return params.clip;
        }
        if (this._options.resourceLoader === null) {
            throw new FlFrameworkException(`GodotAudioBackend requires preloaded clip for "${params.assetKey}" when resourceLoader is disabled.`);
        }
        const loader = resolveGodotResourceLoader(this._options.resourceLoader);
        const loaded = loader.load<Object>(params.assetKey, "AudioStream");
        if (!loaded) {
            throw new FlFrameworkException(`GodotAudioBackend failed to load AudioStream "${params.assetKey}".`);
        }
        return loaded;
    }

    private acquirePlayer(): GodotAudioStreamPlayerLike {
        const reused = this._idlePlayers.pop();
        if (reused) {
            return reused;
        }

        const factory = resolveGodotAudioPlayerFactory({
            createPlayer: this._options.createPlayer,
            AudioStreamPlayer: this._options.AudioStreamPlayer
        });
        this._createdCounter += 1;
        const player = factory(`__fl_audio_${this._createdCounter}`);
        if (this._options.hostRoot) {
            if (typeof this._options.hostRoot.add_child === "function") {
                this._options.hostRoot.add_child(player as Object);
            } else if (typeof this._options.hostRoot.addChild === "function") {
                this._options.hostRoot.addChild(player as Object);
            }
        }
        return player;
    }

    private releaseVoice(voice: ActiveGodotVoice, callStop: boolean): void {
        if (voice.stopped) {
            return;
        }
        voice.stopped = true;
        this._activeVoices.delete(voice.playId);

        if (voice.player.finished?.disconnect) {
            voice.player.finished.disconnect(voice.finishedHandler);
        } else if (typeof voice.player.disconnect === "function") {
            try {
                voice.player.disconnect("finished", voice.finishedHandler);
            } catch {
                // Ignore if already disconnected.
            }
        }
        if (callStop) {
            voice.player.stop?.();
        }
        this.applyPaused(voice.player, false);
        voice.player.stream = null;

        const maxIdle = Math.max(0, this._options.maxIdlePlayers ?? 16);
        if (this._idlePlayers.length < maxIdle) {
            this._idlePlayers.push(voice.player);
        } else {
            this.destroyPlayerNode(voice.player);
        }
    }

    private destroyPlayerNode(player: GodotAudioStreamPlayerLike): void {
        if (this._options.hostRoot) {
            if (typeof this._options.hostRoot.remove_child === "function") {
                this._options.hostRoot.remove_child(player as Object);
            } else if (typeof this._options.hostRoot.removeChild === "function") {
                this._options.hostRoot.removeChild(player as Object);
            }
        }
        if (typeof player.queue_free === "function") {
            player.queue_free();
        } else if (typeof player.queueFree === "function") {
            player.queueFree();
        }
    }

    private applyVolumeDb(player: GodotAudioStreamPlayerLike, linearVolume: number): void {
        const db = this._options.linearToDb ? this._options.linearToDb(linearVolume) : godotLinearToDb(linearVolume);
        if ("volumeDb" in player && !("volume_db" in player)) {
            player.volumeDb = db;
        } else {
            player.volume_db = db;
        }
    }

    private applyPitch(player: GodotAudioStreamPlayerLike, pitch: number): void {
        if ("pitchScale" in player && !("pitch_scale" in player)) {
            player.pitchScale = pitch;
        } else {
            player.pitch_scale = pitch;
        }
    }

    private applyPaused(player: GodotAudioStreamPlayerLike, paused: boolean): void {
        if ("streamPaused" in player && !("stream_paused" in player)) {
            player.streamPaused = paused;
        } else {
            player.stream_paused = paused;
        }
    }
}

function isHookConfig(value: GodotAudioPlayerBackendOptions | GodotAudioBackendHooks): value is GodotAudioBackendHooks {
    return typeof (value as GodotAudioBackendHooks).play === "function"
        && typeof (value as GodotAudioBackendHooks).stop === "function"
        && typeof (value as GodotAudioBackendHooks).setVolume === "function";
}
