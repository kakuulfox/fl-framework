/*
 * @Author: Feeling
 * @Date: 2025-03-18 18:02:51
 * @LastEditTime: 2025-03-20 16:21:39
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\fl-framework-module.ts
 * @Description: 游戏框架模块抽象类
 */

export abstract class FLFrameworkModule {

    /**
     * 模块优先级
     */
    private _priority: number = 0;
    public get priority(): number {
        return this._priority;
    }
    public set priority(value: number) {
        this._priority = value;
    }
    /**
     * 模块初始化
     */
    public init(): void {

    }

    /**
     * 模块销毁
     */
    public destroy(): void {

    }

    /**
     * 模块更新
     * @param elapseSeconds 逻辑流逝时间
     * @param realElapseSeconds 真实流逝时间
     */
    public abstract update(elapseSeconds: number, realElapseSec: number): void;

}