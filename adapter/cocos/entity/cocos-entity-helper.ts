import { instantiate, Node, Prefab } from "cc";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { Entity } from "../../../src/fl-framework-core";
import { CocosEntity } from "./cocos-entity";

/**
 * Cocos 实体预制体注册配置。
 */
export interface EntityPrefabConfig extends Entity.IEntityPrefabLoadConfig {
    /**
     * 预制体实例默认挂载的实体组件类型。
     */
    component?: typeof CocosEntity;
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
            ?? this.resolveEntityComponent(node, config?.component);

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

    private resolveEntityComponent(node: Node, componentType?: typeof CocosEntity): Entity.IEntity {
        if (componentType) {
            return node.getComponent(componentType) ?? node.addComponent(componentType);
        }

        return node.getComponent(CocosEntity) ?? node.addComponent(CocosEntity);
    }
}