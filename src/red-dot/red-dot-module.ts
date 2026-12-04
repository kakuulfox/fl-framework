import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import {
    RedDotFirstSeenHandle,
    RedDotFirstSeenOptions,
    RedDotNodeOptions,
    RedDotRule,
    RedDotScheduleOptions,
    RedDotState,
    RedDotStateListener,
    RedDotUnsubscribe,
    RedDotValue
} from "./red-dot-types";
import {
    RedDotKey,
    buildRedDotId,
    collectRedDotKeys,
    defineRedDotKey,
    getRedDotParentId,
    isRedDotKey
} from "./red-dot-key";

type RedDotNodeRecord = {
    key: RedDotKey;
    registered: boolean;
    aggregate: "any" | "sum" | "max" | "self";
    parentId: string | null;
    children: Set<string>;
    listeners: Set<RedDotStateListener>;
    rules: Map<string, RedDotRuleRecord>;
    ruleValues: Map<string, RedDotValue>;
    hasManualValue: boolean;
    manualValue: RedDotValue;
    ruleError: Error | null;
    state: RedDotState;
};

type RedDotRuleRecord = {
    id: string;
    keyId: string;
    rule: RedDotRule;
};

type RedDotScheduleRecord = {
    id: string;
    keys: RedDotKey[];
    intervalSeconds: number;
    elapsedSeconds: number;
    dailyAt: { hour: number; minute: number; second: number } | null;
    nextTimestamp: number;
};

type RedDotRecomputeResult = {
    stateChanged: boolean;
    semanticChanged: boolean;
};

/**
 * 红点状态运行时模块。
 */
export class RedDotModule extends FLFrameworkModule {
    private _nodes = new Map<string, RedDotNodeRecord>();
    private _dirtyNodeIds = new Set<string>();
    private _tagRuleIds = new Map<string, Set<string>>();
    private _loginRuleIds = new Set<string>();
    private _rules = new Map<string, RedDotRuleRecord>();
    private _schedules = new Map<string, RedDotScheduleRecord>();
    private _version = 0;
    private _autoRuleId = 0;
    private _nowProvider: () => number = () => Date.now();

    /**
     * 更新红点定时器并刷新脏节点。
     *
     * @param elapseSeconds 逻辑帧间隔。
     * @param realElapseSec 真实帧间隔。
     */
    override update(elapseSeconds: number, realElapseSec: number): void {
        this.updateSchedules(realElapseSec || elapseSeconds);
        this.flush();
    }

    /**
     * 销毁模块并清空所有红点状态。
     */
    override destroy(): void {
        this._nodes.clear();
        this._dirtyNodeIds.clear();
        this._tagRuleIds.clear();
        this._loginRuleIds.clear();
        this._rules.clear();
        this._schedules.clear();
        this._version = 0;
        this._autoRuleId = 0;
        this._nowProvider = () => Date.now();
    }

    /**
     * 设置当前时间提供器。
     *
     * @param provider 时间戳提供函数。
     */
    setNowProvider(provider: () => number): void {
        if (!provider) {
            throw new FlFrameworkException("RedDot now provider is invalid.");
        }
        this._nowProvider = provider;
        for (const schedule of this._schedules.values()) {
            if (schedule.dailyAt) {
                schedule.nextTimestamp = this.resolveNextDailyTimestamp(schedule.dailyAt);
            }
        }
    }

    /**
     * 注册一棵红点 key 树。
     *
     * @param root 红点树根 key。
     */
    registerTree(root: RedDotKey): void {
        this.assertRedDotKey(root);
        for (const key of collectRedDotKeys(root)) {
            this.registerNode(key);
        }
    }

    /**
     * 注册单个红点节点。
     *
     * @param key 红点 key。
     * @param options 节点配置。
     */
    registerNode(key: RedDotKey, options: RedDotNodeOptions = {}): void {
        const node = this.ensureNode(key, true);
        node.aggregate = options.aggregate ?? node.aggregate;
        if (options.initialValue != null) {
            node.hasManualValue = true;
            node.manualValue = options.initialValue;
            this.markDirty(key);
        }
    }

