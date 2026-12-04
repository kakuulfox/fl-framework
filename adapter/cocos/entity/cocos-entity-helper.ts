import { instantiate, js, Node, Prefab } from "cc";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { Entity } from "../../../src/fl-framework-core";
import { CocosEntity } from "./cocos-entity";

/**
 * Cocos 实体预制体注册配置。
 */
export interface EntityPrefabConfig extends Entity.IEntityPrefabLoadConfig {
    /**
     * 预制体实例默认挂载的实体组件类型，或已注册的 ccclass 名称。
     */
    component?: typeof CocosEntity | string;

    /**
     * 自定义实体创建工厂。
     * @param node 预制体实例节点。
     * @param entityGroup 目标实体分组。
     * @param userData 打开实体时传入的业务参数。
     * @returns 返回业务自定义实体实例。
     */
    entityFactory?: (node: Node, entityGroup: Entity.IEntityGroup, userData: Object) => Entity.IEntity;
}

export type EntityPrefabRegistry = Record<string, EntityPrefabConfig>;

export class CocosEntityHelper implements Entity.IEntityHelper {
    constructor(private readonly _registry: EntityPrefabRegistry) {
    }

    instantiateEntity(entityAsset: Object): Object {
        return instantiate(entityAsset as Prefab);
    }

    createEntity(entityInstance: Object, entityGroup: Entity.IEntityGroup, userData: Object, context?: Entity.IEntityCreateContext): Entity.IEntity {
        const node = entityInstance as Node;
        const config = this.resolveConfig(context);
        const entity = config?.entityFactory?.(node, entityGroup, userData)
            ?? this.resolveEntityComponent(node, this.resolveConfiguredComponentType(config?.component));
        if (entity instanceof CocosEntity) {
            entity.setRuntimeBundleName(context?.bundleName ?? config?.bundleName ?? null);
        }

        node.setParent((entityGroup.helper as { root?: Node }).root ?? null);
        return entity;
    }

    releaseEntity(entityAsset: Object, entityInstance: Object): void {
        void entityAsset;
        const node = entityInstance as Node | null;
        if (!node) {
            return;
        }

        node.destroy();
    }

    getConfigByAssetName(assetName: string): EntityPrefabConfig {
        const config = this._registry[assetName];
        if (!config) {
            throw new FlFrameworkException(`Missing entity prefab config for ${assetName}.`);
        }

        return config;
    }

    private resolveConfig(context?: Entity.IEntityCreateContext): EntityPrefabConfig | null {
        if (!context) {
            return null;
        }

        return this._registry[context.entityAssetName] ?? null;
    }

    /**
     * 将配置中的组件声明解析为实体组件构造器。
     * @param component 组件构造器或 ccclass 名称。
     * @returns 可用于 `getComponent/addComponent` 的实体类型。
     */
    private resolveConfiguredComponentType(component?: typeof CocosEntity | string): typeof CocosEntity | undefined {
        if (!component) {
            return undefined;
        }

        if (typeof component !== "string") {
            return component;
        }

        const resolvedType = js.getClassByName(component) as typeof CocosEntity | undefined;
        if (!resolvedType) {
            throw new FlFrameworkException(`Missing Cocos entity class "${component}". Ensure the script is loaded and decorated with @ccclass.`);
        }

        if (resolvedType !== CocosEntity && !(resolvedType.prototype instanceof CocosEntity)) {
            throw new FlFrameworkException(`Cocos entity class "${component}" must extend CocosEntity.`);
        }

        return resolvedType;
    }

    private resolveEntityComponent(node: Node, componentType?: typeof CocosEntity): Entity.IEntity {
        if (componentType) {
            return node.getComponent(componentType) ?? node.addComponent(componentType);
        }

        return node.getComponent(CocosEntity) ?? node.addComponent(CocosEntity);
    }
}
