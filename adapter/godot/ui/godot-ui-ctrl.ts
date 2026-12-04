import * as fl from "../../../src/fl-framework-core";

/**
 * Godot UI 控制器底层句柄约定。
 */
export interface GodotUIHandle {
    /**
     * 设置宿主节点显隐。
     * @param visible 是否显示宿主节点。
     */
    setVisible?(visible: boolean): void;
    /**
     * 重设宿主父节点。
     * @param parent 新的父节点；传入 `null` 表示解除父子关系。
     */
    reparent?(parent: Object | null): void;
    /**
     * 设置宿主显示深度。
     * @param depth 最终显示深度值。
     */
    setDepth?(depth: number): void;
    /**
     * 设置宿主输入消费策略（`true` 拦截下层鼠标/触控点击，`false` 穿透）。
     * @param consume 是否拦截输入。
     */
    setConsumeInput?(consume: boolean): void;
    /**
     * 销毁或释放宿主节点。
     */
    dispose?(): void;
}

/**
 * Godot 默认 UI 控制器实现。
 * 对齐 `CocosUICtrl` 的运行时创建上下文持有、输入穿透策略应用以及模态遮蔽/重度特效挂起生命周期钩子。
 */
export class GodotUICtrl implements fl.ui.IUICtrl {
    private _uiid = 0;
    private _assetName = "";
    private _group: fl.ui.IUIGroup = null!;
    private _pauseCoveredUICtrl = false;
    private _depthInGroup = 0;
    private _createContext: fl.ui.IUICtrlCreateContext | null = null;

    /**
     * 创建默认 Godot UI 控制器。
     * @param _handle 宿主侧 UI 句柄。
     */
    constructor(private readonly _handle: GodotUIHandle) {
    }

    get UIID(): number {
        return this._uiid;
    }

    get uiCtrlAssetName(): string {
        return this._assetName;
    }

    get uiHandler(): Object {
        return this._handle;
    }

    get uiGroup(): fl.ui.IUIGroup {
        return this._group;
    }

    get depthInGroup(): number {
        return this._depthInGroup;
    }

    get pauseCoverdUICtrl(): boolean {
        return this._pauseCoveredUICtrl;
    }

    get pauseCoveredUICtrl(): boolean {
        return this._pauseCoveredUICtrl;
    }

    /**
     * 框架解析出的受保护运行时创建上下文（供业务子类读取）。
     */
    protected get createContext(): fl.ui.IUICtrlCreateContext | null {
        return this._createContext;
    }

    /**
     * 提供给宿主侧集成（如 `resolveGodotUIClosePolicy`）使用的只读运行时创建上下文。
     */
    public get runtimeCreateContext(): fl.ui.IUICtrlCreateContext | null {
        return this._createContext;
    }

    /**
     * 绑定运行时创建上下文。
     * @param context 已解析的运行时创建上下文。
     */
    public setCreateContext(context?: fl.ui.IUICtrlCreateContext): void {
        this._createContext = context ?? null;
    }

    onInit(UIID: number, uiCtrlAssetName: string, uiGroup: fl.ui.IUIGroup, pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void {
        void isNewInstance;
        void userData;
        this._uiid = UIID;
        this._assetName = uiCtrlAssetName;
        this._group = uiGroup;
        this._pauseCoveredUICtrl = pauseCoverdUiCtrl;
        this._handle.setVisible?.(true);
        this.applyInputConsumePolicy();
    }

    onShow(userData?: Object): void {
        void userData;
        this._handle.setVisible?.(true);
        this.applyInputConsumePolicy();
    }

    onRecycle(): void {
        this._handle.reparent?.(null);
        this._handle.setVisible?.(false);
    }

    onClose(isShutdown: boolean, userData?: Object): void {
        void userData;
        this._handle.setVisible?.(false);
        if (isShutdown) {
            this._handle.reparent?.(null);
        }
    }

    onPause(): void {
    }

    onResume(): void {
    }

    onCover(): void {
    }

    onUncover(): void {
    }

    onActive(userData?: Object): void {
        void userData;
        this._handle.setVisible?.(true);
    }

    onUpdate(elapseSeconds: number, realElapseSec: number): void {
        void elapseSeconds;
        void realElapseSec;
    }

    onDepthChanged(uiGroupDepth: number, depthInGroup: number): void {
        this._depthInGroup = depthInGroup;
        this._handle.setDepth?.(uiGroupDepth + depthInGroup);
    }

    /**
     * 当界面被上层模态弹窗遮蔽时触发（供子类覆写）。
     * @param modalUI 上层模态界面。
     */
    onCoveredByModal(modalUI: fl.ui.IUICtrl): void {
        void modalUI;
    }

    /**
     * 当上层模态弹窗解除遮蔽时触发（供子类覆写）。
     * @param modalUI 刚关闭或隐藏的上层模态界面。
     */
    onUncoveredByModal(modalUI: fl.ui.IUICtrl): void {
        void modalUI;
    }

    /**
     * 模态策略要求挂起下层重度粒子/Shader/相机特效时触发（供子类覆写）。
     */
    suspendHeavyEffects(): void {
    }

    /**
     * 模态策略恢复下层重度特效时触发（供子类覆写）。
     */
    resumeHeavyEffects(): void {
    }

    private applyInputConsumePolicy(): void {
        const consumeInput = this._createContext?.runtimeFeatures?.consumeInput;
        if (consumeInput === undefined) {
            return;
        }
        this._handle.setConsumeInput?.(consumeInput);
    }
}
