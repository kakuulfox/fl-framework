import { IUICtrl } from "./i-ui-ctrl";
import { IUIGroup } from "./i-ui-group";
import { resolveUILayerName, UI_LAYER_ORDER, UILayerName, UIShowConfig } from "./ui-show-config";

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

type LayerTopEntry = {
    ctrl: IUICtrl;
    groupDepth: number;
};

/**
 * Computes cross-layer modal effects for currently opened UI groups.
 */
export class UIModalCoordinator {
    /**
     * Build modal layer state from current UI groups.
     * @param uiGroups Current UI groups.
     * @param resolveShowConfig Resolve runtime show config for a controller.
     * @returns Computed layer state map.
     */
    public buildLayerState(
        uiGroups: Iterable<IUIGroup>,
        resolveShowConfig: (uiCtrl: IUICtrl) => UIShowConfig | null | undefined
    ): Map<UILayerName, UIModalLayerState> {
        const topCtrlsByLayer = this.collectTopCtrls(uiGroups, resolveShowConfig);
        const layerStateMap = new Map<UILayerName, UIModalLayerState>();

        for (let index = UI_LAYER_ORDER.length - 1; index >= 0; index--) {
            const sourceLayer = UI_LAYER_ORDER[index];
            const sourceEntry = topCtrlsByLayer.get(sourceLayer);
            if (!sourceEntry) {
                continue;
            }

            const showConfig = resolveShowConfig(sourceEntry.ctrl);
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

        return layerStateMap;
    }

    private collectTopCtrls(
        uiGroups: Iterable<IUIGroup>,
        resolveShowConfig: (uiCtrl: IUICtrl) => UIShowConfig | null | undefined
    ): Map<UILayerName, LayerTopEntry> {
        const topCtrlsByLayer = new Map<UILayerName, LayerTopEntry>();
        for (const uiGroup of uiGroups) {
            const currentUICtrl = uiGroup.currentUICtrl;
            if (!currentUICtrl) {
                continue;
            }

            const showConfig = resolveShowConfig(currentUICtrl);
            const layer = resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiGroup.name);
            if (!layer) {
                continue;
            }

            const existing = topCtrlsByLayer.get(layer);
            if (!existing || uiGroup.depth >= existing.groupDepth) {
                topCtrlsByLayer.set(layer, {
                    ctrl: currentUICtrl,
                    groupDepth: uiGroup.depth
                });
            }
        }

        return topCtrlsByLayer;
    }

    private tryParseLayerName(groupName: string): UILayerName | undefined {
        return UI_LAYER_ORDER.find((layerName) => layerName === groupName);
    }

    private getLayerOrder(layer: UILayerName): number {
        return UI_LAYER_ORDER.indexOf(layer);
    }
}
