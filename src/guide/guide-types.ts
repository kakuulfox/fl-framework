import { GuideKey } from "./guide-key";

/**
 * 引导运行状态。
 */
export type GuideStatus = "idle" | "preparing" | "running" | "waiting" | "paused" | "completed" | "skipped" | "failed";

/**
 * 引导锁类型。
 */
export type GuideLockType = "input" | "ui" | "battle" | "camera" | "timeline" | "custom";

/**
 * 引导执行原因。
 */
export type GuideFinishReason = "completed" | "skipped" | "failed" | "cancelled";

/**
 * 引导配置校验问题级别。
 */
export type GuideValidationSeverity = "error" | "warning";

/**
 * 引导事件。
 */
export interface GuideEvent {
    /** 事件类型。 */
    readonly type: string;

    /** 事件负载。 */
    readonly payload?: unknown;
}

/**
 * 引导运行上下文。
 */
export interface GuideRuntimeContext {
    /** 引导模块实例。 */
    readonly module: unknown;

    /** 当前引导流程。 */
    readonly flow: GuideFlow;

    /** 当前引导步骤。 */
    readonly step: GuideStep | null;

    /** 当前引导状态。 */
    readonly state: GuideState;

    /** 触发当前判断的事件。 */
    readonly event?: GuideEvent;
}

/**
 * 引导条件。
 *
 * @param context 引导运行上下文。
 * @returns 是否满足条件。
 */
export type GuideCondition = (context: GuideRuntimeContext) => boolean;

/**
 * 引导配表条件描述。
 * 可以直接传函数，也可以传策划配置中的条件 id 或带参数的条件对象。
 */
export type GuideConfigCondition = GuideCondition | string | {
    /** 条件 id，由项目侧条件解析器解释。 */
    readonly id: string;

    /** 条件参数，由项目侧条件解析器解释。 */
    readonly payload?: unknown;
};

/**
 * 引导配表条件解析器。
 *
 * @param condition 配表条件描述。
 * @param context 引导运行上下文。
 * @returns 是否满足条件。
 */
export type GuideConfigConditionResolver = (condition: Exclude<GuideConfigCondition, GuideCondition>, context: GuideRuntimeContext) => boolean;

/**
 * 引导动作描述。
 */
export interface GuideAction {
    /** 动作 id，用于调试和宿主侧识别。 */
    readonly id?: string;

    /** 动作类型，例如 dialog、spotlight、moveCamera、timeline、custom。 */
    readonly type: string;

    /** 动作目标，例如 UI 节点、实体 id、镜头锚点或项目自定义目标。 */
    readonly target?: unknown;

    /** 动作参数，由宿主 adapter 解释。 */
    readonly payload?: unknown;

    /** 动作失败时是否继续后续动作。 */
    readonly continueOnError?: boolean;
}

/**
 * 引导锁请求。
 */
export interface GuideLockRequest {
    /** 锁类型。 */
    readonly type: GuideLockType | string;

    /** 锁 id，缺省时使用类型作为 id。 */
    readonly id?: string;

    /** 锁参数，由宿主 adapter 解释。 */
    readonly payload?: unknown;
}

/**
 * 引导锁句柄。
 */
export interface GuideLockHandle {
    /** 释放锁。 */
    release(): void;
}

/**
 * 引导步骤。
 */
export interface GuideStep {
    /** 步骤 key。 */
    readonly key: GuideKey;

    /** 步骤进入条件。 */
    readonly when?: GuideCondition;

    /** 步骤完成条件。 */
    readonly completeWhen?: GuideCondition;

    /** 等待的事件类型。 */
    readonly waitEvent?: string | readonly string[];

    /** 步骤动作列表。 */
    readonly actions?: readonly GuideAction[];

    /** 步骤持有锁。 */
    readonly locks?: readonly GuideLockRequest[];

    /** action 执行后是否自动完成，默认为未设置 waitEvent 和 completeWhen 时自动完成。 */
    readonly autoComplete?: boolean;
}

/**
 * 引导流程。
 */
export interface GuideFlow {
    /** 流程 key。 */
    readonly key: GuideKey;

    /** 流程优先级。 */
    readonly priority?: number;

    /** 流程进入条件。 */
    readonly when?: GuideCondition;

    /** 能触发该流程自动启动的事件类型；为空时作为通用候选流程。 */
    readonly triggerEvents?: readonly string[];

    /** 流程步骤列表。 */
    readonly steps: readonly GuideStep[];

    /** 已完成后是否允许再次运行。 */
    readonly repeatable?: boolean;
}

/**
 * 引导 key 配表输入。
 * 字符串和字符串数组会按注册入口传入的 namespace 转换为 GuideKey。
 */
export type GuideKeyInput = GuideKey | string | readonly string[];

/**
 * 引导步骤配表行。
 */
export interface GuideStepConfig {
    /** 步骤 key、路径或路径分段。 */
    readonly key: GuideKeyInput;

    /** 步骤进入条件。 */
    readonly when?: GuideConfigCondition;

    /** 步骤完成条件。 */
    readonly completeWhen?: GuideConfigCondition;

    /** 等待的事件类型。 */
    readonly waitEvent?: string | readonly string[];

    /** 步骤动作列表。 */
    readonly actions?: readonly GuideAction[];

