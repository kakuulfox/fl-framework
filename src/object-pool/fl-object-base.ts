import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { IReference } from "../base/reference-pool/i-reference";

export abstract class FLObjectBase implements IReference {
    private _name: string;
    private _target: Object;
    private _locked: boolean;
    private _priority: number;
    private _lastUseTime: number;

    constructor() {
        this._name = "";
        this._target = null!;
        this._locked = false;
        this._priority = 0;
        this._lastUseTime = 0;
    }

    /** 对象名称。 */
    public get name(): string {
        return this._name;
    }

    /** 对象目标。 */
    public get target(): Object {
        return this._target;
    }

    /** 获取或设置对象是否被加锁。 */
    public get locked(): boolean {
        return this._locked;
    }
    public set locked(value: boolean) {
        this._locked = value;
    }

    /** 获取或设置对象优先级。 */
    public get priority(): number {
        return this._priority;
    }
    public set priority(value: number) {
        this._priority = value;
    }

    /** 获取或设置对象最后一次使用时间。 */
    public get lastUseTime(): number {
        return this._lastUseTime;
    }
    public set lastUseTime(value: number) {
        this._lastUseTime = value;
    }

    public get customCanReleaseFlag(): boolean {
        return true;
    }

    /**
     * 初始化对象。
     * @param target 对象目标。
     * @param name 对象名称。
     * @param locked 对象是否被加锁。
     * @param priority 对象优先级。
     */
    init(target: Object, name?: string, locked?: boolean, priority?: number): void {
        if (!target) {
            throw new FlFrameworkException("Target is invalid.");
        }
        this._target = target;
        this._name = name ?? "";
        this._locked = Boolean(locked);
        this._priority = priority ?? 0;
        this._lastUseTime = Date.now();
    }

    clear(): void {
        this._target = null!;
        this._name = "";
        this._locked = false;
        this._priority = 0;
        this._lastUseTime = 0;
    }

    onSpawn(): void {
    }

    onUnspawn(): void {
    }

    abstract release(isShutdown: boolean): void;
}
