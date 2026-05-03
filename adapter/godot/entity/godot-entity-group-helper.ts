import * as fl from "../../../src/fl-framework-core";

/** Godot entity group host-root mapping. */
export type GodotEntityGroupRootMap = Record<string, Object>;

/**
 * Exposes Godot host roots to framework entity groups.
 */
export class GodotEntityGroupHelper implements fl.Entity.IEntityGroupHelper {
    constructor(
        public readonly hostRoot?: Object,
        public readonly hostRoots: GodotEntityGroupRootMap = {}
    ) {
    }

    /**
     * Resolves a host root by logical entity group name.
     * @param groupName Entity group name.
     * @returns The group-specific root, or the default root when no mapping exists.
     */
    getHostRoot(groupName?: string): Object | undefined {
        if (!groupName) {
            return this.hostRoot;
        }

        return this.hostRoots[groupName] ?? this.hostRoot;
    }
}