    /** 步骤持有锁。 */
    readonly locks?: readonly GuideLockRequest[];

    /** action 执行后是否自动完成。 */
    readonly autoComplete?: boolean;
}

/**
 * 引导流程配表行。
 */
export interface GuideFlowConfig {
    /** 流程 key、路径或路径分段。 */
    readonly key: GuideKeyInput;

    /** 流程优先级。 */
    readonly priority?: number;

    /** 流程进入条件。 */
    readonly when?: GuideConfigCondition;

    /** 能触发该流程自动启动的事件类型；适合策划配表按事件收窄候选流程。 */
    readonly triggerEvents?: readonly string[];

    /** 流程步骤列表。 */
    readonly steps: readonly GuideStepConfig[];

    /** 已完成后是否允许再次运行。 */
    readonly repeatable?: boolean;
}

/**
 * 引导配置校验问题。
 */
export interface GuideValidationIssue {
    /** 问题级别。 */
    readonly severity: GuideValidationSeverity;

    /** 稳定问题代码。 */
    readonly code: string;

    /** 问题说明。 */
    readonly message: string;

    /** 关联流程 id。 */
    readonly flowKey?: string;

    /** 关联步骤 id。 */
    readonly stepKey?: string;

    /** 关联 action 类型。 */
    readonly actionType?: string;

    /** 关联 condition id。 */
    readonly conditionId?: string;

    /** 关联事件类型。 */
    readonly eventType?: string;
}

/**
 * 引导配置校验结果。
 */
export interface GuideValidationResult {
    /** 是否没有 error 级问题。 */
    readonly valid: boolean;

    /** 校验问题列表。 */
    readonly issues: readonly GuideValidationIssue[];
}

/**
 * 引导配置校验选项。
 */
export interface GuideValidationOptions {
    /** 项目支持的 action type；不传时不校验 action 白名单。 */
    readonly supportedActionTypes?: readonly string[];

    /** 项目支持的 condition id；不传时不校验 condition 白名单。 */
    readonly supportedConditionIds?: readonly string[];

    /** 项目已声明的事件类型；不传时不校验事件白名单。 */
    readonly knownEventTypes?: readonly string[];

    /** 是否要求 flow 显式配置 triggerEvents。 */
    readonly requireTriggerEvents?: boolean;
}

/**
 * 引导状态。
 */
export interface GuideState {
    /** 当前状态。 */
    readonly status: GuideStatus;

    /** 当前流程 key。 */
    readonly flowKey: GuideKey | null;

    /** 当前步骤 key。 */
    readonly stepKey: GuideKey | null;

    /** 当前步骤索引。 */
    readonly stepIndex: number;

    /** 状态版本。 */
    readonly version: number;

    /** 更新时间戳。 */
    readonly updatedAt: number;

    /** 等待事件类型。 */
    readonly waitingFor: readonly string[];

    /** 失败原因。 */
    readonly error: Error | null;
}

/**
 * 引导执行结果。
 */
export interface GuideFlowResult {
    /** 完成原因。 */
    readonly reason: GuideFinishReason;

    /** 流程 key。 */
    readonly flowKey: GuideKey;

    /** 失败原因。 */
    readonly error?: Error;
}

/**
 * 引导宿主适配器。
 */
export interface GuideHostAdapter {
    /**
     * 执行动作。
     *
     * @param action 动作描述。
     * @param context 运行上下文。
     * @returns 同步或异步完成信号。
     */
    executeAction?(action: GuideAction, context: GuideRuntimeContext): void | Promise<void>;

    /**
     * 申请锁。
     *
     * @param lock 锁请求。
     * @param context 运行上下文。
     * @returns 锁句柄。
     */
    acquireLock?(lock: GuideLockRequest, context: GuideRuntimeContext): GuideLockHandle | void;

    /**
     * 流程开始回调。
     *
     * @param context 运行上下文。
     * @returns 同步或异步完成信号。
     */
    onFlowStart?(context: GuideRuntimeContext): void | Promise<void>;

    /**
     * 流程结束回调。
     *
     * @param result 执行结果。
     * @param context 运行上下文。
     * @returns 同步或异步完成信号。
     */
    onFlowFinish?(result: GuideFlowResult, context: GuideRuntimeContext): void | Promise<void>;

    /**
     * 步骤开始回调。
     *
     * @param context 运行上下文。
     * @returns 同步或异步完成信号。
     */
    onStepStart?(context: GuideRuntimeContext): void | Promise<void>;

    /**
     * 步骤结束回调。
     *
     * @param context 运行上下文。
     * @returns 同步或异步完成信号。
     */
    onStepFinish?(context: GuideRuntimeContext): void | Promise<void>;
}

/**
 * 引导进度适配器。
 */
export interface GuideProgressAdapter {
    /**
     * 读取流程是否完成。
     *
     * @param key 流程 key。
     * @returns 是否已完成。
     */
    isFlowCompleted(key: GuideKey): boolean;

    /**
     * 写入流程完成状态。
     *
     * @param key 流程 key。
     * @param completed 是否完成。
     */
    setFlowCompleted(key: GuideKey, completed: boolean): void;
}

/**
 * 引导状态监听器。
 *
 * @param state 引导状态。
 */
export type GuideStateListener = (state: GuideState) => void;

/**
 * 取消订阅函数。
 */
export type GuideUnsubscribe = () => void;
