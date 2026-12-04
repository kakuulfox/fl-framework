/*
 * @Author: Feeling
 * @Date: 2025-03-12 23:13:13
 * @LastEditTime: 2025-03-12 23:17:37
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\fsm\fsm-base.ts
 * @Description: 
 */
export abstract class FsmBase {
    private _name: string;
    constructor() {
        this._name = "";
    }

    get name(): string {
        return this._name;
    }
    set name(value: string) {
        this._name = value;
    }

    abstract get fsmStateCount(): number;
    abstract get isRunning(): boolean;
    abstract get isDestroyed(): boolean;
    abstract get currentStateName(): string | null;
    abstract get currentStateTime(): number;
    abstract get ownerType(): any;

    /**
     * 有限状态机轮询。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位
     * @param realElapseSeconds 当前已流逝时间，以秒为单位.
     */
    abstract update(elapseSeconds: number, realElapseSeconds: number): void;

    /**
     * 关闭并清理有限状态机。
     */
    abstract shutdown(): void;
}






