import {
    Entity,
    FLFrameworkLaunch,
    UnityAssetHelper,
    UnityEntityHelper,
    UnityUICtrlHelper,
    asset,
    net,
    objectPool,
    ui,
    unityAdapter,
    type UnityAssetBridge,
    type UnityAssetAddressResolver,
    type UnityEntityHandle,
    type UnityEntityPrefabRegistry,
    type UnityResolvedAssetAddress,
    type UnityUIHandle,
    type UnityUIShowConfigRegistry
} from "./vendor/fl-framework";

declare const CS: any;

type UnityTsBehaviour = any;
type UnityTransform = any;
type UnityGameObject = any;

/**
 * Unity 示例工程里的最小框架上下文。
 * 这里主要用于调试时确认各模块已经完成启动绑定。
 */
interface UnityExampleFrameworkContext {
    /** 资源模块实例。 */
    assetModule: asset.FLAssetModule;
    /** 对象池模块实例。 */
    objectPoolModule: objectPool.FLObjectPoolModule;
    /** UI 模块实例。 */
    uiModule: ui.UIModule;
    /** 实体模块实例。 */
    entityModule: Entity.EntityModule;
    /** 网络模块实例。 */
    networkModule: net.NetworkModule;
    /** 资源辅助器实例。 */
    assetHelper: UnityAssetHelper;
    /** UI 辅助器实例。 */
    uiCtrlHelper: UnityUICtrlHelper;
    /** 实体辅助器实例。 */
    entityHelper: UnityEntityHelper;
}

/**
 * 当前示例还没有接入真实 UI 配置表。
 * 后续可直接替换成项目自己的注册表。
 */
const DEMO_UI_CONFIGS: UnityUIShowConfigRegistry = {};

/**
 * 当前示例还没有接入真实实体配置表。
 * 后续可直接替换成项目自己的注册表。
 */
const DEMO_ENTITY_PREFABS: UnityEntityPrefabRegistry = {};

let frameworkContext: UnityExampleFrameworkContext | null = null;
let hasShutdown = false;

/**
 * Unity 示例使用的 Resources 地址解析器。
 * 规则如下：
 * - `bundleName` 为空或为 `resources` 时，直接使用 `assetName`
 * - 其它情况统一拼成 `bundleName/assetName`
 */
class UnityExampleResourcesAddressResolver implements UnityAssetAddressResolver {
    /**
     * 解析 Unity 示例里的逻辑资源地址。
     * @param request 框架侧统一资源请求。
     * @returns Resources 可直接使用的地址结果。
     */
    resolve(request: { bundleName: string; assetName: string; operation: "asset" | "prefab" | "bundle" }): UnityResolvedAssetAddress {
        const sourceBundleName = (request.bundleName || "").trim();
        const packageName = sourceBundleName || "resources";
        const assetPath = sanitizeAssetPath(request.assetName || packageName);
        const addressKey = packageName === "resources" ? assetPath : `${packageName}/${assetPath}`;
        return {
            packageName,
            assetPath,
            logicalAddress: `${packageName}/${assetPath}`,
            cacheKey: `${packageName}_${assetPath}`,
            sourceBundleName: request.bundleName,
            sourceAssetName: request.assetName,
            operation: request.operation,
            addressKey
        };
    }
}

/**
 * Unity 示例的 `Resources` 资源桥接实现。
 * 当前用于验证 `fl-framework` 的统一资源语义已经能落到 Unity 真实加载调用。
 */
class UnityExampleResourcesAssetBridge implements UnityAssetBridge {
    /**
     * 加载普通资源。
     * @param address 统一资源地址。
     * @param assetType 资源类型。
     * @returns Resources 中加载出的资源对象。
     */
    async loadAsset<T>(address: UnityResolvedAssetAddress, assetType: new (...args: any[]) => T): Promise<T> {
        return this.loadResources<T>(address.addressKey, assetType, "asset");
    }

    /**
     * 加载预制体。
     * @param address 统一资源地址。
     * @returns Resources 中加载出的预制体对象。
     */
    async loadPrefab(address: UnityResolvedAssetAddress): Promise<Object> {
        return this.loadResources<Object>(address.addressKey, null, "prefab");
    }

