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

    override update(elapseSeconds: number, realElapseSec: number): void {
        this.updateSchedules(realElapseSec || elapseSeconds);
        this.flush();
    }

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

    registerTree(root: RedDotKey): void {
        this.assertRedDotKey(root);
        for (const key of collectRedDotKeys(root)) {
            this.registerNode(key);
        }
    }

    registerNode(key: RedDotKey, options: RedDotNodeOptions = {}): void {
        const node = this.ensureNode(key, true);
        node.aggregate = options.aggregate ?? node.aggregate;
        if (options.initialValue != null) {
            node.hasManualValue = true;
            node.manualValue = options.initialValue;
            this.markDirty(key);
        }
    }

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

    setValue(key: RedDotKey, value: RedDotValue): void {
        const node = this.ensureNode(key);
        node.hasManualValue = true;
        node.manualValue = value;
        this.markDirty(key);
    }

    applyServerState(key: RedDotKey, value: RedDotValue): void {
        this.setValue(key, value);
    }

    clearValue(key: RedDotKey): void {
        const node = this.ensureNode(key);
        if (!node.hasManualValue) {
            return;
        }
        node.hasManualValue = false;
        node.manualValue = false;
        this.markDirty(key);
    }

    markDirty(key: RedDotKey): void {
        this._dirtyNodeIds.add(this.ensureNode(key).key.id);
    }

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

    notifyLogin(): void {
        for (const ruleId of this._loginRuleIds) {
            const record = this._rules.get(ruleId);
            if (record) {
                this._dirtyNodeIds.add(record.keyId);
            }
        }
    }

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

    getState(key: RedDotKey): RedDotState {
        return this.ensureNode(key).state;
    }

    resolveKey(id: string): RedDotKey | null {
        return this._nodes.get(this.normalizeId(id, "RedDot id is invalid."))?.key ?? null;
    }

    flush(): void {
        let guard = 0;
        while (this._dirtyNodeIds.size > 0) {
            if (++guard > 10000) {
                throw new FlFrameworkException("RedDot dirty flush exceeded safety limit.");
            }

            const dirtyIds = Array.from(this._dirtyNodeIds);
            this._dirtyNodeIds.clear();
            for (const id of dirtyIds) {
                const node = this._nodes.get(id);
                if (!node) {
                    continue;
                }
                this.evaluateNodeRules(node);
                if (this.recomputeNode(node)) {
                    this.notifyNode(node);
                    if (node.parentId) {
                        this._dirtyNodeIds.add(node.parentId);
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
                node.state = this.createState(key, false, 0, "init", null);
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
                node.state = this.createState(node.key, node.state.value, node.state.count, "rule-error", error as Error);
            }
        }
    }

    private recomputeNode(node: RedDotNodeRecord): boolean {
        const sourceCounts: number[] = [];
        if (node.hasManualValue) {
            sourceCounts.push(this.toCount(node.manualValue));
        }
        for (const value of node.ruleValues.values()) {
            sourceCounts.push(this.toCount(value));
        }
        if (node.aggregate !== "self") {
            for (const childId of node.children) {
                const child = this._nodes.get(childId);
                if (child) {
                    sourceCounts.push(child.state.count);
                }
            }
        }

        const count = this.aggregateCounts(sourceCounts, node.aggregate);
        const value: RedDotValue = count > 0 ? count : false;
        const source = this.resolveSource(node, sourceCounts);
        const changed = node.state.count !== count || node.state.active !== (count > 0) || node.state.error != null;
        if (changed) {
            node.state = this.createState(node.key, value, count, source, null);
        }
        return changed;
    }

    private aggregateCounts(counts: number[], mode: "any" | "sum" | "max" | "self"): number {
        let result = 0;
        switch (mode) {
            case "any":
                for (const count of counts) {
                    if (count > 0) {
                        return count;
                    }
                }
                return 0;
            case "max":
                for (const count of counts) {
                    result = Math.max(result, count);
                }
                return result;
            case "self":
            case "sum":
            default:
                for (const count of counts) {
                    result += count;
                }
                return result;
        }
    }

    private resolveSource(node: RedDotNodeRecord, counts: number[]): string {
        if (counts.every((count) => count <= 0)) {
            return "empty";
        }
        if (node.hasManualValue) {
            return "manual";
        }
        if (node.ruleValues.size > 0) {
            return "rule";
        }
        return "children";
    }

    private notifyNode(node: RedDotNodeRecord): void {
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