    /**
     * 注册红点规则。
     *
     * @param key 红点 key。
     * @param rule 红点规则。
     * @returns 取消注册函数。
     */
    registerRule(key: RedDotKey, rule: RedDotRule): RedDotUnsubscribe {
        this.assertRedDotKey(key);
        if (!rule || typeof rule.evaluate !== "function") {
            throw new FlFrameworkException("RedDot rule is invalid.");
        }

        const node = this.ensureNode(key);
        const localRuleId = rule.id ? this.normalizeId(rule.id, "RedDot rule id is invalid.") : `auto-${++this._autoRuleId}`;
        const ruleRecordId = `${node.key.id}#${localRuleId}`;
        if (node.rules.has(ruleRecordId)) {
            throw new FlFrameworkException(`RedDot rule ${ruleRecordId} is already registered.`);
        }

        const record: RedDotRuleRecord = { id: ruleRecordId, keyId: node.key.id, rule };
        node.rules.set(ruleRecordId, record);
        this._rules.set(ruleRecordId, record);

        for (const tag of rule.tags ?? []) {
            const normalizedTag = this.normalizeId(tag, "RedDot rule tag is invalid.");
            let ruleIds = this._tagRuleIds.get(normalizedTag);
            if (!ruleIds) {
                ruleIds = new Set<string>();
                this._tagRuleIds.set(normalizedTag, ruleIds);
            }
            ruleIds.add(ruleRecordId);
        }

        if (rule.refreshOnLogin) {
            this._loginRuleIds.add(ruleRecordId);
        }

        this.markDirty(key);
        return () => this.removeRule(ruleRecordId);
    }

    /**
     * 移除指定规则。
     *
     * @param ruleId 规则 id。
     */
    removeRule(ruleId: string): void {
        const record = this._rules.get(ruleId);
        if (!record) {
            return;
        }

        this._rules.delete(ruleId);
        this._loginRuleIds.delete(ruleId);
        for (const ruleIds of this._tagRuleIds.values()) {
            ruleIds.delete(ruleId);
        }

        const node = this._nodes.get(record.keyId);
        if (node) {
            node.rules.delete(ruleId);
            node.ruleValues.delete(ruleId);
            this.markDirty(node.key);
        }
    }

    /**
     * 设置红点手动值。
     *
     * @param key 红点 key。
     * @param value 红点值。
     */
    setValue(key: RedDotKey, value: RedDotValue): void {
        const node = this.ensureNode(key);
        node.hasManualValue = true;
        node.manualValue = value;
        this.markDirty(key);
    }

    /**
     * 应用服务端推送的红点状态。
     *
     * @param key 红点 key。
     * @param value 服务端红点值。
     */
    applyServerState(key: RedDotKey, value: RedDotValue): void {
        this.setValue(key, value);
    }

    /**
     * 清除红点手动值。
     *
     * @param key 红点 key。
     */
    clearValue(key: RedDotKey): void {
        const node = this.ensureNode(key);
        if (!node.hasManualValue) {
            return;
        }
        node.hasManualValue = false;
        node.manualValue = false;
        this.markDirty(key);
    }

    /**
     * 标记指定红点节点为脏。
     *
     * @param key 红点 key。
     */
    markDirty(key: RedDotKey): void {
        this._dirtyNodeIds.add(this.ensureNode(key).key.id);
    }

    /**
     * 按数据标签标记相关规则节点为脏。
     *
     * @param tag 数据标签。
     */
    markDirtyByTag(tag: string): void {
        const ruleIds = this._tagRuleIds.get(this.normalizeId(tag, "RedDot dirty tag is invalid."));
        if (!ruleIds) {
            return;
        }
        for (const ruleId of ruleIds) {
            const record = this._rules.get(ruleId);
            if (record) {
                this._dirtyNodeIds.add(record.keyId);
            }
        }
    }

    /**
     * 触发登录周期刷新。
     */
    notifyLogin(): void {
        for (const ruleId of this._loginRuleIds) {
            const record = this._rules.get(ruleId);
            if (record) {
                this._dirtyNodeIds.add(record.keyId);
            }
        }
    }