    /**
     * 加载资源包。
     * @param address 统一资源地址。
     * @returns 当前示例里的逻辑 bundle 信息。
     */
    async loadBundle<T>(address: UnityResolvedAssetAddress): Promise<T> {
        return {
            packageName: address.packageName,
            addressKey: address.addressKey
        } as T;
    }

    /**
     * 加载远程资源。
     * @param url 远程资源地址。
     * @returns 永远抛出未实现错误。
     */
    async loadRemote<T>(url: string): Promise<T> {
        throw new Error(`[UnityExample] 未实现远程资源加载: ${url}`);
    }

    /**
     * 调用 Unity `Resources.Load` 执行真实资源加载。
     * @param addressKey Resources 资源键。
     * @param assetType 目标资源类型。
     * @param operation 当前资源操作类型。
     * @returns 加载出的资源对象。
     */
    private async loadResources<T>(
        addressKey: string,
        assetType: (new (...args: any[]) => T) | null,
        operation: "asset" | "prefab"
    ): Promise<T> {
        const asset = assetType != null
            ? CS.UnityEngine.Resources.Load(addressKey, puerts.$typeof(assetType))
            : CS.UnityEngine.Resources.Load(addressKey);

        if (asset == null) {
            throw new Error(`[UnityExample] Resources ${operation} not found: ${addressKey}`);
        }

        return asset as T;
    }
}

/**
 * 场景入口。
 * 保持与 `TSBehaviour` 原始委托签名一致。
 * @param bindTo 当前绑定的 Unity 行为组件。
 */
export function init(bindTo: UnityTsBehaviour): void {
    if (frameworkContext == null) {
        hasShutdown = false;
        frameworkContext = bootstrapUnityExampleFramework(bindTo);
        console.info("[UnityExample] fl-framework bootstrap complete.");
    }

    bindTo.JsStart = () => {
        console.info("[UnityExample] framework driver start.");
    };

    bindTo.JsUpdate = () => {
        const deltaTime = CS.UnityEngine.Time.deltaTime;
        FLFrameworkLaunch.update(deltaTime, deltaTime);
    };

    bindTo.JsOnDestroy = () => {
        shutdownUnityExampleFramework();
    };
}

/**
 * 启动 Unity 示例里的 `fl-framework`。
 * @param bindTo 当前绑定组件。
 * @returns 启动后的框架上下文。
 */
function bootstrapUnityExampleFramework(bindTo: UnityTsBehaviour): UnityExampleFrameworkContext {
    const uiRoot = ensureChildGameObject(bindTo.transform, "FL.UIRoot");
    const popupRoot = ensureChildGameObject(uiRoot.transform, "FL.PopupRoot");
    const entityRoot = ensureChildGameObject(bindTo.transform, "FL.EntityRoot");

    const assetHelper = new unityAdapter.UnityAssetHelper({
        bridge: new UnityExampleResourcesAssetBridge(),
        addressResolver: new UnityExampleResourcesAddressResolver()
    });
    const uiCtrlHelper = new unityAdapter.UnityUICtrlHelper(DEMO_UI_CONFIGS, () => createHandle("FL.UIInstance"));
    const entityHelper = new unityAdapter.UnityEntityHelper(DEMO_ENTITY_PREFABS, () => createHandle("FL.EntityInstance"));

    unityAdapter.bindUnityFrameworkAdapters({
        assetHelper,
        uiCtrlHelper,
        entityHelper
    });

    const assetModule = FLFrameworkLaunch.getModule(asset.FLAssetModule);
    const objectPoolModule = FLFrameworkLaunch.getModule(objectPool.FLObjectPoolModule);
    const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
    const entityModule = FLFrameworkLaunch.getModule(Entity.EntityModule);
    const networkModule = FLFrameworkLaunch.getModule(net.NetworkModule);

    ensureUIGroup(uiModule, "UI", new unityAdapter.UnityUIGroupHelper(uiRoot), 0);
    ensureUIGroup(uiModule, "Popup", new unityAdapter.UnityUIGroupHelper(popupRoot), 100);
    ensureEntityGroup(entityModule, "Entity", new unityAdapter.UnityEntityGroupHelper(entityRoot));

    void runAssetSmokeTest(assetModule);

    return {
        assetModule,
        objectPoolModule,
        uiModule,
        entityModule,
        networkModule,
        assetHelper,
        uiCtrlHelper,
        entityHelper
    };
}

