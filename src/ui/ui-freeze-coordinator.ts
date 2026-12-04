import { IUICtrl } from "./i-ui-ctrl";
import { IUIFreezeBackend, UIFreezeRequest, UIFreezeSession } from "./i-ui-freeze-backend";
import { UIModalLayerState } from "./ui-modal-coordinator";
import { getUILayerGroupName, parseUILayerName, resolveUILayerName, UILayerName, UIShowConfig } from "./ui-show-config";

type ActiveFreezeSessionRecord = {
    uiCtrl: IUICtrl;
    backend: IUIFreezeBackend;
    requestKey: string;
    session: UIFreezeSession;
};

/**
 * freeze 协调器生命周期回调。
 */
export interface UIFreezeCoordinatorLifecycle {
    /**
     * freeze 会话成功激活后触发。
     * @param uiCtrl 当前会话关联的 UI 控制器。
     * @param session 当前激活的 freeze 会话。
     */
    onSessionActivated?(uiCtrl: IUICtrl, session: UIFreezeSession): void;

    /**
     * freeze 会话释放前触发。
     * @param uiCtrl 当前会话关联的 UI 控制器。
     * @param session 即将被释放的 freeze 会话。
     */
    onSessionReleased?(uiCtrl: IUICtrl, session: UIFreezeSession): void;
}

/**
 * 基于已计算的模态层级状态协调运行时 freeze 会话。
 * 该类只依赖框架抽象，不直接触碰引擎对象。
 */
export class UIFreezeCoordinator {
    private readonly _activeSessionMap: Map<IUICtrl, ActiveFreezeSessionRecord>;
    private readonly _lifecycle: UIFreezeCoordinatorLifecycle | null;
    private _operationVersionMap: WeakMap<IUICtrl, number>;
    private _globalEpoch = 0;

    constructor(lifecycle?: UIFreezeCoordinatorLifecycle | null) {
        this._activeSessionMap = new Map();
        this._lifecycle = lifecycle ?? null;
        this._operationVersionMap = new WeakMap();
    }

    /**
     * 对齐当前存活 UI 控制器期望的 freeze 状态。
     * @param uiCtrls 已加载的 UI 控制器。
     * @param layerStateMap 当前模态层级状态。
     * @param resolveShowConfig 运行时显示配置解析器。
     * @param backend 当前注入的 freeze 后端。
     */
    public reconcile(
        uiCtrls: Iterable<IUICtrl>,
        layerStateMap: ReadonlyMap<UILayerName, UIModalLayerState>,
        resolveShowConfig: (uiCtrl: IUICtrl) => UIShowConfig | null,
        backend: IUIFreezeBackend | null
    ): void {
        if (!backend && this._activeSessionMap.size === 0) {
            return;
        }
        const aliveUICtrlSet = new Set<IUICtrl>();
        const desiredRequestMap = new Map<IUICtrl, UIFreezeRequest>();

        for (const uiCtrl of uiCtrls) {
            aliveUICtrlSet.add(uiCtrl);
            const request = this.buildRequest(uiCtrl, layerStateMap, resolveShowConfig);
            if (request) {
                desiredRequestMap.set(uiCtrl, request);
            }
        }

        if (!backend) {
            this.releaseStaleSessions(aliveUICtrlSet, desiredRequestMap, null);
            return;
        }

        for (const [uiCtrl, request] of desiredRequestMap) {
            this.ensureSession(uiCtrl, request, backend);
        }

        this.releaseStaleSessions(aliveUICtrlSet, desiredRequestMap, backend);
    }

    /**
     * 释放指定 UI 控制器关联的 freeze 会话。
     * @param uiCtrl 目标 UI 控制器。
     */
    public releaseForUICtrl(uiCtrl: IUICtrl | null | undefined): void {
        if (!uiCtrl) {
            return;
        }

        this.bumpOperationVersion(uiCtrl);
        const record = this._activeSessionMap.get(uiCtrl);
        if (!record) {
            return;
        }

        this._activeSessionMap.delete(uiCtrl);
        this.releaseSessionRecord(record);
    }

    /**
     * 释放全部托管的 freeze 会话，并使待完成操作失效。
     */
    public releaseAll(): void {
        const records = [...this._activeSessionMap.values()];
        this._activeSessionMap.clear();
        this._globalEpoch += 1;
        this._operationVersionMap = new WeakMap();

        for (const record of records) {
            this.releaseSessionRecord(record);
        }
    }

    private buildRequest(
        uiCtrl: IUICtrl,
        layerStateMap: ReadonlyMap<UILayerName, UIModalLayerState>,
        resolveShowConfig: (uiCtrl: IUICtrl) => UIShowConfig | null
    ): UIFreezeRequest | null {
        if (!uiCtrl?.uiGroup || uiCtrl.uiGroup.currentUICtrl !== uiCtrl) {
            return null;
        }

        const showConfig = resolveShowConfig(uiCtrl);
        const layer = resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiCtrl.uiGroup?.name);
        if (!layer) {
            return null;
        }

