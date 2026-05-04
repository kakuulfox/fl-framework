import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import {
    GuideAction,
    GuideEvent,
    GuideFinishReason,
    GuideFlow,
    GuideFlowResult,
    GuideHostAdapter,
    GuideLockHandle,
    GuideLockRequest,
    GuideProgressAdapter,
    GuideRuntimeContext,
    GuideState,
    GuideStateListener,
    GuideStep,
    GuideUnsubscribe
} from "./guide-types";
import { GuideKey, collectGuideKeys, defineGuideKey, isGuideKey } from "./guide-key";

type GuideFlowRecord = {
    flow: GuideFlow;
};

type ActiveLockRecord = {
    id: string;
    handle: GuideLockHandle | null;
};

export class GuideModule extends FLFrameworkModule {
    private _registeredKeys = new Map<string, GuideKey>();
    private _flows = new Map<string, GuideFlowRecord>();
    private _listeners = new Set<GuideStateListener>();
    private _hostAdapter: GuideHostAdapter | null = null;
    private _progressAdapter: GuideProgressAdapter | null = null;
    private _currentFlow: GuideFlow | null = null;
    private _currentStep: GuideStep | null = null;
    private _currentStepIndex = -1;
    private _activeLocks: ActiveLockRecord[] = [];
    private _running = false;
    private _finishResolver: ((result: GuideFlowResult) => void) | null = null;
    private _version = 0;
    private _nowProvider: () => number = () => Date.now();
    private _state: GuideState = this.createState("idle", null, null, -1, [], null);

    override update(_elapseSeconds: number, _realElapseSec: number): void {
        // GuideModule is event driven; update is reserved for future time-based guide triggers.
    }

    override destroy(): void {
        this.releaseAllLocks();
        this._registeredKeys.clear();
        this._flows.clear();
        this._listeners.clear();
        this._hostAdapter = null;
        this._progressAdapter = null;
        this._currentFlow = null;
        this._currentStep = null;
        this._currentStepIndex = -1;
        this._running = false;
        if (this._finishResolver && this._state.flowKey) {
            this._finishResolver({ reason: "cancelled", flowKey: this._state.flowKey });
        }
        this._finishResolver = null;
        this._state = this.createState("idle", null, null, -1, [], null);
    }

    setNowProvider(provider: () => number): void {
        if (!provider) {
            throw new FlFrameworkException("Guide now provider is invalid.");
        }
        this._nowProvider = provider;
        this.emitState(this._state.status, this._currentFlow?.key ?? null, this._currentStep?.key ?? null, this._currentStepIndex, this._state.waitingFor, this._state.error);
    }

    setHostAdapter(adapter: GuideHostAdapter | null): void {
        this._hostAdapter = adapter;
    }

    setProgressAdapter(adapter: GuideProgressAdapter | null): void {
        this._progressAdapter = adapter;
    }

    registerTree(root: GuideKey): void {
        this.assertGuideKey(root);
        for (const key of collectGuideKeys(root)) {
            this.registerKey(key);
        }
    }

    registerKey(key: GuideKey): void {
        this.assertGuideKey(key);
        const existing = this._registeredKeys.get(key.id);
        if (existing && existing !== key) {
            throw new FlFrameworkException(`Guide key ${key.id} is already registered by another key object.`);
        }
        this._registeredKeys.set(key.id, key);
    }

    registerFlow(flow: GuideFlow): void {
        this.validateFlow(flow);
        if (this._flows.has(flow.key.id)) {
            throw new FlFrameworkException(`Guide flow ${flow.key.id} is already registered.`);
        }
        this._flows.set(flow.key.id, { flow });
    }

    unregisterFlow(key: GuideKey): void {
        this.assertGuideKey(key);
        if (this._currentFlow?.key.id === key.id) {
            throw new FlFrameworkException("Cannot unregister running guide flow.");
        }
        this._flows.delete(key.id);
    }

    resolveKey(id: string): GuideKey | null {
        return this._registeredKeys.get(this.normalizeId(id, "Guide id is invalid.")) ?? null;
    }

    getState(): GuideState {
        return this._state;
    }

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

    async tryStart(key?: GuideKey, event?: GuideEvent): Promise<GuideFlowResult | null> {
        const flow = key ? this.getFlow(key) : this.findEligibleFlow(event);
        if (!flow) {
            return null;
        }
        return this.start(flow.key, false, event);
    }

    async start(key: GuideKey, force = false, event?: GuideEvent): Promise<GuideFlowResult> {
        const flow = this.getFlowOrThrow(key);
        if (this._running) {
            throw new FlFrameworkException("Guide flow is already running.");
        }
        if (!force && !flow.repeatable && this._progressAdapter?.isFlowCompleted(flow.key)) {
            return { reason: "skipped", flowKey: flow.key };
        }

        const initialState = this.createRuntimeContext(flow, null, event);
        if (!force && flow.when && !flow.when(initialState)) {
            return { reason: "skipped", flowKey: flow.key };
        }

        this._running = true;
        this._currentFlow = flow;
        this._currentStep = null;
        this._currentStepIndex = -1;
        this.emitState("preparing", flow.key, null, -1, [], null);

        const resultPromise = new Promise<GuideFlowResult>((resolve) => {
            this._finishResolver = resolve;
        });

        try {
            await this.safeCallHost((adapter, context) => adapter.onFlowStart?.(context), this.createRuntimeContext(flow, null, event));
            await this.advanceToNextStep(event);
        } catch (error) {
            await this.failCurrentFlow(error as Error);
        }

        return resultPromise;
    }