/**
 * 运行一次资源桥接自检。
 * 当前示例使用 `Assets/Resources/BillingMode.json` 作为首个 Resources 样本。
 * @param assetModule 资源模块实例。
 */
async function runAssetSmokeTest(assetModule: asset.FLAssetModule): Promise<void> {
    try {
        const handle = await assetModule.loadAssetAsync(
            "",
            "BillingMode",
            puerts.$typeof(CS.UnityEngine.TextAsset)
        );

        if (!handle.isSucceed || handle.asset == null) {
            console.error("[UnityExample] asset smoke test failed.", handle.error);
            return;
        }

        const textAsset = handle.asset as any;
        console.info("[UnityExample] asset smoke test loaded BillingMode.json:", textAsset.text);
    } catch (error) {
        console.error("[UnityExample] asset smoke test threw error.", error);
    }
}

/**
 * 关闭 Unity 示例里的 `fl-framework`。
 */
function shutdownUnityExampleFramework(): void {
    if (hasShutdown) {
        return;
    }

    hasShutdown = true;
    FLFrameworkLaunch.shutdown();
    frameworkContext = null;
    console.info("[UnityExample] fl-framework shutdown complete.");
}

/**
 * 确保指定名称的子节点存在。
 * @param parent 父级 Transform。
 * @param name 子节点名称。
 * @returns 已存在或新创建的 GameObject。
 */
function ensureChildGameObject(
    parent: UnityTransform,
    name: string
): UnityGameObject {
    const exists = parent.Find(name);
    if (exists != null) {
        return exists.gameObject;
    }

    const gameObject = new CS.UnityEngine.GameObject(name);
    gameObject.transform.SetParent(parent, false);
    return gameObject;
}

/**
 * 创建 Unity 示例里使用的最小句柄对象。
 * @param name 新建节点名称。
 * @returns 同时兼容 UI / Entity 的句柄实现。
 */
function createHandle(name: string): UnityUIHandle & UnityEntityHandle {
    const gameObject = new CS.UnityEngine.GameObject(name);

    return {
        /**
         * 设置节点激活状态。
         * @param active 是否激活。
         */
        setActive(active: boolean): void {
            gameObject.SetActive(active);
        },
        /**
         * 从父节点移除。
         */
        removeFromParent(): void {
            gameObject.transform.SetParent(null as unknown as UnityTransform);
        },
        /**
         * 设置父节点。
         * @param parent 父节点对象。
         */
        setParent(parent: Object | null): void {
            if (parent == null) {
                gameObject.transform.SetParent(null as unknown as UnityTransform);
                return;
            }

            const parentGameObject = parent as UnityGameObject;
            gameObject.transform.SetParent(parentGameObject.transform, false);
        },
        /**
         * 设置排序深度。
         * 当前示例还未接入真实 Canvas / Sorting 逻辑，因此只保留接口。
         * @param depth 排序深度。
         */
        setDepth(depth: number): void {
            void depth;
        }
    };
}

/**
 * 确保 UI 分组存在。
 * @param uiModule UI 模块实例。
 * @param groupName 分组名称。
 * @param groupHelper 分组帮助器。
 * @param depth 分组深度。
 */
function ensureUIGroup(
    uiModule: ui.UIModule,
    groupName: string,
    groupHelper: ui.IUIGroupHelper,
    depth: number
): void {
    if (!uiModule.hasUIGroup(groupName)) {
        uiModule.addUIGroup(groupName, groupHelper, depth);
    }
}

/**
 * 确保实体分组存在。
 * @param entityModule 实体模块实例。
 * @param groupName 分组名称。
 * @param groupHelper 分组帮助器。
 */
function ensureEntityGroup(
    entityModule: Entity.EntityModule,
    groupName: string,
    groupHelper: Entity.IEntityGroupHelper
): void {
    if (!entityModule.hasEntityGroup(groupName)) {
        entityModule.addEntityGroup(groupName, 60, 64, 120, 0, groupHelper);
    }
}

/**
 * 统一清洗资源路径，避免 Unity `Resources.Load` 收到反斜杠。
 * @param assetPath 逻辑资源路径。
 * @returns 适配 Unity 的资源路径。
 */
function sanitizeAssetPath(assetPath: string): string {
    return assetPath.trim().replace(/\\/g, "/");
}
