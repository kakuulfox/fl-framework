import { FLHotUpdateService } from "../../../src/hot-update/fl-hot-update-service";
import {
    CocosJsHotUpdateOptions,
    CocosJsHotUpdateService
} from "./cocos-hot-update-types";
import { CocosHotUpdateFileVersionStore } from "./cocos-hot-update-version-store";
import { CocosJsHotUpdateBackend } from "./cocos-js-hot-update-backend";

export function createCocosJsHotUpdateService(options: CocosJsHotUpdateOptions): CocosJsHotUpdateService {
    const versionStore = new CocosHotUpdateFileVersionStore(options);
    const backend = new CocosJsHotUpdateBackend({
        ...options,
        versionStore
    });
    return new FLHotUpdateService({
        ...options,
        backend,
        versionStore
    });
}
