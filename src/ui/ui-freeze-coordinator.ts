import { IUICtrl } from "./i-ui-ctrl";
import { IUIFreezeBackend, UIFreezeRequest, UIFreezeSession } from "./i-ui-freeze-backend";
import { UIModalLayerState } from "./ui-modal-coordinator";
import { resolveUILayerName, UILayerName, UIShowConfig } from "./ui-show-config";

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
 * Coordinates runtime freeze sessions on top of computed modal layer state.
 * This class only depends on framework abstractions and never touches engine objects directly.
 */
export class UIFreezeCoordinator {
    private readonly _activeSessionMap: Map<IUICtrl, ActiveFreezeSessionRecord>;
    private readonly _lifecycle: UIFreezeCoordinatorLifecycle | null;
    private readonly _operationVersionMap: Map<IUICtrl, number>;

    constructor(lifecycle?: UIFreezeCoordinatorLifecycle | null) {
        this._activeSessionMap = new Map();
        this._lifecycle = lifecycle ?? null;
        this._operationVersionMap = new Map();
    }

    /**
     * Reconcile desired freeze state for currently alive UI controllers.
     * @param uiCtrls Loaded UI controllers.
     * @param layerStateMap Current modal layer state.
     * @param resolveShowConfig Resolve runtime show config.
     * @param backend Current injected freeze backend.
     */
    public reconcile(
        uiCtrls: Iterable<IUICtrl>,
        layerStateMap: ReadonlyMap<UILayerName, UIModalLayerState>,
        resolveShowConfig: (uiCtrl: IUICtrl) => UIShowConfig | null,
        backend: IUIFreezeBackend | null
    ): void {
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
     * Release the freeze session associated with a UI controller.
     * @param uiCtrl Target UI controller.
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
     * Release all managed freeze sessions and invalidate pending operations.
     */
    public releaseAll(): void {
        const records = [...this._activeSessionMap.values()];
        this._activeSessionMap.clear();

        for (const uiCtrl of this._operationVersionMap.keys()) {
            this.bumpOperationVersion(uiCtrl);
        }
        this._operationVersionMap.clear();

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
        if (!layer || layer !== "Page") {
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

        return {
            sessionKey: `${uiCtrl.UIID}:${layer}:${sourceLayers.join("|")}`,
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

                if (this.getOperationVersion(uiCtrl) !== operationVersion) {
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
        switch (groupName) {
            case "Page":
            case "HUD":
            case "Popup":
            case "Overlay":
            case "Toast":
                return groupName;
            default:
                return undefined;
        }
    }

    private isPromiseLike<T>(value: unknown): value is PromiseLike<T> {
        return typeof (value as PromiseLike<T> | null)?.then === "function";
    }
}
