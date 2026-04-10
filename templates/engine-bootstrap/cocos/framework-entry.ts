import { _decorator, Component, Node } from "cc";
import {
    FLFrameworkLaunch,
    bootstrapCocosFramework,
    JsonNetworkCodec,
    type CocosAssetAddressResolver,
    type CocosBundleResolver,
    type CocosFrameworkBootstrapOptions,
    type CocosFrameworkContext,
    type EntityPrefabRegistry,
    type UIShowConfigRegistry
} from "fl-framework";

const { ccclass, property } = _decorator;

/**
 * Cocos 项目侧的最小框架启动模板。
 * 负责把场景节点、资源配置与网络配置装配到 `fl-framework`。
 */
@ccclass("FrameworkEntry")
export class FrameworkEntry extends Component {
    /**
     * UI 根节点。
     * 建议挂载到常驻场景中的 Canvas/UI 节点。
     */
    @property(Node)
    public uiRoot: Node | null = null;

    /**
     * 实体根节点。
     * 建议用于承载地图角色、特效、掉落物等运行时实体。
     */
    @property(Node)
    public entityRoot: Node | null = null;

    /**
     * 启动后的框架上下文。
     * 项目如果需要访问模块实例，可从这里继续向下取用。
     */
    private _context: CocosFrameworkContext | null = null;

    /**
     * 场景启动时完成框架装配。
     */
    protected start(): void {
        this._context = bootstrapCocosFramework(this.buildBootstrapOptions());
    }

    /**
     * 每帧驱动框架更新。
     * @param deltaTime 帧间隔时间，单位秒。
     */
    protected update(deltaTime: number): void {
        FLFrameworkLaunch.update(deltaTime, deltaTime);
    }

    /**
     * 场景销毁时关闭框架。
     */
    protected onDestroy(): void {
        FLFrameworkLaunch.shutdown();
        this._context = null;
    }

    /**
     * 构造 Cocos 适配器启动参数。
     * 项目侧通常只需要重写这里和几个注册表方法。
     * @returns 启动参数对象。
     */
    protected buildBootstrapOptions(): CocosFrameworkBootstrapOptions {
        return {
            uiRoot: this.requireNode(this.uiRoot, "uiRoot"),
            entityRoot: this.requireNode(this.entityRoot, "entityRoot"),
            uiConfigs: this.createUIConfigs(),
            entityPrefabs: this.createEntityPrefabs(),
            networkChannelId: this.getNetworkChannelId(),
            networkRpcTimeout: this.getNetworkRpcTimeout(),
            networkCodec: this.createNetworkCodec(),
            bundleResolver: this.createBundleResolver(),
            assetAddressResolver: this.createAssetAddressResolver(),
            uiGroupName: this.getUIGroupName(),
            popupGroupName: this.getPopupGroupName(),
            entityGroupName: this.getEntityGroupName()
        };
    }

    /**
     * 创建 UI 显示配置表。
     * 这里的 `bundleName + prefabPath` 就是业务层统一资源语义。
     * @returns UI 注册表。
     */
    protected createUIConfigs(): UIShowConfigRegistry {
        return {
            1001: {
                bundleName: "ui",
                prefabPath: "main/main-ui"
            }
        };
    }

    /**
     * 创建实体预制体配置表。
     * @returns 实体注册表。
     */
    protected createEntityPrefabs(): EntityPrefabRegistry {
        return {
            player_main: {
                bundleName: "entity",
                prefabPath: "player/player-main"
            }
        };
    }

    /**
     * 创建网络编解码器。
     * 默认返回 JSON 编解码器，项目上线前通常需要替换为真实协议实现。
     * @returns 网络编解码器；如果暂时不启用网络，可返回 `undefined`。
     */
    protected createNetworkCodec(): CocosFrameworkBootstrapOptions["networkCodec"] | undefined {
        return new JsonNetworkCodec();
    }

    /**
     * 创建 bundle 解析器。
     * 如果项目使用自定义 bundle 命名或动态 bundle 表，可在这里覆盖。
     * @returns bundle 解析器；默认返回 `undefined` 使用框架内默认行为。
     */
    protected createBundleResolver(): CocosBundleResolver | undefined {
        return undefined;
    }

    /**
     * 创建统一资源地址解析器。
     * 如果业务层的 `assetName` 需要转换为真实 Cocos 路径，可在这里覆盖。
     * @returns 地址解析器；默认返回 `undefined` 使用适配器默认逻辑。
     */
    protected createAssetAddressResolver(): CocosAssetAddressResolver | undefined {
        return undefined;
    }

    /**
     * 获取主 UI 分组名称。
     * @returns UI 分组名称。
     */
    protected getUIGroupName(): string {
        return "UI";
    }

    /**
     * 获取弹窗分组名称。
     * @returns 弹窗分组名称。
     */
    protected getPopupGroupName(): string {
        return "Popup";
    }

    /**
     * 获取实体分组名称。
     * @returns 实体分组名称。
     */
    protected getEntityGroupName(): string {
        return "Entity";
    }

    /**
     * 获取网络通道编号。
     * @returns 网络通道编号。
     */
    protected getNetworkChannelId(): number {
        return 1;
    }

    /**
     * 获取 RPC 超时时间。
     * @returns 超时时间，单位毫秒。
     */
    protected getNetworkRpcTimeout(): number {
        return 10000;
    }

    /**
     * 校验必填节点。
     * @param node 待校验节点。
     * @param fieldName 字段名。
     * @returns 有效节点实例。
     */
    private requireNode(node: Node | null, fieldName: string): Node {
        if (node == null) {
            throw new Error(`FrameworkEntry 缺少必填节点: ${fieldName}.`);
        }
        return node;
    }
}
