import { RedDotKey } from "./red-dot-key";

/**
 * 红点布尔激活态或数值计数类型。
 */
export type RedDotValue = boolean | number;

/**
 * 红点父子节点聚合策略类型。
 */
export type RedDotAggregateMode = "any" | "sum" | "max" | "self";

/**
 * 红点节点当前运行时状态。
 */
export interface RedDotState {
    /** 标识节点的对象 key。 */
    readonly key: RedDotKey;

    /** 稳定节点 id，格式为 namespace:path。 */
    readonly id: string;

    /** 节点是否应显示为激活。 */
    readonly active: boolean;

    /** 红点数字数量。 */
    readonly count: number;

    /** 聚合后的原始红点值。 */
    readonly value: RedDotValue;

    /** 单调递增的状态版本。 */
    readonly version: number;

    /** 来自模块时间提供器的时间戳。 */
    readonly updatedAt: number;

    /** 最近一次改变节点的来源。 */
    readonly source: string;

    /** 规则求值失败时记录的最近错误。 */
    readonly error: Error | null;
}

/**
 * 注册红点节点时使用的选项。
 */
export interface RedDotNodeOptions {
    /** 自身值与子节点值的聚合策略。 */
    aggregate?: RedDotAggregateMode;

    /** 节点初始手动值。 */
    initialValue?: RedDotValue;
}

/**
 * 传给红点规则求值函数的上下文。
 */
export interface RedDotEvaluateContext {
    /** 当前正在求值的 key。 */
    readonly key: RedDotKey;

    /** 应用规则结果前的当前状态。 */
    readonly state: RedDotState;

    /** RedDotModule 模块实例。 */
    readonly module: any;
}

/**
 * 计算红点值的业务规则。
 */
export interface RedDotRule {
    /** 目标节点内可选的稳定规则 id。 */
    readonly id?: string;

    /** 可将此规则标脏的数据标签。 */
    readonly tags?: readonly string[];

    /** notifyLogin 是否应刷新此规则。 */
    readonly refreshOnLogin?: boolean;

    /**
     * 计算当前红点值。
     * @param context 红点求值上下文。
     * @returns 红点布尔值或数量。
     */
    evaluate(context: RedDotEvaluateContext): RedDotValue;
}

/**
 * 间隔或每日红点刷新计划选项。
 */
export interface RedDotScheduleOptions {
    /** 唯一刷新计划 id。 */
    readonly id: string;

    /** 计划触发时要标脏的 key。 */
    readonly keys: readonly RedDotKey[];

    /** 可选的间隔触发秒数。 */
    readonly intervalSeconds?: number;

    /** 可选的本地每日触发时间。 */
    readonly dailyAt?: {
        /** 本地小时，范围 0-23。 */
        readonly hour: number;

        /** 本地分钟，范围 0-59。 */
        readonly minute?: number;

        /** 本地秒，范围 0-59。 */
        readonly second?: number;
    };
}

/**
 * 首次查看红点规则选项。
 */
export interface RedDotFirstSeenOptions {
    /** 可刷新首次查看规则的数据标签。 */
    readonly tags?: readonly string[];

    /** notifyLogin 是否应刷新首次查看规则。 */
    readonly refreshOnLogin?: boolean;

    /**
     * 读取功能是否已经被查看。
     * @returns 是否已经查看。
     */
    readSeen(): boolean;

    /**
     * 写入查看标记。
     * @param seen 是否已经查看。
     */
    writeSeen(seen: boolean): void;
}

/**
 * registerFirstSeen 返回的控制句柄。
 */
export interface RedDotFirstSeenHandle {
    /** 将功能标记为已查看并刷新节点。 */
    markSeen(): void;

    /** 重置查看标记并刷新节点。 */
    resetSeen(): void;

    /** 移除底层首次查看规则。 */
    dispose(): void;
}

/**
 * 红点状态变更监听回调类型。
 */
export type RedDotStateListener = (state: RedDotState) => void;

/**
 * 取消红点订阅的释放函数类型。
 */
export type RedDotUnsubscribe = () => void;
