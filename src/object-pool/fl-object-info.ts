/*
 * @Author: Feeling
 * @Date: 2025-03-21 11:34:59
 * @LastEditTime: 2025-03-21 17:05:34
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\fl-object-info.ts
 * @Description: 对象信息。
 */
export class FLObjectInfo {
    private readonly _name: string;
    private readonly _locked: boolean;
    private readonly _customCanReleaseFlag: boolean;
    private readonly _priority: number;
    private readonly _lastUseTime: number;
    private readonly _spawnCount: number;

    /**
     * 创建对象信息。
     * @param name 对象名称。
     * @param locked 是否锁定。
     * @param customCanReleaseFlag 是否自定义释放标志。
     * @param priority 优先级。
     * @param lastUseTime 最后使用时间。
     * @param spawnCount 获取次数。
    */
    constructor(name: string, locked: boolean, customCanReleaseFlag: boolean, priority: number, lastUseTime: number, spawnCount: number) {
        this._name = name;
        this._locked = locked;
        this._customCanReleaseFlag = customCanReleaseFlag;
        this._priority = priority;
        this._lastUseTime = lastUseTime;
        this._spawnCount = spawnCount;
    }

    /**
     * 对象名称。
    */
    get name(): string {
        return this._name;
    }

    /**
     * 是否锁定。
    */
    get locked(): boolean {
        return this._locked;
    }

    /**
     * 是否自定义释放标志。
    */
    get customCanReleaseFlag(): boolean {
        return this._customCanReleaseFlag;
    }

    /**
     * 优先级。
    */
    get priority(): number {
        return this._priority;
    }

    /**
     * 最后使用时间。
    */
    get lastUseTime(): number {
        return this._lastUseTime;
    }

    /**
     * 获取次数。
    */
    get spawnCount(): number {
        return this._spawnCount;
    }

    get isInUse(): boolean {
        return this._spawnCount > 0;
    }
}