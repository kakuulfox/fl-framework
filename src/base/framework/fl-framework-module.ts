/*
 * @Author: Feeling
 * @Date: 2025-03-18 18:02:51
 * @LastEditTime: 2026-12-07 10:42:00
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\base\framework\fl-framework-module.ts
 * @Description: 游戏框架模块抽象基类。
 */

/**
 * 框架全局低内存告警级别。
 */
export type FLLowMemoryLevel = "warning" | "critical";

export abstract class FLFrameworkModule {
    /**
     * 模块优先级。
     */
    private _priority = 0;

    public get priority(): number {
        return this._priority;
    }

    public set priority(value: number) {
        this._priority = value;
    }

    /**
     * 当前模块是否需要参与 `FLFrameworkLaunch.update` 每帧轮询。
     * 默认返回 `true`；纯事件驱动或按需查询模块可重写为 `false` 以免除每帧空遍历开销。
     */
    public get needsUpdate(): boolean {
        return true;
    }

    /**
     * 可选模块诊断标识，供运行时诊断采集器按标识做无静态耦合查找。
     */
    public get diagnosticModuleId(): string | null {
        return null;
    }

    /**
     * 模块初始化。
     */
    public init(): void {
    }

    /**
     * 模块销毁。
     */
    public destroy(): void {
    }

    /**
     * 可选低内存回收回调，由 `FLFrameworkLaunch.notifyLowMemory` 统一触发。
     * @param level 低内存告警级别。
     */
    public onLowMemory?(level: FLLowMemoryLevel): void;

    /**
     * 模块每帧更新。
     * @param elapseSeconds 逻辑流逝时间。
     * @param realElapseSec 真实流逝时间。
     */
    public abstract update(elapseSeconds: number, realElapseSec: number): void;
}
