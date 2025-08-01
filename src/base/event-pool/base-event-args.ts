import { Identifiable } from "../data-struct/identifiable";
import { FlFrameworkEventArgs } from "../framework/core/fl-framework-event-args";

/*
 * @Author: Feeling
 * @Date: 2025-03-19 14:21:01
 * @LastEditTime: 2025-03-31 17:22:13
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\event-pool\base-event-args.ts
 * @Description: 
 */
export abstract class BaseEventArgs extends Identifiable implements FlFrameworkEventArgs {
    abstract clear(): void;
    public static readonly EVENT_ID: Symbol = BaseEventArgs.typeId;
    /**
     * 事件类型编号
     */
    get id(): Symbol {
        return this.typeId;
    };
}