        const layerState = layerStateMap.get(layer);
        if (!layerState?.isCoveredByModal || !layerState.isFreezeRequestedByModal) {
            return null;
        }

        const sourceLayers = [...layerState.freezeSources];
        if (sourceLayers.length <= 0) {
            return null;
        }

        const targetLayerName = getUILayerGroupName(layer) ?? String(layer);
        const sourceLayerNames = sourceLayers
            .map((sourceLayer) => getUILayerGroupName(sourceLayer) ?? String(sourceLayer))
            .join("|");

        return {
            sessionKey: `${uiCtrl.UIID}:${targetLayerName}:${sourceLayerNames}`,
            uiCtrl,
            targetLayer: layer,
            sourceLayers,
            modalState: layerState
        };
    }

    private ensureSession(uiCtrl: IUICtrl, request: UIFreezeRequest, backend: IUIFreezeBackend): void {
        const activeRecord = this._activeSessionMap.get(uiCtrl);
        if (activeRecord && activeRecord.backend === backend && activeRecord.requestKey === request.sessionKey) {
            return;
        }

        if (activeRecord) {
            this._activeSessionMap.delete(uiCtrl);
            this.releaseSessionRecord(activeRecord);
        }

        const capability = this.tryGetCapability(backend, request);
        if (!capability?.supported || capability.mode === "none") {
            return;
        }

        const operationEpoch = this._globalEpoch;
        const operationVersion = this.bumpOperationVersion(uiCtrl);
        let created = null;
        try {
            created = backend.createSession(request);
        } catch {
            return;
        }

        if (!created) {
            return;
        }

        if (this.isPromiseLike<UIFreezeSession | null>(created)) {
            void created.then((session) => {
                if (!session) {
                    return;
                }

                if (this._globalEpoch !== operationEpoch || this.getOperationVersion(uiCtrl) !== operationVersion) {
                    this.tryReleaseLooseSession(backend, session);
                    return;
                }

                this._activeSessionMap.set(uiCtrl, {
                    uiCtrl,
                    backend,
                    requestKey: request.sessionKey,
                    session
                });
                this._lifecycle?.onSessionActivated?.(uiCtrl, session);
            }).catch(() => {
            });
            return;
        }

        this._activeSessionMap.set(uiCtrl, {
            uiCtrl,
            backend,
            requestKey: request.sessionKey,
            session: created
        });
        this._lifecycle?.onSessionActivated?.(uiCtrl, created);
    }

    private releaseStaleSessions(
        aliveUICtrlSet: ReadonlySet<IUICtrl>,
        desiredRequestMap: ReadonlyMap<IUICtrl, UIFreezeRequest>,
        backend: IUIFreezeBackend | null
    ): void {
        for (const [uiCtrl, record] of [...this._activeSessionMap]) {
            const desiredRequest = desiredRequestMap.get(uiCtrl);
            const shouldKeep = aliveUICtrlSet.has(uiCtrl)
                && backend != null
                && record.backend === backend
                && desiredRequest?.sessionKey === record.requestKey;

            if (shouldKeep) {
                continue;
            }

            this._activeSessionMap.delete(uiCtrl);
            this.releaseSessionRecord(record);
        }
    }

    private tryGetCapability(backend: IUIFreezeBackend, request: UIFreezeRequest) {
        try {
            return backend.getCapability(request);
        } catch {
            return null;
        }
    }

    private releaseSessionRecord(record: ActiveFreezeSessionRecord): void {
        try {
            this._lifecycle?.onSessionReleased?.(record.uiCtrl, record.session);
            const released = record.backend.releaseSession(record.session);
            if (this.isPromiseLike(released)) {
                void released.catch(() => {
                });
            }
        } catch {
        }
    }

    private tryReleaseLooseSession(backend: IUIFreezeBackend, session: UIFreezeSession): void {
        try {
            const released = backend.releaseSession(session);
            if (this.isPromiseLike(released)) {
                void released.catch(() => {
                });
            }
        } catch {
        }
    }

    private bumpOperationVersion(uiCtrl: IUICtrl): number {
        const nextVersion = (this._operationVersionMap.get(uiCtrl) ?? 0) + 1;
        this._operationVersionMap.set(uiCtrl, nextVersion);
        return nextVersion;
    }

    private getOperationVersion(uiCtrl: IUICtrl): number {
        return this._operationVersionMap.get(uiCtrl) ?? 0;
    }

    private tryParseLayerName(groupName?: string | null): UILayerName | undefined {
        return parseUILayerName(groupName);
    }

    private isPromiseLike<T>(value: unknown): value is PromiseLike<T> {
        return typeof (value as PromiseLike<T> | null)?.then === "function";
    }
}
