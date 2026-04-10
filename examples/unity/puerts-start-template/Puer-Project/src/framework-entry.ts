import {
    Entity,
    UnityAssetHelper,
    UnityEntityHelper,
    UnityFrameworkContext,
    UnityFrameworkDriver,
    UnityUICtrlHelper,
    asset,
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
declare const puerts: any;

type UnityTsBehaviour = any;
type UnityTransform = any;
type UnityGameObject = any;

/**
 * Unity 示例工程的框架上下文。
 * 用于保存驱动器、模块实例和示例桥接对象，方便场景生命周期内复用。
 */
interface UnityExampleFrameworkContext {
    /** Unity 框架生命周期驱动器。 */
    driver: UnityFrameworkDriver;
    /** bootstrap 后返回的模块上下文。 */
    framework: UnityFrameworkContext;
    /** 资源辅助器实例。 */
    assetHelper: UnityAssetHelper;
    /** UI 控制器辅助器实例。 */
    uiCtrlHelper: UnityUICtrlHelper;
    /** 实体辅助器实例。 */
    entityHelper: UnityEntityHelper;
}

/**
 * 当前示例还没有接入真实 UI 配置表。
 * 后续可以直接替换为项目自己的 UI 注册表。
 */
const DEMO_UI_CONFIGS: UnityUIShowConfigRegistry = {};

/**
 * 当前示例还没有接入真实实体配置表。
 * 后续可以直接替换为项目自己的实体预制体注册表。
 */
const DEMO_ENTITY_PREFABS: UnityEntityPrefabRegistry = {};

let frameworkContext: UnityExampleFrameworkContext | null = null;
let hasShutdown = false;

/**
 * Unity 示例使用的 Resources 地址解析器。
 * 统一把框架侧的 `bundleName + assetName` 映射到 Unity `Resources.Load` 可消费的地址。
 */
class UnityExampleResourcesAddressResolver implements UnityAssetAddressResolver {
    /**
     * 解析 Unity 示例中的逻辑资源地址。
     * @param request 框架统一资源请求参数。
     * @returns 适配 Unity Resources 的解析结果。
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
 * Unity 示例中的 Resources 资源桥接实现。
 * 当前主要用于验证框架统一资源语义已经成功落到 Unity `Resources.Load` 调用。
 */
class UnityExampleResourcesAssetBridge implements UnityAssetBridge {
    /**
     * 加载普通资源。
     * @param address 统一资源地址。
     * @param assetType 目标资源类型。
     * @returns Unity Resources 加载得到的资源对象。
     */
    async loadAsset<T>(address: UnityResolvedAssetAddress, assetType: new (...args: any[]) => T): Promise<T> {
        return this.loadResources<T>(address.addressKey, assetType, "asset");
    }

    /**
     * 加载预制体资源。
     * @param address 统一资源地址。
     * @returns Unity Resources 加载得到的预制体对象。
     */
    async loadPrefab(address: UnityResolvedAssetAddress): Promise<Object> {
        return this.loadResources<Object>(address.addressKey, null, "prefab");
    }

    /**
     * 加载逻辑 bundle。
     * 当前示例里仅返回一个最小 bundle 描述对象，用于验证统一资源语义链路。
     * @param address 统一资源地址。
     * @returns 示例 bundle 描述对象。
     */
    async loadBundle<T>(address: UnityResolvedAssetAddress): Promise<T> {
        return {
            packageName: address.packageName,
            addressKey: address.addressKey
        } as T;
    }

    /**
     * 加载远程资源。
     * 当前示例还没有接入远程加载能力，因此明确抛出未实现错误。
     * @param url 远程资源地址。
     * @returns 永远不会返回结果。
     */
    async loadRemote<T>(url: string): Promise<T> {
        throw new Error(`[UnityExample] 未实现远程资源加载: ${url}`);
    }

    /**
     * 调用 Unity `Resources.Load` 执行真实资源加载。
     * @param addressKey Resources 资源键。
     * @param assetType 目标资源类型。
     * @param operation 当前资源操作类型。
     * @returns 加载得到的资源对象。
     */
    private async loadResources<T>(
        addressKey: string,
        assetType: (new (...args: any[]) => T) | null,
        operation: "asset" | "prefab"
    ): Promise<T> {
        const unityAssetType = this.resolveUnityAssetType(assetType);
        const loadedAsset = assetType != null
            ? CS.UnityEngine.Resources.Load(addressKey, unityAssetType)
            : CS.UnityEngine.Resources.Load(addressKey);

        if (loadedAsset == null) {
            throw new Error(`[UnityExample] Resources ${operation} not found: ${addressKey}`);
        }

        return loadedAsset as T;
    }

    /**
     * 把示例侧传入的资源类型统一转换成 Unity `System.Type`。
     * 兼容直接传 `CS.UnityEngine.TextAsset`，也兼容误传 `puerts.$typeof(...)` 的情况。
     * @param assetType 示例侧传入的资源类型。
     * @returns Unity 可识别的类型对象。
     */
    private resolveUnityAssetType<T>(assetType: (new (...args: any[]) => T) | null): any {
        if (assetType == null) {
            return null;
        }

        const resolvedType = typeof puerts?.$typeof === "function"
            ? puerts.$typeof(assetType)
            : null;

        return resolvedType ?? assetType;
    }
}

/**
 * Unity 场景入口。
 * 保持与 `TSBehaviour` 约定的初始化签名一致。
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
        if (frameworkContext == null) {
            return;
        }

        const deltaTime = CS.UnityEngine.Time.deltaTime;
        frameworkContext.driver.update(deltaTime, deltaTime);
    };

    bindTo.JsOnDestroy = () => {
        shutdownUnityExampleFramework();
    };
}

/**
 * 启动 Unity 示例中的 `fl-framework`。
 * 这里统一走 `UnityFrameworkDriver + bootstrapUnityFramework`，与当前适配器推荐接入方式保持一致。
 * @param bindTo 当前绑定组件。
 * @returns 启动后的示例框架上下文。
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
    const driver = new UnityFrameworkDriver();

    const framework = driver.bootstrap({
        assetHelper,
        uiCtrlHelper,
        entityHelper,
        uiGroupHelper: new unityAdapter.UnityUIGroupHelper(uiRoot),
        popupGroupHelper: new unityAdapter.UnityUIGroupHelper(popupRoot),
        entityGroupHelper: new unityAdapter.UnityEntityGroupHelper(entityRoot)
    });

    void runAssetSmokeTest(framework.assetModule);

    return {
        driver,
        framework,
        assetHelper,
        uiCtrlHelper,
        entityHelper
    };
}

/**
 * 运行一次资源桥接自检。
 * 当前示例使用 `Assets/Resources/BillingMode.json` 作为第一个 Resources 样本。
 * @param assetModule 资源模块实例。
 */
async function runAssetSmokeTest(assetModule: asset.FLAssetModule): Promise<void> {
    try {
        const handle = await assetModule.loadAssetAsync(
            "",
            "BillingMode",
            CS.UnityEngine.TextAsset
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
 * 关闭 Unity 示例中的 `fl-framework`。
 */
function shutdownUnityExampleFramework(): void {
    if (hasShutdown) {
        return;
    }

    hasShutdown = true;

    try {
        frameworkContext?.driver.shutdown();
    } finally {
        frameworkContext = null;
    }

    console.info("[UnityExample] fl-framework shutdown complete.");
}

/**
 * 确保指定名称的子节点存在。
 * @param parent 父级 Transform。
 * @param name 子节点名称。
 * @returns 已存在或新建的 GameObject。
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
 * @returns 同时兼容 UI 与 Entity 的句柄实现。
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
         * 当前示例还没有接入真实 Canvas 或 Sorting 逻辑，因此这里只保留接口。
         * @param depth 排序深度值。
         */
        setDepth(depth: number): void {
            void depth;
        }
    };
}

/**
 * 统一清洗资源路径，避免 Unity `Resources.Load` 收到反斜杠。
 * @param assetPath 逻辑资源路径。
 * @returns 适配 Unity 的资源路径。
 */
function sanitizeAssetPath(assetPath: string): string {
    return assetPath.trim().replace(/\\/g, "/");
}
