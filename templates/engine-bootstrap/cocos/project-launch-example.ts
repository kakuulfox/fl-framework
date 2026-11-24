import { _decorator, assetManager, Component, Node, type AssetManager } from "cc";
import {
    FLFrameworkLaunch,
    bootstrapCocosFramework,
    JsonNetworkCodec,
    LogicalAssetAddressResolver,
    type INetChannel,
    type CocosAssetAddressResolver,
    type CocosBundleResolver,
    type CocosFrameworkBootstrapOptions,
    type CocosFrameworkContext,
    type EntityPrefabRegistry,
    type UIShowConfigRegistry
} from "fl-framework";

const { ccclass, property } = _decorator;

/**
 * 更贴近真实项目组织方式的 Cocos 启动示例。
 * 这个模板保留了“内置模块 + 自定义模块 + 游戏流程入口”的分层习惯，
 * 方便从旧项目逐步迁移到新的适配器架构。
 */
@ccclass("ProjectFrameworkLaunchExample")
export class ProjectFrameworkLaunchExample extends Component {
    /**
     * 框架内置模块挂载根节点。
     * 可用于承载资源、网络、UI 等框架级管理节点。
     */
    @property(Node)
    public builtinRoot: Node | null = null;

    /**
     * 项目自定义模块挂载根节点。
     * 可用于承载 SDK、热更、埋点等项目专属节点或组件。
     */
    @property(Node)
    public customRoot: Node | null = null;

    /**
     * UI 根节点。
     * 建议直接绑定到 Canvas 或常驻 UI 节点。
     */
    @property(Node)
    public uiRoot: Node | null = null;

    /**
     * 实体根节点。
     * 建议绑定到角色、特效、掉落物等运行时实体容器。
     */
    @property(Node)
    public entityRoot: Node | null = null;

    /**
     * 启动后的框架上下文。
     */
    private _context: CocosFrameworkContext | null = null;

