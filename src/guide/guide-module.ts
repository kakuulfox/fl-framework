import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import {
    GuideAction,
    GuideCondition,
    GuideConfigCondition,
    GuideConfigConditionResolver,
    GuideEvent,
    GuideFinishReason,
    GuideFlow,
    GuideFlowConfig,
    GuideFlowResult,
    GuideHostAdapter,
    GuideKeyInput,
    GuideLockHandle,
    GuideLockRequest,
    GuideProgressAdapter,
    GuideRuntimeContext,
    GuideState,
    GuideStateListener,
    GuideStep,
    GuideUnsubscribe,
    GuideValidationIssue,
    GuideValidationOptions,
    GuideValidationResult
} from "./guide-types";
import { GuideKey, collectGuideKeys, defineGuideKey, isGuideKey } from "./guide-key";

type GuideFlowRecord = {
    flow: GuideFlow;
};

type ActiveLockRecord = {
    id: string;
    handle: GuideLockHandle | null;
};

/**
 * 引导运行时模块。
 */
export class GuideModule extends FLFrameworkModule {
    private _registeredKeys = new Map<string, GuideKey>();
    private _flows = new Map<string, GuideFlowRecord>();
    private _listeners = new Set<GuideStateListener>();
    private _hostAdapter: GuideHostAdapter | null = null;
    private _progressAdapter: GuideProgressAdapter | null = null;
    private _configConditionResolver: GuideConfigConditionResolver | null = null;
    private _sortedFlowCache: GuideFlow[] = [];
    private _eventFlowCache = new Map<string, GuideFlow[]>();
    private _sortedFlowCacheDirty = true;
    private _currentFlow: GuideFlow | null = null;
    private _currentStep: GuideStep | null = null;
    private _currentStepIndex = -1;
    private _activeLocks: ActiveLockRecord[] = [];
    private _running = false;
    private _activeFlowToken: object | null = null;
    private _activeStepCompletionToken: object | null = null;
    private _isFinishing = false;
    private _finishResolver: ((result: GuideFlowResult) => void) | null = null;
    private _finishPromise: Promise<GuideFlowResult> | null = null;
    private _pendingEvents: GuideEvent[] = [];
    private _pendingEventLimit = 32;
    private _drainingPendingEvents = false;
    private _version = 0;
    private _nowProvider: () => number = () => Date.now();
    private _state: GuideState = this.createState("idle", null, null, -1, [], null);

    /**
     * 引导模块为事件驱动，不参与每帧轮询。
     * @returns 固定返回 `false`。
     */
    override get needsUpdate(): boolean {
        return false;
    }

    /**
     * 更新引导模块。
     *
     * @param _elapseSeconds 逻辑帧间隔。
     * @param _realElapseSec 真实帧间隔。
     */
    override update(_elapseSeconds: number, _realElapseSec: number): void {
        // GuideModule is event driven; update is reserved for future time-based guide triggers.
    }

    /**
     * 销毁模块并释放所有引导锁。
     */
    override destroy(): void {
        const finishInProgress = this._isFinishing;
        this.releaseAllLocks();
        this._registeredKeys.clear();
        this._flows.clear();
        this._listeners.clear();
        this._hostAdapter = null;
        this._progressAdapter = null;
        this._configConditionResolver = null;
        this._sortedFlowCache.length = 0;
        this._eventFlowCache.clear();
        this._sortedFlowCacheDirty = true;
        this._currentFlow = null;
        this._currentStep = null;
        this._currentStepIndex = -1;
        this._running = false;
        this._activeFlowToken = null;
        this._activeStepCompletionToken = null;
        this._pendingEvents.length = 0;
        this._drainingPendingEvents = false;
        if (!finishInProgress) {
            this._isFinishing = false;
            this._finishPromise = null;
        }
        if (!finishInProgress && this._finishResolver && this._state.flowKey) {
            this._finishResolver({ reason: "cancelled", flowKey: this._state.flowKey });
        }
        if (!finishInProgress) {
            this._finishResolver = null;
        }
        this._state = this.createState("idle", null, null, -1, [], null);
    }

    /**
     * 设置当前时间提供器。
     *
     * @param provider 时间戳提供函数。
     */
    setNowProvider(provider: () => number): void {
        if (!provider) {
            throw new FlFrameworkException("Guide now provider is invalid.");
        }
        this._nowProvider = provider;
        this.emitState(this._state.status, this._currentFlow?.key ?? null, this._currentStep?.key ?? null, this._currentStepIndex, this._state.waitingFor, this._state.error);
    }

    /**
     * 设置宿主表现适配器。
     *
     * @param adapter 宿主适配器；传 null 可清除适配器。
     */
    setHostAdapter(adapter: GuideHostAdapter | null): void {
        this._hostAdapter = adapter;
    }

