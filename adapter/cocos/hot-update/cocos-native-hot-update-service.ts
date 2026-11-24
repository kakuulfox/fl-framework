import { FLHotUpdateService } from "../../../src/hot-update/fl-hot-update-service";
import {
    CocosNativeHotUpdateOptions,
    CocosNativeHotUpdateService
} from "./cocos-hot-update-types";
import { CocosHotUpdateFileVersionStore } from "./cocos-hot-update-version-store";
import { CocosNativeHotUpdateBackend } from "./cocos-native-hot-update-backend";

export function createCocosNativeHotUpdateService(options: CocosNativeHotUpdateOptions): CocosNativeHotUpdateService {
    const versionStore = new CocosHotUpdateFileVersionStore(options);
    const backend = new CocosNativeHotUpdateBackend({
        ...options,
        versionStore
    });
    return new FLHotUpdateService({
        ...options,
        backend,
        versionStore
    });
}