    /**
     * 注册定时刷新规则。
     *
     * @param options 定时刷新配置。
     * @returns 取消定时刷新函数。
     */
    registerSchedule(options: RedDotScheduleOptions): RedDotUnsubscribe {
        if (!options || !options.id) {
            throw new FlFrameworkException("RedDot schedule id is invalid.");
        }
        if (!options.keys || options.keys.length <= 0) {
            throw new FlFrameworkException("RedDot schedule keys are invalid.");
        }

        const id = this.normalizeId(options.id, "RedDot schedule id is invalid.");
        if (this._schedules.has(id)) {
            throw new FlFrameworkException(`RedDot schedule ${id} is already registered.`);
        }

        const keys = options.keys.map((key) => {
            this.ensureNode(key);
            return key;
        });
        const intervalSeconds = options.intervalSeconds ?? 0;
        if (intervalSeconds < 0) {
            throw new FlFrameworkException("RedDot schedule interval is invalid.");
        }

        const dailyAt = options.dailyAt
            ? {
                hour: this.validateTimePart(options.dailyAt.hour, 0, 23, "RedDot daily hour is invalid."),
                minute: this.validateTimePart(options.dailyAt.minute ?? 0, 0, 59, "RedDot daily minute is invalid."),
                second: this.validateTimePart(options.dailyAt.second ?? 0, 0, 59, "RedDot daily second is invalid.")
            }
            : null;

        const schedule: RedDotScheduleRecord = {
            id,
            keys,
            intervalSeconds,
            elapsedSeconds: 0,
            dailyAt,
            nextTimestamp: dailyAt ? this.resolveNextDailyTimestamp(dailyAt) : 0
        };
        this._schedules.set(id, schedule);
        return () => {
            this._schedules.delete(id);
        };
    }

    /**
     * 注册首次查看红点规则。
     *
     * @param key 红点 key。
     * @param options 首次查看配置。
     * @returns 首次查看控制句柄。
     */
    registerFirstSeen(key: RedDotKey, options: RedDotFirstSeenOptions): RedDotFirstSeenHandle {
        if (!options || typeof options.readSeen !== "function" || typeof options.writeSeen !== "function") {
            throw new FlFrameworkException("RedDot first seen options are invalid.");
        }

        const disposeRule = this.registerRule(key, {
            id: "first-seen",
            tags: options.tags,
            refreshOnLogin: options.refreshOnLogin,
            evaluate: () => !options.readSeen()
        });

        return {
            markSeen: () => {
                options.writeSeen(true);
                this.markDirty(key);
            },
            resetSeen: () => {
                options.writeSeen(false);
                this.markDirty(key);
            },
            dispose: disposeRule
        };
    }

    /**
     * 订阅红点状态变化。
     *
     * @param key 红点 key。
     * @param listener 状态监听器。
     * @param emitImmediately 是否立即推送当前状态。
     * @returns 取消订阅函数。
     */
    bind(key: RedDotKey, listener: RedDotStateListener, emitImmediately = true): RedDotUnsubscribe {
        if (!listener) {
            throw new FlFrameworkException("RedDot listener is invalid.");
        }

        const node = this.ensureNode(key);
        node.listeners.add(listener);
        if (emitImmediately) {
            this.safeNotify(listener, node.state);
        }
        return () => {
            node.listeners.delete(listener);
        };
    }

    /**
     * 获取红点状态。
     *
     * @param key 红点 key。
     * @returns 红点状态。
     */
    getState(key: RedDotKey): RedDotState {
        return this.ensureNode(key).state;
    }

    /**
     * 根据 id 解析已注册红点 key。
     *
     * @param id 红点 id。
     * @returns 已注册 key；不存在时返回 null。
     */
    resolveKey(id: string): RedDotKey | null {
        return this._nodes.get(this.normalizeId(id, "RedDot id is invalid."))?.key ?? null;
    }