    /**
     * 设置引导进度适配器。
     *
     * @param adapter 进度适配器；传 null 可清除适配器。
     */
    setProgressAdapter(adapter: GuideProgressAdapter | null): void {
        this._progressAdapter = adapter;
    }

    /**
     * 设置引导配表条件解析器。
     *
     * @param resolver 条件解析器；传 null 可清除解析器。
     */
    setConfigConditionResolver(resolver: GuideConfigConditionResolver | null): void {
        this._configConditionResolver = resolver;
    }

    /**
     * 设置运行中事件队列上限。
     *
     * @param limit 队列容量；0 表示禁用运行中事件缓存。
     */
    setPendingEventLimit(limit: number): void {
        if (!Number.isInteger(limit) || limit < 0) {
            throw new FlFrameworkException("Guide pending event limit is invalid.");
        }
        this._pendingEventLimit = limit;
        while (this._pendingEvents.length > this._pendingEventLimit) {
            this._pendingEvents.shift();
        }
    }

    /**
     * 获取当前等待重放的事件数量。
     *
     * @returns pending event 数量。
     */
    getPendingEventCount(): number {
        return this._pendingEvents.length;
    }

    /**
     * 清空运行中缓存的待重放事件。
     */
    clearPendingEvents(): void {
        this._pendingEvents.length = 0;
    }

    /**
     * 注册一棵引导 key 树。
     *
     * @param root 引导树根 key。
     */
    registerTree(root: GuideKey): void {
        this.assertGuideKey(root);
        for (const key of collectGuideKeys(root)) {
            this.registerKey(key);
        }
    }

    /**
     * 注册单个引导 key。
     *
     * @param key 引导 key。
     */
    registerKey(key: GuideKey): void {
        this.assertGuideKey(key);
        const existing = this._registeredKeys.get(key.id);
        if (existing && existing !== key) {
            throw new FlFrameworkException(`Guide key ${key.id} is already registered by another key object.`);
        }
        this._registeredKeys.set(key.id, key);
    }

    /**
     * 注册引导流程。
     *
     * @param flow 引导流程配置。
     */
    registerFlow(flow: GuideFlow): void {
        this.validateFlow(flow);
        if (this._flows.has(flow.key.id)) {
            throw new FlFrameworkException(`Guide flow ${flow.key.id} is already registered.`);
        }
        this._flows.set(flow.key.id, { flow });
        this.invalidateFlowCache();
    }

    /**
     * 从策划配表注册引导流程。
     *
     * @param namespace 引导命名空间。
     * @param config 引导流程配表。
     * @returns 注册后的流程 key。
     */
    registerFlowConfig(namespace: string, config: GuideFlowConfig): GuideKey {
        const flow = this.createFlowFromConfig(namespace, config);
        this.registerFlow(flow);
        return flow.key;
    }

    /**
     * 校验一条策划配表 flow，不注册、不启动、不执行 condition。
     *
     * @param namespace 引导命名空间。
     * @param config 引导流程配表。
     * @param options 校验选项。
     * @returns 校验结果。
     */
    validateFlowConfig(namespace: string, config: GuideFlowConfig, options: GuideValidationOptions = {}): GuideValidationResult {
        const issues: GuideValidationIssue[] = [];
        let normalizedNamespace = "";
        try {
            normalizedNamespace = this.normalizeId(namespace, "Guide config namespace is invalid.");
        } catch {
            issues.push({
                code: "guide-config-namespace-invalid",
                message: "Guide config namespace is invalid.",
                severity: "error"
            });
        }

        if (!config || !config.steps || config.steps.length <= 0) {
            issues.push({
                code: "guide-flow-steps-invalid",
                message: "Guide flow config must contain at least one step.",
                severity: "error"
            });
            return this.createValidationResult(issues);
        }

        const flowKey = normalizedNamespace ? this.tryResolveConfigKeyId(normalizedNamespace, config.key, issues, "flow") : undefined;
        this.validateTriggerEvents(config.triggerEvents, flowKey, issues, options);
        this.validateConfigConditionDescriptor(config.when, flowKey, undefined, "guide-flow-condition-unsupported", issues, options);

        const seenSteps = new Set<string>();
        for (const stepConfig of config.steps) {
            const stepKey = normalizedNamespace ? this.tryResolveConfigKeyId(normalizedNamespace, stepConfig?.key, issues, "step") : undefined;
            if (stepKey) {
                if (seenSteps.has(stepKey)) {
                    issues.push({
                        code: "guide-step-duplicated",
                        flowKey,
                        message: `Guide step ${stepKey} is duplicated.`,
                        severity: "error",
                        stepKey
                    });
                }
                seenSteps.add(stepKey);
            }
            this.validateConfigConditionDescriptor(stepConfig?.when, flowKey, stepKey, "guide-step-condition-unsupported", issues, options);
            this.validateConfigConditionDescriptor(stepConfig?.completeWhen, flowKey, stepKey, "guide-step-condition-unsupported", issues, options);
            this.validateWaitEvents(stepConfig?.waitEvent, flowKey, stepKey, issues, options);
            this.validateActions(stepConfig?.actions, flowKey, stepKey, issues, options);
        }

        return this.createValidationResult(issues);
    }

