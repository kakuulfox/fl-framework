import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/index";
import { IEntity } from "../interface/i-entity";

export class ShowEntitySuccessEventArgs extends FlFrameworkEventArgs {
    private _entity: IEntity = null!;
    private _duration: number = 0;
    private _userData: Object | null = null;

    constructor() {
        super();
        this.clear();
    }

    get entity(): IEntity {
        return this._entity;
    }

    get duration(): number {
        return this._duration;
    }

    get userData(): Object | null {
        return this._userData;
    }

    /**
     * 创建显示实体成功事件。
     * @param entity 实体。
     * @param duration 显示耗时。
     * @param userData 用户自定义数据。
     * @returns 创建的显示实体成功事件。
     */
    static create(entity: IEntity, duration: number, userData?: Object | null): ShowEntitySuccessEventArgs {
        const eventArgs = ReferencePool.acquire(ShowEntitySuccessEventArgs);
        eventArgs._entity = entity;
        eventArgs._duration = duration;
        eventArgs._userData = userData ?? null;
        return eventArgs;
    }

    override clear(): void {
        this._entity = null!;
        this._duration = 0;
        this._userData = null;
    }
}
