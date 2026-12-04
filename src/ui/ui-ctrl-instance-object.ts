import { IAssetScope } from "../asset/interface/i-asset-scope";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { FLObjectBase } from "../object-pool/fl-object-base";
import { IUICtrlHelper } from "./i-ui-ctrl-helper";

export class UICtrlInstanceObject extends FLObjectBase {
    private _uiCtrlAsset: Object = null!;
    private _uiCtrlHelper: IUICtrlHelper = null!;
    private _instanceScope: IAssetScope | null = null;

    constructor() {
        super();
        this._uiCtrlAsset = null!;
        this._uiCtrlHelper = null!;
        this._instanceScope = null;
    }

    static create(name: string, uiCtrlAsset: Object, uiCtrlInstance: Object, uiCtrlHelper: IUICtrlHelper, instanceScope?: IAssetScope | null): UICtrlInstanceObject {
        if (!uiCtrlAsset) {
            throw new FlFrameworkException("UICtrlInstanceObject uiCtrlAsset is invalid.");
        }
        if (!uiCtrlHelper) {
            throw new FlFrameworkException("UICtrlInstanceObject uiCtrlHelper is invalid.");
        }
        const uiCtrlInstanceObject = ReferencePool.acquire(UICtrlInstanceObject);
        uiCtrlInstanceObject.init(uiCtrlInstance, name);
        uiCtrlInstanceObject._uiCtrlAsset = uiCtrlAsset;
        uiCtrlInstanceObject._uiCtrlHelper = uiCtrlHelper;
        uiCtrlInstanceObject._instanceScope = instanceScope ?? null;
        return uiCtrlInstanceObject;
    }

    override clear(): void {
        super.clear();
        this._uiCtrlAsset = null!;
        this._uiCtrlHelper = null!;
        this._instanceScope = null;
    }

    override release(isShutdowns: boolean): void {
        void isShutdowns;
        const instanceScope = this._instanceScope;
        this._instanceScope = null;
        instanceScope?.dispose();
        this._uiCtrlHelper?.releaseUICtrl(this._uiCtrlAsset, this.target);
    }
}
