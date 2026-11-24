import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { AudioBackendPlayParams, IAudioBackend } from "./audio-types";

/**
 * 函数式 Hook 音频后端回调集合（适用于自研类 GodotJS、微信小游戏 `InnerAudioContext` 或自定义原生桥接）。
 */
export interface HookAudioBackendHooks<TToken = unknown> {
    /**
     * 启动底层音频播放并返回可选宿主句柄。
     * @param params 播放参数。
     * @returns 宿主音频句柄。
     */
    play(params: AudioBackendPlayParams): TToken;

    /**
     * 停止并释放底层音频句柄。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     */
    stop(playId: number, token?: TToken): void;

    /**
     * 暂停底层音频句柄。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     */
    pause?(playId: number, token?: TToken): void;

    /**
     * 恢复底层音频句柄。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     */
    resume?(playId: number, token?: TToken): void;

    /**
     * 设置底层音频句柄实时音量 `[0, 1]`。
     * @param playId 播放编号。
     * @param volume 最终音量 `[0, 1]`。
     * @param token 宿主句柄。
     */
    setVolume(playId: number, volume: number, token?: TToken): void;

    /**
     * 设置底层音频句柄音高倍率（可选）。
     * @param playId 播放编号。
     * @param pitch 音高倍率。
     * @param token 宿主句柄。
     */
    setPitch?(playId: number, pitch: number, token?: TToken): void;

    /**
     * 设置底层音频句柄声像（可选）。
     * @param playId 播放编号。
     * @param pan 声像 `[-1, 1]`。
     * @param token 宿主句柄。
     */
    setPan?(playId: number, pan: number, token?: TToken): void;

    /**
     * 跳转到底层播放进度（可选）。
     * @param playId 播放编号。
     * @param timeSeconds 秒数。
     * @param token 宿主句柄。
     */
    seek?(playId: number, timeSeconds: number, token?: TToken): void;

    /**
     * 读取底层播放进度（可选）。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     * @returns 秒数。
     */
    getPosition?(playId: number, token?: TToken): number;

    /**
     * 销毁宿主音频资源（可选）。
     */
    destroy?(): void;
}

/**
 * Hook 音频后端构造参数。
 */
export interface HookAudioBackendOptions {
    /**
     * 后端诊断显示名称。
     */
    name?: string;
}

/**
 * 基于宿主回调函数的通用跨平台音频后端。
 */
export class HookAudioBackend<TToken = unknown> implements IAudioBackend {
    /**
     * 后端诊断名称。
     */
    public readonly name: string;

    constructor(
        private readonly _hooks: HookAudioBackendHooks<TToken>,
        options: HookAudioBackendOptions = {}
    ) {
        if (!_hooks || typeof _hooks.play !== "function" || typeof _hooks.stop !== "function" || typeof _hooks.setVolume !== "function") {
            throw new FlFrameworkException("HookAudioBackend requires play, stop, and setVolume hooks.");
        }
        this.name = options.name ?? "HookAudioBackend";
    }

    /**
     * 调用宿主 `play` hook。
     * @param params 播放参数。
     * @returns 宿主句柄。
     */
    public play(params: AudioBackendPlayParams): TToken {
        return this._hooks.play(params);
    }

    /**
     * 调用宿主 `stop` hook。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     */
    public stop(playId: number, token?: unknown): void {
        this._hooks.stop(playId, token as TToken | undefined);
    }

    /**
     * 调用宿主 `pause` hook。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     */
    public pause(playId: number, token?: unknown): void {
        this._hooks.pause?.(playId, token as TToken | undefined);
    }

    /**
     * 调用宿主 `resume` hook。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     */
    public resume(playId: number, token?: unknown): void {
        this._hooks.resume?.(playId, token as TToken | undefined);
    }

    /**
     * 调用宿主 `setVolume` hook。
     * @param playId 播放编号。
     * @param volume 合成音量 `[0, 1]`。
     * @param token 宿主句柄。
     */
    public setVolume(playId: number, volume: number, token?: unknown): void {
        this._hooks.setVolume(playId, volume, token as TToken | undefined);
    }

    /**
     * 调用宿主 `setPitch` hook。
     * @param playId 播放编号。
     * @param pitch 音高倍率。
     * @param token 宿主句柄。
     */
    public setPitch(playId: number, pitch: number, token?: unknown): void {
        this._hooks.setPitch?.(playId, pitch, token as TToken | undefined);
    }

    /**
     * 调用宿主 `setPan` hook。
     * @param playId 播放编号。
     * @param pan 声像 `[-1, 1]`。
     * @param token 宿主句柄。
     */
    public setPan(playId: number, pan: number, token?: unknown): void {
        this._hooks.setPan?.(playId, pan, token as TToken | undefined);
    }

    /**
     * 调用宿主 `seek` hook。
     * @param playId 播放编号。
     * @param timeSeconds 目标秒数。
     * @param token 宿主句柄。
     */
    public seek(playId: number, timeSeconds: number, token?: unknown): void {
        this._hooks.seek?.(playId, timeSeconds, token as TToken | undefined);
    }

    /**
     * 调用宿主 `getPosition` hook。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     * @returns 播放位置秒数。
     */
    public getPosition(playId: number, token?: unknown): number {
        return this._hooks.getPosition ? this._hooks.getPosition(playId, token as TToken | undefined) : 0;
    }

    /**
     * 调用宿主 `destroy` hook。
     */
    public destroy(): void {
        this._hooks.destroy?.();
    }
}
