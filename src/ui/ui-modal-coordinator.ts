import { IUICtrl } from "./i-ui-ctrl";
import { IUIGroup } from "./i-ui-group";
import { parseUILayerName, resolveUILayerName, UI_LAYER_ORDER, UILayerName, UIShowConfig } from "./ui-show-config";

/**
 * 目标层的 modal 计算结果。
 */
export interface UIModalLayerState {
    /**
     * 目标层名称。
     */
    layer: UILayerName;

    /**
     * 当前影响该层的 modal 来源层列表。
     */
    modalSources: UILayerName[];

    /**
     * 当前层是否被上层 modal 覆盖。
     */
    isCoveredByModal: boolean;

    /**
     * 当前层是否需要暂停更新。
     */
    isPausedByModal: boolean;

    /**
     * 当前层是否需要暂停重特效。
     */
    isHeavyEffectsSuspended: boolean;

    /**
     * 当前层是否进入 freeze 候选流程。
     */
    isFreezeRequestedByModal: boolean;

    /**
     * 当前请求 freeze 的 modal 来源层。
     */
    freezeSources: UILayerName[];
}

/**
 * 计算当前已打开 UI 分组产生的跨层级模态影响。
 */
export class UIModalCoordinator {
    /**
     * 根据当前 UI 分组构建模态层级状态。
     * @param uiGroups 当前 UI 分组。
     * @param resolveShowConfig 控制器运行时显示配置解析器。
     * @returns 计算后的层级状态映射。
     */
    public buildLayerState(
        uiGroups: Iterable<IUIGroup>,
        resolveShowConfig: (uiCtrl: IUICtrl) => UIShowConfig | null | undefined
    ): Map<UILayerName, UIModalLayerState> {
        const activeCtrlsByLayer = this.collectLayerCtrls(uiGroups, resolveShowConfig);
        const layerStateMap = new Map<UILayerName, UIModalLayerState>();

        for (let index = UI_LAYER_ORDER.length - 1; index >= 0; index--) {
            const sourceLayer = UI_LAYER_ORDER[index];
            const sourceCtrls = activeCtrlsByLayer.get(sourceLayer);
            if (!sourceCtrls || sourceCtrls.length <= 0) {
                continue;
            }

            for (const sourceCtrl of sourceCtrls) {
                const showConfig = resolveShowConfig(sourceCtrl);
                const modalPolicy = showConfig?.modalPolicy;
                if (!modalPolicy?.enabled) {
                    continue;
                }

                const affectLayers = (modalPolicy.affectLayers ?? [])
                    .filter((targetLayer) => this.getLayerOrder(targetLayer) < index);
                for (const targetLayer of affectLayers) {
                    const state = layerStateMap.get(targetLayer) ?? {
                        layer: targetLayer,
                        modalSources: [],
                        isCoveredByModal: false,
                        isPausedByModal: false,
                        isHeavyEffectsSuspended: false,
                        isFreezeRequestedByModal: false,
                        freezeSources: []
                    };

                    state.isCoveredByModal = true;
                    state.isPausedByModal = state.isPausedByModal || Boolean(modalPolicy.pauseBelow);
                    state.isHeavyEffectsSuspended = state.isHeavyEffectsSuspended || Boolean(modalPolicy.suspendHeavyEffectsBelow);
                    state.isFreezeRequestedByModal = state.isFreezeRequestedByModal || Boolean(modalPolicy.freezeBelow);
                    if (!state.modalSources.includes(sourceLayer)) {
                        state.modalSources.push(sourceLayer);
                    }
                    if (modalPolicy.freezeBelow && !state.freezeSources.includes(sourceLayer)) {
                        state.freezeSources.push(sourceLayer);
                    }
                    layerStateMap.set(targetLayer, state);
                }
            }
        }

        return layerStateMap;
    }

    private collectLayerCtrls(
        uiGroups: Iterable<IUIGroup>,
        resolveShowConfig: (uiCtrl: IUICtrl) => UIShowConfig | null | undefined
    ): Map<UILayerName, IUICtrl[]> {
        const ctrlsByLayer = new Map<UILayerName, IUICtrl[]>();
        for (const uiGroup of uiGroups) {
            const groupCtrls = uiGroup.getAllUICtrls();
            for (const ctrl of groupCtrls) {
                if (!ctrl) {
                    continue;
                }
                const showConfig = resolveShowConfig(ctrl);
                const layer = resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiGroup.name);
                if (!layer) {
                    continue;
                }
                let list = ctrlsByLayer.get(layer);
                if (!list) {
                    list = [];
                    ctrlsByLayer.set(layer, list);
                }
                list.push(ctrl);
            }
        }

        return ctrlsByLayer;
    }

    private tryParseLayerName(groupName: string): UILayerName | undefined {
        return parseUILayerName(groupName);
    }

    private getLayerOrder(layer: UILayerName): number {
        return UI_LAYER_ORDER.indexOf(layer);
    }
}
