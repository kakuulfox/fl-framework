import { AudioBackendPlayParams, IAudioBackend } from "./audio-types";

type NullVoiceRecord = {
    params: AudioBackendPlayParams;
    volume: number;
    pitch: number;
    pan: number;
    position: number;
    paused: boolean;
};

/**
 * 默认无宿主空音频后端（用于单元测试、无头构建与未绑定引擎音频前的安全回退）。
 */
export class NullAudioBackend implements IAudioBackend {
    private readonly _voices = new Map<number, NullVoiceRecord>();

    /**
     * 当前模拟存活的底层发声通道数量。
     * @returns 存活通道数量。
     */
    public get activeVoiceCount(): number {
        return this._voices.size;
    }

    /**
     * 启动模拟播放。
     * @param params 播放请求参数。
     * @returns 模拟句柄记录。
     */
    public play(params: AudioBackendPlayParams): unknown {
        const record: NullVoiceRecord = {
            params,
            volume: params.volume,
            pitch: params.pitch,
            pan: params.pan,
            position: params.startTimeSeconds,
            paused: false
        };
        this._voices.set(params.playId, record);
        return record;
    }

    /**
     * 停止模拟播放。
     * @param playId 播放实例编号。
     */
    public stop(playId: number): void {
        this._voices.delete(playId);
    }

    /**
     * 暂停模拟播放。
     * @param playId 播放实例编号。
     */
    public pause(playId: number): void {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.paused = true;
        }
    }

    /**
     * 恢复模拟播放。
     * @param playId 播放实例编号。
     */
    public resume(playId: number): void {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.paused = false;
        }
    }

    /**
     * 更新模拟实例音量。
     * @param playId 播放实例编号。
     * @param volume 合成音量 `[0, 1]`。
     */
    public setVolume(playId: number, volume: number): void {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.volume = volume;
        }
    }

    /**
     * 更新模拟实例音高。
     * @param playId 播放实例编号。
     * @param pitch 音高倍率。
     */
    public setPitch(playId: number, pitch: number): void {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.pitch = pitch;
        }
    }

    /**
     * 更新模拟实例声像。
     * @param playId 播放实例编号。
     * @param pan 声像 `[-1, 1]`。
     */
    public setPan(playId: number, pan: number): void {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.pan = pan;
        }
    }

    /**
     * 更新模拟播放位置。
     * @param playId 播放实例编号。
     * @param timeSeconds 目标秒数。
     */
    public seek(playId: number, timeSeconds: number): void {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.position = Math.max(0, timeSeconds);
        }
    }

    /**
     * 读取模拟实例当前位置。
     * @param playId 播放实例编号。
     * @returns 当前秒数。
     */
    public getPosition(playId: number): number {
        return this._voices.get(playId)?.position ?? 0;
    }

    /**
     * 读取模拟实例当前实时音量（便于测试断言混音与渐变结果）。
     * @param playId 播放实例编号。
     * @returns 实时合成音量；不存在时返回 `-1`。
     */
    public getVoiceVolume(playId: number): number {
        return this._voices.get(playId)?.volume ?? -1;
    }

    /**
     * 手动触发指定非循环模拟实例自然播放结束（便于测试验证语音 Ducking 恢复与 `onComplete`）。
     * @param playId 播放实例编号。
     * @returns 成功触发时返回 `true`。
     */
    public simulateEnded(playId: number): boolean {
        const voice = this._voices.get(playId);
        if (!voice) {
            return false;
        }
        this._voices.delete(playId);
        voice.params.onEnded();
        return true;
    }

    /**
     * 清空全部模拟实例。
     */
    public destroy(): void {
        this._voices.clear();
    }
}