    /**
     * 节点加载完成后启动框架。
     */
    protected start(): void {
        this.bootstrapBuiltinManagers();
        this.bootstrapCustomManagers();
        this._context = bootstrapCocosFramework(this.buildBootstrapOptions());
        this.initializeGameFlow();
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
     * 构造框架启动参数。
     * @returns Cocos 适配器启动参数。
     */
    protected buildBootstrapOptions(): CocosFrameworkBootstrapOptions {
        return {
            uiRoot: this.requireNode(this.uiRoot, "uiRoot"),
            entityRoot: this.requireNode(this.entityRoot, "entityRoot"),
            uiConfigs: this.createUIConfigs(),
            entityPrefabs: this.createEntityPrefabs(),
            networkChannelId: 1,
            networkRpcTimeout: 10000,
            networkCodec: new JsonNetworkCodec(),
            bundleResolver: this.createBundleResolver(),
            assetAddressResolver: this.createAssetAddressResolver(),
            uiGroupName: "UI",
            popupGroupName: "Popup",
            entityGroupName: "Entity"
        };
    }

    /**
     * 挂接框架内置管理器。
     * 项目可以在这里挂资源下载器、常驻音频节点、通用调试节点等。
     */
    protected bootstrapBuiltinManagers(): void {
        const builtinRoot = this.requireNode(this.builtinRoot, "builtinRoot");
        void builtinRoot;
    }

    /**
     * 挂接项目自定义管理器。
     * 项目可以在这里初始化 SDK、账号系统、支付、埋点等能力。
     */
    protected bootstrapCustomManagers(): void {
        const customRoot = this.requireNode(this.customRoot, "customRoot");
        void customRoot;
    }

    /**
     * 初始化游戏流程。
     * 例如注册 Procedure、切首场景、打开首个 UI、发起登录请求等。
     */
    protected initializeGameFlow(): void {
        const frameworkContext = this.requireContext();
        this.bindGlobalEvents(frameworkContext);
        this.preloadBootstrapAssets(frameworkContext);
        this.openInitialUI(frameworkContext);
        this.showInitialEntities(frameworkContext);
        this.connectNetwork(frameworkContext);
    }

    /**
     * 创建 UI 显示配置表。
     * @returns UI 注册表。
     */
    protected createUIConfigs(): UIShowConfigRegistry {
        return {
            1001: {
                bundleName: "ui",
                prefabPath: "main/main-ui"
            },
            2001: {
                bundleName: "ui",
                prefabPath: "popup/common-dialog"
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
            },
            npc_vendor: {
                bundleName: "entity",
                prefabPath: "npc/vendor"
            }
        };
    }

    /**
     * 创建 bundle 解析器。
     * @returns bundle 解析器。
     */
    protected createBundleResolver(): CocosBundleResolver | undefined {
        return (bundleName: string) => new Promise<AssetManager.Bundle>((resolve, reject) => {
            assetManager.loadBundle(bundleName, (error, bundle) => {
                if (error || !bundle) {
                    reject(error ?? new Error(`Failed to load bundle: ${bundleName}`));
                    return;
                }
                resolve(bundle);
            });
        });
    }

    /**
     * 创建资源地址解析器。
     * @returns 地址解析器。
     */
    protected createAssetAddressResolver(): CocosAssetAddressResolver | undefined {
        return new LogicalAssetAddressResolver((resolved) => ({
            ...resolved,
            bundleName: resolved.bundleName || "resources"
        }));
    }

    /**
     * 绑定全局事件。
     * 项目可以在这里统一接 UI、Entity、Network 的启动日志和错误处理。
     * @param frameworkContext 框架上下文。
     */
    protected bindGlobalEvents(frameworkContext: CocosFrameworkContext): void {
        frameworkContext.uiModule.openUICtrlFail.add((_sender, eventArgs) => {
            console.warn("UI 打开失败:", eventArgs?.errorMessage);
        });

        frameworkContext.entityModule.showEntityFailure.add((_sender, eventArgs) => {
            console.warn("实体显示失败:", eventArgs?.errorMessage);
        });

        frameworkContext.networkModule.networkErrorEvent.add((_sender, eventArgs) => {
            console.warn("网络异常:", eventArgs?.errorCode, eventArgs?.errorMsg);
        });
    }

    /**
     * 预加载启动阶段资源。
     * 项目可在这里提前准备首屏 UI、公共图集或配置包。
     * @param frameworkContext 框架上下文。
     */
    protected preloadBootstrapAssets(frameworkContext: CocosFrameworkContext): void {
        void frameworkContext.assetModule.loadBundleAsync("ui").catch((error: Error) => {
            console.warn("预加载 UI bundle 失败:", error.message);
        });
    }

    /**
     * 打开初始 UI。
     * @param frameworkContext 框架上下文。
     */
    protected openInitialUI(frameworkContext: CocosFrameworkContext): void {
        frameworkContext.uiModule.openUICtrl(1001, "UI", {
            source: "bootstrap"
        });
    }

    /**
     * 显示初始实体。
     * @param frameworkContext 框架上下文。
     */
    protected showInitialEntities(frameworkContext: CocosFrameworkContext): void {
        frameworkContext.entityModule.showEntity(1, "player_main", "Entity", 0, {
            spawnSource: "bootstrap"
        });
    }

    /**
     * 连接网络。
     * 如果项目暂时没有接宿主 socket，这里可以先保留为空实现。
     * @param frameworkContext 框架上下文。
     */
    protected connectNetwork(frameworkContext: CocosFrameworkContext): void {
        const channel = frameworkContext.networkModule.getNetChannel(1) as INetChannel | null;
        if (!channel) {
            return;
        }

        void channel.connect(this.getGatewayAddress(), this.getGatewayProtocols()).catch((error: Error) => {
            console.warn("网络连接失败:", error.message);
        });
    }

    /**
     * 获取网关地址。
     * @returns 网关地址。
     */
    protected getGatewayAddress(): string {
        return "ws://127.0.0.1:8080";
    }

    /**
     * 获取网关协议列表。
     * @returns 协议列表；没有可返回 `undefined`。
     */
    protected getGatewayProtocols(): string[] | undefined {
        return undefined;
    }

    /**
     * 获取有效节点。
     * @param node 节点实例。
     * @param fieldName 字段名。
     * @returns 有效节点。
     */
    private requireNode(node: Node | null, fieldName: string): Node {
        if (node == null) {
            throw new Error(`ProjectFrameworkLaunchExample 缺少必填节点: ${fieldName}.`);
        }
        return node;
    }

    /**
     * 获取已启动的框架上下文。
     * @returns 框架上下文。
     */
    private requireContext(): CocosFrameworkContext {
        if (this._context == null) {
            throw new Error("框架尚未完成启动，无法访问上下文。");
        }
        return this._context;
    }
}