    async notifyEvent(type: string, payload?: unknown): Promise<GuideFlowResult | null> {
        const event = { type: this.normalizeId(type, "Guide event type is invalid."), payload };
        if (!this._running || !this._currentFlow || !this._currentStep) {
            return this.tryStart(undefined, event);
        }

        if (!this.isStepWaitingForEvent(this._currentStep, event.type)) {
            return null;
        }
        if (this._currentStep.completeWhen && !this._currentStep.completeWhen(this.createRuntimeContext(this._currentFlow, this._currentStep, event))) {
            return null;
        }
        return this.completeCurrentStep(event);
    }

    async completeCurrentStep(event?: GuideEvent): Promise<GuideFlowResult | null> {
        if (!this._running || !this._currentFlow || !this._currentStep) {
            return null;
        }

        try {
            await this.safeCallHost((adapter, context) => adapter.onStepFinish?.(context), this.createRuntimeContext(this._currentFlow, this._currentStep, event));
            this.releaseAllLocks();
            return this.advanceToNextStep(event);
        } catch (error) {
            return this.failCurrentFlow(error as Error);
        }
    }

    async skip(markCompleted = false): Promise<GuideFlowResult | null> {
        if (!this._running || !this._currentFlow) {
            return null;
        }
        return this.finishCurrentFlow("skipped", markCompleted);
    }

    async cancel(): Promise<GuideFlowResult | null> {
        if (!this._running || !this._currentFlow) {
            return null;
        }
        return this.finishCurrentFlow("cancelled", false);
    }

    resetProgress(key: GuideKey): void {
        this.assertGuideKey(key);
        this._progressAdapter?.setFlowCompleted(key, false);
    }

    private async advanceToNextStep(event?: GuideEvent): Promise<GuideFlowResult | null> {
        const flow = this._currentFlow;
        if (!flow) {
            return null;
        }

        let nextIndex = this._currentStepIndex + 1;
        while (nextIndex < flow.steps.length) {
            const step = flow.steps[nextIndex];
            if (!step.when || step.when(this.createRuntimeContext(flow, step, event))) {
                this._currentStep = step;
                this._currentStepIndex = nextIndex;
                await this.enterStep(flow, step, nextIndex, event);
                return null;
            }
            nextIndex++;
        }

        return this.finishCurrentFlow("completed", true);
    }

    private async enterStep(flow: GuideFlow, step: GuideStep, stepIndex: number, event?: GuideEvent): Promise<void> {
        this.releaseAllLocks();
        this.emitState("running", flow.key, step.key, stepIndex, [], null);

        try {
            this.acquireStepLocks(flow, step, event);
            await this.safeCallHost((adapter, context) => adapter.onStepStart?.(context), this.createRuntimeContext(flow, step, event));
            for (const action of step.actions ?? []) {
                try {
                    await this.executeAction(action, flow, step, event);
                } catch (error) {
                    if (!action.continueOnError) {
                        throw error;
                    }
                }
            }

            if (this.shouldWait(step, event)) {
                this.emitState("waiting", flow.key, step.key, stepIndex, this.getWaitingEvents(step), null);
                return;
            }

            if (step.completeWhen && !step.completeWhen(this.createRuntimeContext(flow, step, event))) {
                this.emitState("waiting", flow.key, step.key, stepIndex, this.getWaitingEvents(step), null);
                return;
            }

            const autoComplete = step.autoComplete ?? true;
            if (autoComplete) {
                await this.completeCurrentStep(event);
            }
        } catch (error) {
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
        const flow = this._currentFlow;
        if (!flow) {
            throw new FlFrameworkException("Guide flow is not running.");
        }

        this.releaseAllLocks();
        if (markCompleted) {
            this._progressAdapter?.setFlowCompleted(flow.key, true);
        }

        const result: GuideFlowResult = error ? { reason, flowKey: flow.key, error } : { reason, flowKey: flow.key };
        const context = this.createRuntimeContext(flow, this._currentStep, undefined);
        try {
            await this.safeCallHost((adapter, runtimeContext) => adapter.onFlowFinish?.(result, runtimeContext), context);
        } catch {
            // Finish callbacks belong to the host presentation layer; cleanup and result delivery must continue.
        } finally {
            this._running = false;
            this._currentFlow = null;
            this._currentStep = null;
            this._currentStepIndex = -1;
            this.emitState(reason === "completed" ? "completed" : reason === "skipped" ? "skipped" : reason === "failed" ? "failed" : "idle", flow.key, null, -1, [], error ?? null);
            const resolver = this._finishResolver;
            this._finishResolver = null;
            resolver?.(result);
            if (reason !== "failed" && reason !== "skipped") {
                this.emitState("idle", null, null, -1, [], null);
            }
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
        const flows = Array.from(this._flows.values())
            .map((record) => record.flow)
            .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
        for (const flow of flows) {
            if (!flow.repeatable && this._progressAdapter?.isFlowCompleted(flow.key)) {
                continue;
            }
            if (!flow.when || flow.when(this.createRuntimeContext(flow, null, event))) {
                return flow;
            }
        }
        return null;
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
        return waitingEvents.length <= 0 || waitingEvents.includes(type);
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