    /**
     * 校验当前已注册 flow。
     *
     * @param options 校验选项。
     * @returns 校验结果。
     */
    validateRegisteredFlows(options: GuideValidationOptions = {}): GuideValidationResult {
        const issues: GuideValidationIssue[] = [];
        for (const flow of this._flows.values()) {
            const flowKey = flow.flow.key.id;
            this.validateTriggerEvents(flow.flow.triggerEvents, flowKey, issues, options);
            for (const step of flow.flow.steps) {
                this.validateWaitEvents(step.waitEvent, flowKey, step.key.id, issues, options);
                this.validateActions(step.actions, flowKey, step.key.id, issues, options);
            }
        }
        return this.createValidationResult(issues);
    }

    /**
     * 注销引导流程。
     *
     * @param key 引导流程 key。
     */
    unregisterFlow(key: GuideKey): void {
        this.assertGuideKey(key);
        if (this._currentFlow?.key.id === key.id) {
            throw new FlFrameworkException("Cannot unregister running guide flow.");
        }
        if (this._flows.delete(key.id)) {
            this.invalidateFlowCache();
        }
    }

    /**
     * 根据 id 解析已注册引导 key。
     *
     * @param id 引导 id。
     * @returns 已注册 key；不存在时返回 null。
     */
    resolveKey(id: string): GuideKey | null {
        return this._registeredKeys.get(this.normalizeId(id, "Guide id is invalid.")) ?? null;
    }

    /**
     * 获取当前引导状态。
     *
     * @returns 当前状态快照。
     */
    getState(): GuideState {
        return this._state;
    }

    /**
     * 订阅引导状态变化。
     *
     * @param listener 状态监听器。
     * @param emitImmediately 是否立即推送当前状态。
     * @returns 取消订阅函数。
     */
    bind(listener: GuideStateListener, emitImmediately = true): GuideUnsubscribe {
        if (!listener) {
            throw new FlFrameworkException("Guide listener is invalid.");
        }
        this._listeners.add(listener);
        if (emitImmediately) {
            this.safeNotify(listener, this._state);
        }
        return () => {
            this._listeners.delete(listener);
        };
    }

    /**
     * 尝试启动指定或当前可用引导流程。
     *
     * @param key 可选的引导流程 key。
     * @param event 可选的触发事件。
     * @returns 引导结果；没有可启动流程时返回 null。
     */
    async tryStart(key?: GuideKey, event?: GuideEvent): Promise<GuideFlowResult | null> {
        if (key) {
            const flow = this.getFlow(key);
            if (!flow) {
                return null;
            }
            return this.startFlowInternal(flow, false, false, event);
        }
        const flow = this.findEligibleFlow(event);
        if (!flow) {
            return null;
        }
        return this.startFlowInternal(flow, false, true, event);
    }

    /**
     * 启动指定引导流程。
     *
     * @param key 引导流程 key。
     * @param force 是否忽略进度和进入条件强制启动。
     * @param event 可选的触发事件。
     * @returns 引导执行结果。
     */
    async start(key: GuideKey, force = false, event?: GuideEvent): Promise<GuideFlowResult> {
        const flow = this.getFlowOrThrow(key);
        return this.startFlowInternal(flow, force, false, event);
    }

    private async startFlowInternal(
        flow: GuideFlow,
        force: boolean,
        alreadyVerifiedEligible: boolean,
        event?: GuideEvent
    ): Promise<GuideFlowResult> {
        if (this._running || this._isFinishing || this._finishPromise) {
            throw new FlFrameworkException("Guide flow is already running.");
        }
        if (!force && !alreadyVerifiedEligible) {
            if (!flow.repeatable && this._progressAdapter?.isFlowCompleted(flow.key)) {
                return { reason: "skipped", flowKey: flow.key };
            }

            const initialState = this.createRuntimeContext(flow, null, event);
            if (flow.when && !flow.when(initialState)) {
                return { reason: "skipped", flowKey: flow.key };
            }
        }

        this._running = true;
        this._currentFlow = flow;
        this._currentStep = null;
        this._currentStepIndex = -1;
        this._activeFlowToken = {};
        const flowToken = this._activeFlowToken;
        this.emitState("preparing", flow.key, null, -1, [], null);

        const resultPromise = new Promise<GuideFlowResult>((resolve) => {
            this._finishResolver = resolve;
        });

        void (async () => {
            try {
                await this.safeCallHost((adapter, context) => adapter.onFlowStart?.(context), this.createRuntimeContext(flow, null, event));
                if (!this.isCurrentFlowSnapshot(flow, flowToken)) {
                    return;
                }
                await this.advanceToNextStep(event);
            } catch (error) {
                if (!this.isCurrentFlowSnapshot(flow, flowToken)) {
                    return;
                }
                await this.failCurrentFlow(error as Error);
            }
        })();

        return resultPromise;
    }

