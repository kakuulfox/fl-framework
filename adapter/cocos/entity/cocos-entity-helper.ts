import { instantiate, Node, Prefab } from "cc";
import { Entity } from "../../../src/fl-framework-core";
import { CocosEntity } from "./cocos-entity";

export interface EntityPrefabConfig extends Entity.IEntityPrefabLoadConfig {
    component?: typeof CocosEntity;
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
            throw new Error(`Missing entity prefab config for ${assetName}.`);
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
