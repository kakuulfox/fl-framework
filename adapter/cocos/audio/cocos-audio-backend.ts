import { AudioClip, AudioSource, Node } from "cc";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { audio } from "../../../src/fl-framework-core";

/**
 * Cocos 音频后端构造参数。
 */
export interface CocosAudioBackendOptions {
    /**
     * 挂载池化 `AudioSource` 子节点的宿主根节点（未传时创建独立节点）。
     */
    hostRoot?: Node | null;

    /**
     * 音频挂载容器节点名称，默认 `"__fl_audio_root__"`。
     */
    rootNodeName?: string;

    /**
     * 空闲池保留的最大 `AudioSource` 组件数量，默认 `16`。
     */
    maxIdleSources?: number;
}

type ActiveCocosVoice = {
    playId: number;
    node: Node;
    source: AudioSource;
    endedHandler: () => void;
    stopped: boolean;
};

const AUDIO_ENDED_EVENT = (AudioSource as unknown as { EventType?: { ENDED?: string } }).EventType?.ENDED ?? "ended";

/**
 * 基于 Cocos Creator 3.x `AudioSource` 节点池的音频播放后端。
 */
export class CocosAudioBackend implements audio.IAudioBackend {
    /**
     * 后端诊断名称。
     */
    public readonly name = "CocosAudioBackend";

    private readonly _maxIdleSources: number;
    private readonly _idlePool: Array<{ node: Node; source: AudioSource }> = [];
    private readonly _activeVoices = new Map<number, ActiveCocosVoice>();
    private _audioRoot: Node | null;
    private readonly _ownsRoot: boolean;
    private _createdCount = 0;

    constructor(options: CocosAudioBackendOptions = {}) {
        this._maxIdleSources = Math.max(0, options.maxIdleSources ?? 16);
        const rootName = options.rootNodeName ?? "__fl_audio_root__";
        if (options.hostRoot) {
            const existing = options.hostRoot.getChildByName?.(rootName) ?? null;
            if (existing) {
                this._audioRoot = existing;
                this._ownsRoot = false;
            } else {
                const created = new Node(rootName);
                options.hostRoot.addChild?.(created);
                this._audioRoot = created;
                this._ownsRoot = true;
            }
        } else {
            this._audioRoot = new Node(rootName);
            this._ownsRoot = true;
        }
    }

    /**
     * 启动 Cocos `AudioSource` 播放。
     * @param params 播放参数。
     * @returns 内部播放令牌。
     */
    public play(params: audio.AudioBackendPlayParams): unknown {
        if (!params.clip) {
            throw new FlFrameworkException(
                `CocosAudioBackend requires a loaded AudioClip for "${params.assetKey}". Bind AudioModule.setAssetModule(assetModule, bundle, AudioClip) or pass { assetKey, clip }.`
            );
        }

        const slot = this.acquireSlot();
        const src = slot.source;
        src.clip = params.clip as AudioClip;
        src.volume = params.volume;
        src.loop = params.loop;
        if (params.startTimeSeconds > 0) {
            src.currentTime = params.startTimeSeconds;
        }

        const voice: ActiveCocosVoice = {
            playId: params.playId,
            node: slot.node,
            source: src,
            stopped: false,
            endedHandler: () => {
                if (voice.stopped || params.loop) {
                    return;
                }
                this.releaseVoice(voice, false);
                params.onEnded();
            }
        };

        slot.node.on?.(AUDIO_ENDED_EVENT, voice.endedHandler);
        this._activeVoices.set(params.playId, voice);
        src.play();
        return voice;
    }

    /**
     * 停止指定 `AudioSource` 实例并回收。
     * @param playId 播放编号。
     */
    public stop(playId: number): void {
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.releaseVoice(voice, true);
        }
    }

    /**
     * 暂停指定 `AudioSource` 实例。
     * @param playId 播放编号。
     */
    public pause(playId: number): void {
        this._activeVoices.get(playId)?.source.pause();
    }

    /**
     * 恢复指定 `AudioSource` 实例。
     * @param playId 播放编号。
     */
    public resume(playId: number): void {
        this._activeVoices.get(playId)?.source.play();
    }

    /**
     * 更新指定 `AudioSource` 实例音量 `[0, 1]`。
     * @param playId 播放编号。
     * @param volume 合成音量 `[0, 1]`。
     */
    public setVolume(playId: number, volume: number): void {
        const voice = this._activeVoices.get(playId);
        if (voice) {
            voice.source.volume = volume;
        }
    }

    /**
     * 跳转到指定播放秒数。
     * @param playId 播放编号。
     * @param timeSeconds 目标秒数。
     */
    public seek(playId: number, timeSeconds: number): void {
        const voice = this._activeVoices.get(playId);
        if (voice) {
            voice.source.currentTime = Math.max(0, timeSeconds);
        }
    }

    /**
     * 获取当前播放秒数。
     * @param playId 播放编号。
     * @returns 当前播放秒数。
     */
    public getPosition(playId: number): number {
        return this._activeVoices.get(playId)?.source.currentTime ?? 0;
    }

    /**
     * 销毁后端并清理全部池化节点。
     */
    public destroy(): void {
        for (const voice of this._activeVoices.values()) {
            this.releaseVoice(voice, true);
        }
        this._activeVoices.clear();

        while (this._idlePool.length > 0) {
            const slot = this._idlePool.pop()!;
            slot.node.destroy?.();
        }

        if (this._ownsRoot && this._audioRoot) {
            this._audioRoot.destroy?.();
        }
        this._audioRoot = null;
    }

    private acquireSlot(): { node: Node; source: AudioSource } {
        const reused = this._idlePool.pop();
        if (reused) {
            return reused;
        }

        this._createdCount += 1;
        const node = new Node(`__fl_audio_src_${this._createdCount}`);
        if (this._audioRoot) {
            this._audioRoot.addChild?.(node);
        }
        const source = node.addComponent(AudioSource);
        source.playOnAwake = false;
        return { node, source };
    }

    private releaseVoice(voice: ActiveCocosVoice, callStop: boolean): void {
        if (voice.stopped) {
            return;
        }
        voice.stopped = true;
        this._activeVoices.delete(voice.playId);

        voice.node.off?.(AUDIO_ENDED_EVENT, voice.endedHandler);
        if (callStop) {
            voice.source.stop();
        }
        voice.source.clip = null;

        if (this._idlePool.length < this._maxIdleSources && this._audioRoot) {
            this._idlePool.push({ node: voice.node, source: voice.source });
        } else {
            voice.node.destroy?.();
        }
    }
}
