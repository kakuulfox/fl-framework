
import { FLAsyncTaskQueue, FLAsyncTaskExecuteMode, FLAsyncTaskData } from "../../../src/fl-framework";
export function startTestAsyncTask() {
    const loader = new ResourceLoader();

    // 创建取消令牌
    const token = loader.loadingQueue.createCancellationToken();

    // 加载优先级资源
    loader.loadResource("mainTexture", "textures/main.png", 100);
    loader.loadResource("mainModel", "models/main.model", 90);

    // 加载普通资源（低优先级）
    loader.loadResource("background", "textures/background.png", 50);
    loader.loadResource("soundEffect", "audio/effect.mp3", 40);

    // 加载资源组
    loader.loadResourceGroup("UIResources", [
        { name: "button", url: "ui/button.png", priority: 80 },
        { name: "panel", url: "ui/panel.png", priority: 70 },
        { name: "font", url: "fonts/main.ttf", priority: 85 }
    ]);

    // 开始加载并监听进度
    loader.startLoading((progress) => {
        console.log(`Loading progress: ${Math.round(progress * 100)}%`);
        // 更新UI进度条
    }).then(success => {
        console.log(`Resource loading ${success ? 'completed successfully' : 'failed'}`);
        if (success) {
            // 处理加载完成的资源
        }
    });

    // 需要时可以取消加载
    // token.cancel();
}

// 创建资源加载队列管理器
class ResourceLoader {
    public loadingQueue: FLAsyncTaskQueue;

    constructor() {
        this.loadingQueue = FLAsyncTaskQueue.create("ResourceLoader", FLAsyncTaskExecuteMode.PARALLEL);
        this.loadingQueue.maxConcurrentTasks = 5; // 限制同时加载的资源数量
        this.loadingQueue.openLog = true; // 开启日志便于调试
    }

    /**
     * 加载单个资源
     */
    loadResource(name: string, url: string, priority: number = 0): FLAsyncTaskData {
        const task = FLAsyncTaskData.create(name, async (task, progress) => {
            try {
                // 更新初始进度
                progress(0);

                // 模拟资源加载过程（实际项目中替换为真实的资源加载API）
                const resource = await this._loadResourceInternal(url, (loaded, total) => {
                    // 更新进度回调
                    progress(loaded / total);
                });

                // 保存加载的资源
                task.outputData = resource;
                progress(1);
                return true;
            } catch (error) {
                console.error(`Failed to load resource: ${url}`, error);
                return false;
            }
        }, 1);

        // 设置任务属性
        task.priority = priority;
        task.timeout = 10; // 10秒超时
        task.retryCount = 2; // 失败后重试2次
        task.retryDelay = 3; // 重试间隔3秒

        this.loadingQueue.append(name, task.runner, task.weight, 0, priority);
        return task;
    }

    /**
     * 批量加载资源组
     */
    loadResourceGroup(groupName: string, resources: Array<{ name: string, url: string, priority: number }>): FLAsyncTaskQueue {
        const groupQueue = FLAsyncTaskQueue.create(groupName, FLAsyncTaskExecuteMode.PARALLEL);

        resources.forEach(resource => {
            groupQueue.append(
                resource.name,
                async (task, progress) => {
                    try {
                        progress(0);
                        const loadedResource = await this._loadResourceInternal(resource.url, (loaded, total) => {
                            progress(loaded / total);
                        });
                        task.outputData = loadedResource;
                        progress(1);
                        return true;
                    } catch (error) {
                        console.error(`Failed to load resource: ${resource.url}`, error);
                        return false;
                    }
                },
                1,
                0,
                resource.priority
            );
        });

        this.loadingQueue.appendQueue(groupQueue);
        return groupQueue;
    }

    /**
     * 开始加载
     */
    startLoading(onProgress?: (progress: number) => void): Promise<boolean> {
        return this.loadingQueue.run(onProgress);
    }

    /**
     * 取消加载
     */
    cancelLoading(): void {
        this.loadingQueue.cancel();
    }

    /**
     * 内部加载资源的实际实现
     */
    private async _loadResourceInternal(url: string, onProgress?: (loaded: number, total: number) => void): Promise<any> {
        // 这里应该是实际的资源加载实现
        // 例如使用 Cocos Creator 的资源加载API
        // 这里只是一个模拟实现
        return new Promise((resolve, reject) => {
            // 模拟网络请求
            setTimeout(() => {
                resolve({ url, loaded: true, timestamp: Date.now() });
            }, 1000 + Math.random() * 2000);
        });
    }


}