    /**
     * 通知业务事件并推进等待中的引导。
     *
     * @param type 事件类型。
     * @param payload 事件负载。
     * @returns 被推进的引导结果；没有完成流程时返回 null。
     */
    async notifyEvent(type: string, payload?: unknown): Promise<GuideFlowResult | null> {
        const event = { type: this.normalizeId(type, "Guide event type is invalid."), payload };
        if (this._isFinishing) {
            return null;
        }
        if (this._running && (!this._currentFlow || !this._currentStep)) {
            this.queuePendingEvent(event);
            return null;
        }
        if (!this._running || !this._currentFlow || !this._currentStep) {
            return this.tryStart(undefined, event);
        }

        if (!this.isStepWaitingForEvent(this._currentStep, event.type)) {
            this.queuePendingEvent(event);
            return null;
        }
        if (this._currentStep.completeWhen && !this._currentStep.completeWhen(this.createRuntimeContext(this._currentFlow, this._currentStep, event))) {
            this.queuePendingEvent(event);
            return null;
        }
        return this.completeCurrentStep(event);
    }

    /**
     * 手动完成当前步骤。
     *
     * @param event 可选的完成事件。
     * @returns 引导结果；流程未结束时返回 null。
     */
    async completeCurrentStep(event?: GuideEvent): Promise<GuideFlowResult | null> {
        if (this._isFinishing) {
            return null;
        }
        if (!this._running || !this._currentFlow || !this._currentStep) {
            return null;
        }
        if (this._activeStepCompletionToken) {
            return null;
        }

        const token = {};
        const flow = this._currentFlow;
        const step = this._currentStep;
        const stepIndex = this._currentStepIndex;
        const flowToken = this._activeFlowToken;
        this._activeStepCompletionToken = token;
        try {
            await this.safeCallHost((adapter, context) => adapter.onStepFinish?.(context), this.createRuntimeContext(flow, step, event));
            if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                return null;
            }
            this._activeStepCompletionToken = null;
            this.releaseAllLocks();
            return this.advanceToNextStep();
        } catch (error) {
            if (!this.isCurrentFlowSnapshot(flow, flowToken)) {
                return null;
            }
            return this.failCurrentFlow(error as Error);
        } finally {
            if (this._activeStepCompletionToken === token) {
                this._activeStepCompletionToken = null;
            }
        }
    }

    /**
     * 跳过当前引导流程。
     *
     * @param markCompleted 是否把流程标记为已完成。
     * @returns 引导结果；没有运行中流程时返回 null。
     */
    async skip(markCompleted = false): Promise<GuideFlowResult | null> {
        if (this._isFinishing) {
            return this._finishPromise;
        }
        if (!this._running || !this._currentFlow) {
            return null;
        }
        return this.finishCurrentFlow("skipped", markCompleted);
    }

    /**
     * 取消当前引导流程。
     *
     * @returns 引导结果；没有运行中流程时返回 null。
     */
    async cancel(): Promise<GuideFlowResult | null> {
        if (this._isFinishing) {
            return this._finishPromise;
        }
        if (!this._running || !this._currentFlow) {
            return null;
        }
        return this.finishCurrentFlow("cancelled", false);
    }

    /**
     * 重置指定流程进度。
     *
     * @param key 引导流程 key。
     */
    resetProgress(key: GuideKey): void {
        this.assertGuideKey(key);
        this._progressAdapter?.setFlowCompleted(key, false);
    }

    private async advanceToNextStep(event?: GuideEvent): Promise<GuideFlowResult | null> {
        const flow = this._currentFlow;
        const flowToken = this._activeFlowToken;
        if (!flow) {
            return null;
        }

        let nextIndex = this._currentStepIndex + 1;
        while (nextIndex < flow.steps.length) {
            const step = flow.steps[nextIndex];
            if (!step.when || step.when(this.createRuntimeContext(flow, step, event))) {
                this._currentStep = step;
                this._currentStepIndex = nextIndex;
                await this.enterStep(flow, step, nextIndex, flowToken, event);
                return null;
            }
            nextIndex++;
        }

        if (!this.isCurrentFlowSnapshot(flow, flowToken)) {
            return null;
        }
        return this.finishCurrentFlow("completed", true);
    }

    private async enterStep(flow: GuideFlow, step: GuideStep, stepIndex: number, flowToken: object | null, event?: GuideEvent): Promise<void> {
        this.releaseAllLocks();
        this.emitState("running", flow.key, step.key, stepIndex, [], null);

        try {
            this.acquireStepLocks(flow, step, event);
            await this.safeCallHost((adapter, context) => adapter.onStepStart?.(context), this.createRuntimeContext(flow, step, event));
            if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                return;
            }
            for (const action of step.actions ?? []) {
                try {
                    await this.executeAction(action, flow, step, event);
                } catch (error) {
                    if (!action.continueOnError) {
                        throw error;
                    }
                }
                if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                    return;
                }
            }

            if (this.shouldWait(step, event)) {
                if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                    return;
                }
                this.emitState("waiting", flow.key, step.key, stepIndex, this.getWaitingEvents(step), null);
                return;
            }

            if (step.completeWhen && !step.completeWhen(this.createRuntimeContext(flow, step, event))) {
                if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                    return;
                }
                this.emitState("waiting", flow.key, step.key, stepIndex, this.getWaitingEvents(step), null);
                return;
            }

            const autoComplete = step.autoComplete ?? true;
            if (autoComplete) {
                if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                    return;
                }
                await this.completeCurrentStep(event);
            }
        } catch (error) {
            if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                return;
            }
            await this.failCurrentFlow(error as Error);
        }
    }

    private acquireStepLocks(flow: GuideFlow, step: GuideStep, event?: GuideEvent): void {
        for (const lock of step.locks ?? []) {
            const id = lock.id ? this.normalizeId(lock.id, "Guide lock id is invalid.") : this.normalizeId(lock.type, "Guide lock type is invalid.");
            let handle: GuideLockHandle | null = null;
            if (this._hostAdapter?.acquireLock) {
                const acquired = this._hostAdapter.acquireLock(lock, this.createRuntimeContext(flow, step, event));
                if (acquired) {
                    handle = acquired;
                }
            }
            this._activeLocks.push({ id, handle });
        }
    }

    private async executeAction(action: GuideAction, flow: GuideFlow, step: GuideStep, event?: GuideEvent): Promise<void> {
        if (!action || !action.type) {
            throw new FlFrameworkException("Guide action is invalid.");
        }
        if (!this._hostAdapter?.executeAction) {
            return;
        }
        await this._hostAdapter.executeAction(action, this.createRuntimeContext(flow, step, event));
    }

    private async failCurrentFlow(error: Error): Promise<GuideFlowResult | null> {
        if (!this._currentFlow) {
            return null;
        }
        this.emitState("failed", this._currentFlow.key, this._currentStep?.key ?? null, this._currentStepIndex, [], error);
        return this.finishCurrentFlow("failed", false, error);
    }

    private async finishCurrentFlow(reason: GuideFinishReason, markCompleted: boolean, error?: Error): Promise<GuideFlowResult> {
        if (this._finishPromise) {
            return this._finishPromise;
        }

        this._isFinishing = true;
        let resolveFinish: (result: GuideFlowResult) => void = () => undefined;
        let rejectFinish: (error: unknown) => void = () => undefined;
        const finishPromise = new Promise<GuideFlowResult>((resolve, reject) => {
            resolveFinish = resolve;
            rejectFinish = reject;
        });
        this._finishPromise = finishPromise;
        this.finishCurrentFlowOnce(reason, markCompleted, error, finishPromise)
            .then(resolveFinish, rejectFinish);
        return finishPromise;
    }

    private async finishCurrentFlowOnce(
        reason: GuideFinishReason,
        markCompleted: boolean,
        error?: Error,
        finishPromise?: Promise<GuideFlowResult>
    ): Promise<GuideFlowResult> {
        const flow = this._currentFlow;
        if (!flow) {
            if (finishPromise && this._finishPromise === finishPromise) {
                this._finishPromise = null;
            }
            this._isFinishing = false;
            throw new FlFrameworkException("Guide flow is not running.");
        }

        const step = this._currentStep;
        this.releaseAllLocks();
        this._activeFlowToken = null;
        this._activeStepCompletionToken = null;
        if (markCompleted) {
            this._progressAdapter?.setFlowCompleted(flow.key, true);
        }

        const result: GuideFlowResult = error ? { reason, flowKey: flow.key, error } : { reason, flowKey: flow.key };
        const context = this.createRuntimeContext(flow, step, undefined);
        try {
            await this.safeCallHost((adapter, runtimeContext) => adapter.onFlowFinish?.(result, runtimeContext), context);
        } catch {
            // Finish callbacks belong to the host presentation layer; cleanup and result delivery must continue.
        } finally {
            this._running = false;
            this._currentFlow = null;
            this._currentStep = null;
            this._currentStepIndex = -1;
            if (finishPromise && this._finishPromise === finishPromise) {
                this._finishPromise = null;
            }
            this._isFinishing = false;
            this.emitState(reason === "completed" ? "completed" : reason === "skipped" ? "skipped" : reason === "failed" ? "failed" : "idle", flow.key, null, -1, [], error ?? null);
            const resolver = this._finishResolver;
            this._finishResolver = null;
            resolver?.(result);
            if (reason !== "failed" && reason !== "skipped") {
                this.emitState("idle", null, null, -1, [], null);
            }
            this.schedulePendingEventDrain();
        }
        return result;
    }

    private getFlow(key: GuideKey): GuideFlow | null {
        this.assertGuideKey(key);
        return this._flows.get(key.id)?.flow ?? null;
    }

    private getFlowOrThrow(key: GuideKey): GuideFlow {
        const flow = this.getFlow(key);
        if (!flow) {
            throw new FlFrameworkException(`Guide flow ${key.id} is not registered.`);
        }
        return flow;
    }

    private findEligibleFlow(event?: GuideEvent): GuideFlow | null {
        for (const flow of this.getSortedFlows(event)) {
            if (!flow.repeatable && this._progressAdapter?.isFlowCompleted(flow.key)) {
                continue;
            }
            if (!flow.when || flow.when(this.createRuntimeContext(flow, null, event))) {
                return flow;
            }
        }
        return null;
    }

    private queuePendingEvent(event: GuideEvent): void {
        if (this._pendingEventLimit <= 0) {
            return;
        }
        this._pendingEvents.push(event);
        while (this._pendingEvents.length > this._pendingEventLimit) {
            this._pendingEvents.shift();
        }
    }

    private schedulePendingEventDrain(): void {
        if (this._drainingPendingEvents || this._pendingEvents.length <= 0) {
            return;
        }
        this._drainingPendingEvents = true;
        Promise.resolve()
            .then(() => this.drainPendingEvents())
            .catch((): void => undefined);
    }

    private drainPendingEvents(): void {
        try {
            while (!this._running && !this._isFinishing && this._pendingEvents.length > 0) {
                const event = this._pendingEvents.shift();
                if (!event) {
                    continue;
                }
                const flow = this.findEligibleFlow(event);
                if (!flow) {
                    continue;
                }
                const resultPromise = this.startFlowInternal(flow, false, true, event);
                resultPromise
                    .catch((): void => undefined)
                    .finally(() => this.schedulePendingEventDrain());
                return;
            }
        } finally {
            this._drainingPendingEvents = false;
        }
    }

    private getSortedFlows(event?: GuideEvent): GuideFlow[] {
        if (this._sortedFlowCacheDirty) {
            this._sortedFlowCache = Array.from(this._flows.values())
                .map((record) => record.flow)
                .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
            this._sortedFlowCacheDirty = false;
        }
        if (event) {
            let eventFlows = this._eventFlowCache.get(event.type);
            if (!eventFlows) {
                eventFlows = this._sortedFlowCache.filter((flow) => this.canFlowStartFromEvent(flow, event.type));
                this._eventFlowCache.set(event.type, eventFlows);
            }
            return eventFlows;
        }
        return this._sortedFlowCache;
    }

    private invalidateFlowCache(): void {
        this._sortedFlowCacheDirty = true;
        this._eventFlowCache.clear();
    }

    private validateFlow(flow: GuideFlow): void {
        if (!flow || !isGuideKey(flow.key)) {
            throw new FlFrameworkException("Guide flow key is invalid.");
        }
        this.registerKey(flow.key);
        if (!flow.steps || flow.steps.length <= 0) {
            throw new FlFrameworkException("Guide flow steps are invalid.");
        }
        const seenSteps = new Set<string>();
        for (const step of flow.steps) {
            if (!step || !isGuideKey(step.key)) {
                throw new FlFrameworkException("Guide step key is invalid.");
            }
            this.registerKey(step.key);
            if (seenSteps.has(step.key.id)) {
                throw new FlFrameworkException(`Guide step ${step.key.id} is duplicated.`);
            }
            seenSteps.add(step.key.id);
        }
        this.normalizeTriggerEvents(flow.triggerEvents);
    }

    private createFlowFromConfig(namespace: string, config: GuideFlowConfig): GuideFlow {
        const normalizedNamespace = this.normalizeId(namespace, "Guide config namespace is invalid.");
        if (!config || !config.steps || config.steps.length <= 0) {
            throw new FlFrameworkException("Guide flow config is invalid.");
        }

        return {
            key: this.resolveConfigKey(normalizedNamespace, config.key),
            priority: config.priority,
            repeatable: config.repeatable,
            triggerEvents: this.normalizeTriggerEvents(config.triggerEvents),
            steps: config.steps.map((step) => this.createStepFromConfig(normalizedNamespace, step)),
            when: this.resolveConfigCondition(config.when)
        };
    }

    private createStepFromConfig(namespace: string, config: GuideFlowConfig["steps"][number]): GuideStep {
        if (!config) {
            throw new FlFrameworkException("Guide step config is invalid.");
        }

        return {
            key: this.resolveConfigKey(namespace, config.key),
            actions: config.actions?.slice(),
            autoComplete: config.autoComplete,
            completeWhen: this.resolveConfigCondition(config.completeWhen),
            locks: config.locks?.slice(),
            waitEvent: Array.isArray(config.waitEvent) ? config.waitEvent.slice() : config.waitEvent,
            when: this.resolveConfigCondition(config.when)
        };
    }

    private resolveConfigKey(namespace: string, key: GuideKeyInput): GuideKey {
        if (isGuideKey(key)) {
            this.registerKey(key);
            return key;
        }
        if (typeof key === "string" || Array.isArray(key)) {
            const guideKey = defineGuideKey(namespace, key);
            this.registerKey(guideKey);
            return guideKey;
        }
        throw new FlFrameworkException("Guide config key is invalid.");
    }

    private resolveConfigCondition(condition: GuideConfigCondition | undefined): GuideCondition | undefined {
        if (condition == null) {
            return undefined;
        }
        if (typeof condition === "function") {
            return condition;
        }
        return (context) => {
            if (!this._configConditionResolver) {
                throw new FlFrameworkException("Guide config condition resolver is invalid.");
            }
            return this._configConditionResolver(condition as Exclude<GuideConfigCondition, GuideCondition>, context);
        };
    }

    private canFlowStartFromEvent(flow: GuideFlow, eventType: string): boolean {
        if (flow.triggerEvents !== undefined) {
            const triggerEvents = this.normalizeTriggerEvents(flow.triggerEvents);
            return triggerEvents.includes(eventType);
        }
        return Boolean(flow.when);
    }

    private normalizeTriggerEvents(triggerEvents: readonly string[] | undefined): string[] {
        if (!triggerEvents) {
            return [];
        }
        return triggerEvents.map((eventType) => this.normalizeId(eventType, "Guide trigger event type is invalid."));
    }

    private validateTriggerEvents(
        triggerEvents: readonly string[] | undefined,
        flowKey: string | undefined,
        issues: GuideValidationIssue[],
        options: GuideValidationOptions
    ): void {
        const events = triggerEvents ?? [];
        if (options.requireTriggerEvents && events.length <= 0) {
            issues.push({
                code: "guide-flow-missing-trigger",
                flowKey,
                message: "Guide flow should declare triggerEvents in large projects.",
                severity: "warning"
            });
        }
        for (const eventType of events) {
            this.validateKnownEvent(eventType, flowKey, undefined, issues, options);
        }
    }

    private validateWaitEvents(
        waitEvent: string | readonly string[] | undefined,
        flowKey: string | undefined,
        stepKey: string | undefined,
        issues: GuideValidationIssue[],
        options: GuideValidationOptions
    ): void {
        const events = !waitEvent ? [] : typeof waitEvent === "string" ? [waitEvent] : waitEvent;
        for (const eventType of events) {
            this.validateKnownEvent(eventType, flowKey, stepKey, issues, options);
        }
    }

    private validateKnownEvent(
        eventType: string,
        flowKey: string | undefined,
        stepKey: string | undefined,
        issues: GuideValidationIssue[],
        options: GuideValidationOptions
    ): void {
        const normalizedEvent = this.tryNormalizeText(eventType);
        if (!normalizedEvent) {
            issues.push({
                code: "guide-event-invalid",
                flowKey,
                message: "Guide event type is invalid.",
                severity: "error",
                stepKey
            });
            return;
        }
        if (options.knownEventTypes && !options.knownEventTypes.includes(normalizedEvent)) {
            issues.push({
                code: "guide-event-unknown",
                eventType: normalizedEvent,
                flowKey,
                message: `Guide event ${normalizedEvent} is not declared in knownEventTypes.`,
                severity: "error",
                stepKey
            });
        }
    }

    private validateActions(
        actions: readonly GuideAction[] | undefined,
        flowKey: string | undefined,
        stepKey: string | undefined,
        issues: GuideValidationIssue[],
        options: GuideValidationOptions
    ): void {
        for (const action of actions ?? []) {
            const actionType = this.tryNormalizeText(action?.type);
            if (!actionType) {
                issues.push({
                    code: "guide-action-invalid",
                    flowKey,
                    message: "Guide action type is invalid.",
                    severity: "error",
                    stepKey
                });
                continue;
            }
            if (options.supportedActionTypes && !options.supportedActionTypes.includes(actionType)) {
                issues.push({
                    actionType,
                    code: "guide-action-unsupported",
                    flowKey,
                    message: `Guide action ${actionType} is not supported by host adapter.`,
                    severity: "error",
                    stepKey
                });
            }
        }
    }

    private validateConfigConditionDescriptor(
        condition: GuideConfigCondition | undefined,
        flowKey: string | undefined,
        stepKey: string | undefined,
        code: string,
        issues: GuideValidationIssue[],
        options: GuideValidationOptions
    ): void {
        if (condition == null || typeof condition === "function") {
            return;
        }
        const conditionId = typeof condition === "string" ? this.tryNormalizeText(condition) : this.tryNormalizeText(condition.id);
        if (!conditionId) {
            issues.push({
                code: "guide-condition-invalid",
                flowKey,
                message: "Guide condition id is invalid.",
                severity: "error",
                stepKey
            });
            return;
        }
        if (options.supportedConditionIds && !options.supportedConditionIds.includes(conditionId)) {
            issues.push({
                code,
                conditionId,
                flowKey,
                message: `Guide condition ${conditionId} is not supported by condition resolver.`,
                severity: "error",
                stepKey
            });
        }
    }

    private tryResolveConfigKeyId(
        namespace: string,
        key: GuideKeyInput | undefined,
        issues: GuideValidationIssue[],
        kind: "flow" | "step"
    ): string | undefined {
        try {
            if (isGuideKey(key)) {
                return key.id;
            }
            if (typeof key === "string" || Array.isArray(key)) {
                return defineGuideKey(namespace, key).id;
            }
        } catch {
            // Fall through to issue below.
        }
        issues.push({
            code: kind === "flow" ? "guide-flow-key-invalid" : "guide-step-key-invalid",
            message: kind === "flow" ? "Guide flow key is invalid." : "Guide step key is invalid.",
            severity: "error"
        });
        return undefined;
    }

    private createValidationResult(issues: GuideValidationIssue[]): GuideValidationResult {
        return Object.freeze({
            valid: !issues.some((issue) => issue.severity === "error"),
            issues: Object.freeze(issues.slice())
        });
    }

    private tryNormalizeText(value: unknown): string | null {
        if (typeof value !== "string") {
            return null;
        }
        const text = value.trim();
        return text.length > 0 ? text : null;
    }

    private createRuntimeContext(flow: GuideFlow, step: GuideStep | null, event?: GuideEvent): GuideRuntimeContext {
        return {
            module: this,
            flow,
            step,
            state: this._state,
            event
        };
    }

    private shouldWait(step: GuideStep, event?: GuideEvent): boolean {
        if (step.waitEvent && (!event || !this.isStepWaitingForEvent(step, event.type))) {
            return true;
        }
        return step.autoComplete === false;
    }

    private getWaitingEvents(step: GuideStep): string[] {
        if (!step.waitEvent) {
            return [];
        }
        return typeof step.waitEvent === "string" ? [step.waitEvent] : step.waitEvent.slice();
    }

    private isStepWaitingForEvent(step: GuideStep, type: string): boolean {
        const waitingEvents = this.getWaitingEvents(step);
        return waitingEvents.length > 0 && waitingEvents.includes(type);
    }

    private async safeCallHost(callback: (adapter: GuideHostAdapter, context: GuideRuntimeContext) => void | Promise<void>, context: GuideRuntimeContext): Promise<void> {
        if (!this._hostAdapter) {
            return;
        }
        await callback(this._hostAdapter, context);
    }

    private releaseAllLocks(): void {
        const locks = this._activeLocks.splice(0).reverse();
        for (const lock of locks) {
            try {
                lock.handle?.release();
            } catch {
                // Lock release belongs to host runtime; keep cleanup progressing.
            }
        }
    }

    private emitState(status: GuideState["status"], flowKey: GuideKey | null, stepKey: GuideKey | null, stepIndex: number, waitingFor: readonly string[], error: Error | null): void {
        this._state = this.createState(status, flowKey, stepKey, stepIndex, waitingFor, error);
        for (const listener of Array.from(this._listeners)) {
            this.safeNotify(listener, this._state);
        }
    }

    private createState(status: GuideState["status"], flowKey: GuideKey | null, stepKey: GuideKey | null, stepIndex: number, waitingFor: readonly string[], error: Error | null): GuideState {
        return Object.freeze({
            status,
            flowKey,
            stepKey,
            stepIndex,
            version: ++this._version,
            updatedAt: this._nowProvider(),
            waitingFor: Object.freeze(waitingFor.slice()),
            error
        });
    }

    private safeNotify(listener: GuideStateListener, state: GuideState): void {
        try {
            listener(state);
        } catch {
            // Listener errors belong to the presentation layer; keep guide state propagation alive.
        }
    }

    private isCurrentFlowSnapshot(flow: GuideFlow, flowToken = this._activeFlowToken): boolean {
        return this._running && this._currentFlow === flow && this._activeFlowToken === flowToken;
    }

    private isCurrentStepSnapshot(flow: GuideFlow, step: GuideStep, stepIndex: number, flowToken = this._activeFlowToken): boolean {
        return this.isCurrentFlowSnapshot(flow, flowToken)
            && this._currentStep === step
            && this._currentStepIndex === stepIndex;
    }

    private assertGuideKey(key: GuideKey): void {
        if (!isGuideKey(key)) {
            throw new FlFrameworkException("Guide key is invalid.");
        }
    }

    private normalizeId(value: string, message: string): string {
        const text = String(value).trim();
        if (!text) {
            throw new FlFrameworkException(message);
        }
        return text;
    }
}