    /**
     * 立即刷新所有脏红点节点（按树深度自底向上分层单趟归并，避免祖先节点在同一轮刷新中被重复重算与重复通知）。
     */
    flush(): void {
        if (this._dirtyNodeIds.size === 0) {
            return;
        }
        let guard = 0;
        while (this._dirtyNodeIds.size > 0) {
            if (++guard > 10000) {
                throw new FlFrameworkException("RedDot dirty flush exceeded safety limit.");
            }

            const buckets: string[][] = [];
            let maxDepth = 0;
            for (const id of this._dirtyNodeIds) {
                const node = this._nodes.get(id);
                if (!node) {
                    continue;
                }
                const depth = node.key.segments.length;
                if (depth > maxDepth) {
                    maxDepth = depth;
                }
                let bucket = buckets[depth];
                if (!bucket) {
                    bucket = [];
                    buckets[depth] = bucket;
                }
                bucket.push(id);
            }
            this._dirtyNodeIds.clear();

            const queuedInPass = new Set<string>();
            for (let depth = maxDepth; depth >= 0; depth--) {
                const bucket = buckets[depth];
                if (!bucket) {
                    continue;
                }
                for (let i = 0; i < bucket.length; i++) {
                    const id = bucket[i];
                    const node = this._nodes.get(id);
                    if (!node) {
                        continue;
                    }
                    this.evaluateNodeRules(node);
                    const result = this.recomputeNode(node);
                    if (result.stateChanged) {
                        this.notifyNode(node);
                    }
                    if (result.semanticChanged && node.parentId) {
                        const parentNode = this._nodes.get(node.parentId);
                        const parentDepth = parentNode ? parentNode.key.segments.length : -1;
                        if (parentNode && parentDepth >= 0 && parentDepth < depth) {
                            if (!queuedInPass.has(node.parentId)) {
                                queuedInPass.add(node.parentId);
                                let parentBucket = buckets[parentDepth];
                                if (!parentBucket) {
                                    parentBucket = [];
                                    buckets[parentDepth] = parentBucket;
                                } else if (parentBucket.includes(node.parentId)) {
                                    continue;
                                }
                                parentBucket.push(node.parentId);
                            }
                        } else {
                            this._dirtyNodeIds.add(node.parentId);
                        }
                    }
                }
            }
        }
    }

    private ensureNode(key: RedDotKey, registerConcreteKey = false): RedDotNodeRecord {
        this.assertRedDotKey(key);
        let node = this._nodes.get(key.id);
        if (node) {
            if (registerConcreteKey && node.registered && node.key !== key) {
                throw new FlFrameworkException(`RedDot key ${key.id} is already registered by another key object.`);
            }
            if (registerConcreteKey && !node.registered) {
                node.key = key;
                node.registered = true;
                node.state = this.createState(key, node.state.value, node.state.count, node.state.source, node.state.error);
                if (node.children.size > 0 || node.rules.size > 0 || node.hasManualValue) {
                    this._dirtyNodeIds.add(key.id);
                }
            }
            return node;
        }

        const parentId = getRedDotParentId(key);
        node = {
            key,
            registered: registerConcreteKey,
            aggregate: "sum",
            parentId,
            children: new Set<string>(),
            listeners: new Set<RedDotStateListener>(),
            rules: new Map<string, RedDotRuleRecord>(),
            ruleValues: new Map<string, RedDotValue>(),
            hasManualValue: false,
            manualValue: false,
            ruleError: null,
            state: this.createState(key, false, 0, "init", null)
        };
        this._nodes.set(key.id, node);

        if (parentId) {
            const parentKey = defineRedDotKey(key.namespace, key.segments.slice(0, key.segments.length - 1));
            const parent = this.ensureNode(parentKey);
            parent.children.add(key.id);
        }
        return node;
    }

    private evaluateNodeRules(node: RedDotNodeRecord): void {
        let ruleError: Error | null = null;
        for (const record of node.rules.values()) {
            try {
                const value = record.rule.evaluate({
                    key: node.key,
                    state: node.state,
                    module: this
                });
                node.ruleValues.set(record.id, value);
            } catch (error) {
                node.ruleValues.set(record.id, false);
                ruleError = error as Error;
            }
        }
        node.ruleError = ruleError;
    }

