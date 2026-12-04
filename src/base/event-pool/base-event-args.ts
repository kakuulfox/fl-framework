import { Identifiable } from "../data-struct/identifiable";
import { EventKey } from "../data-struct/type";
import { FlFrameworkEventArgs } from "../framework/core/fl-framework-event-args";

/**
 * 事件参数抽象基类。
 */
export abstract class BaseEventArgs extends Identifiable implements FlFrameworkEventArgs {
    abstract clear(): void;

    public static readonly EVENT_ID: EventKey = /*#__PURE__*/ Symbol("BaseEventArgs");

    /**
     * 事件类型唯一标识。
     */
    get id(): EventKey {
        return this.typeId;
    }
}