    private recomputeNode(node: RedDotNodeRecord): RedDotRecomputeResult {
        const mode = node.aggregate;
        let count = 0;
        let hasPositive = false;

        const foldCount = (c: number): boolean => {
            if (c > 0) {
                hasPositive = true;
                if (mode === "any") {
                    count = c;
                    return true;
                }
                if (mode === "max") {
                    if (c > count) {
                        count = c;
                    }
                    return false;
                }
                count += c;
            }
            return false;
        };

        let shortCircuited = false;
        if (node.hasManualValue) {
            shortCircuited = foldCount(this.toCount(node.manualValue));
        }
        if (!shortCircuited && node.ruleValues.size > 0) {
            for (const value of node.ruleValues.values()) {
                if (foldCount(this.toCount(value))) {
                    shortCircuited = true;
                    break;
                }
            }
        }
        if (!shortCircuited && mode !== "self" && node.children.size > 0) {
            for (const childId of node.children) {
                const child = this._nodes.get(childId);
                if (child && foldCount(child.state.count)) {
                    break;
                }
            }
        }

        const value: RedDotValue = count > 0 ? count : false;
        const source = node.ruleError
            ? "rule-error"
            : !hasPositive
                ? "empty"
                : node.hasManualValue
                    ? "manual"
                    : node.ruleValues.size > 0
                        ? "rule"
                        : "children";
        const semanticChanged = node.state.count !== count
            || node.state.active !== (count > 0)
            || node.state.error !== node.ruleError;
        const stateChanged = semanticChanged
            || node.state.value !== value
            || node.state.source !== source;
        if (stateChanged) {
            node.state = this.createState(node.key, value, count, source, node.ruleError);
        }
        return { stateChanged, semanticChanged };
    }

    private notifyNode(node: RedDotNodeRecord): void {
        const size = node.listeners.size;
        if (size === 0) {
            return;
        }
        if (size === 1) {
            const single = node.listeners.values().next().value;
            if (single) {
                this.safeNotify(single, node.state);
            }
            return;
        }
        for (const listener of Array.from(node.listeners)) {
            this.safeNotify(listener, node.state);
        }
    }

    private safeNotify(listener: RedDotStateListener, state: RedDotState): void {
        try {
            listener(state);
        } catch {
            // Listener errors belong to the view layer; keep red-dot state propagation alive.
        }
    }

    private updateSchedules(elapseSeconds: number): void {
        if (this._schedules.size === 0) {
            return;
        }
        const now = this._nowProvider();
        for (const schedule of this._schedules.values()) {
            let triggered = false;
            if (schedule.intervalSeconds > 0) {
                schedule.elapsedSeconds += Math.max(0, elapseSeconds);
                if (schedule.elapsedSeconds >= schedule.intervalSeconds) {
                    schedule.elapsedSeconds = 0;
                    triggered = true;
                }
            }
            if (schedule.dailyAt && now >= schedule.nextTimestamp) {
                schedule.nextTimestamp = this.resolveNextDailyTimestamp(schedule.dailyAt);
                triggered = true;
            }
            if (triggered) {
                for (const key of schedule.keys) {
                    this.markDirty(key);
                }
            }
        }
    }

    private resolveNextDailyTimestamp(dailyAt: { hour: number; minute: number; second: number }): number {
        const now = new Date(this._nowProvider());
        const next = new Date(now.getTime());
        next.setHours(dailyAt.hour, dailyAt.minute, dailyAt.second, 0);
        if (next.getTime() <= now.getTime()) {
            next.setDate(next.getDate() + 1);
        }
        return next.getTime();
    }

    private createState(key: RedDotKey, value: RedDotValue, count: number, source: string, error: Error | null): RedDotState {
        return Object.freeze({
            key,
            id: key.id,
            active: count > 0,
            count,
            value,
            version: ++this._version,
            updatedAt: this._nowProvider(),
            source,
            error
        });
    }

    private toCount(value: RedDotValue): number {
        if (typeof value === "boolean") {
            return value ? 1 : 0;
        }
        if (!Number.isFinite(value) || value <= 0) {
            return 0;
        }
        return value;
    }

    private assertRedDotKey(key: RedDotKey): void {
        if (!isRedDotKey(key)) {
            throw new FlFrameworkException("RedDot key is invalid.");
        }
    }

    private normalizeId(value: string, message: string): string {
        const text = String(value).trim();
        if (!text) {
            throw new FlFrameworkException(message);
        }
        return text;
    }

    private validateTimePart(value: number, min: number, max: number, message: string): number {
        if (!Number.isInteger(value) || value < min || value > max) {
            throw new FlFrameworkException(message);
        }
        return value;
    }
}
