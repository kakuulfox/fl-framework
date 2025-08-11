/*
 * @Author: Feeling
 * @Date: 2025-08-11 23:00:45
 * @LastEditTime: 2025-08-11 23:32:15
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\mvvm-data-base.ts
 * @Description: mvvm数据基类，继承该类的数据将会被mvvm管理
*/

import { MVVM } from "./mvvm";

export abstract class MVVMDataBase {
    protected _mvvm: MVVM<this>;
    private unsubscribeCallbacks: (() => void)[] = [];
    constructor() {
        this._mvvm = new MVVM(this);
    }
    get mvvm() {
        return this._mvvm;
    }
    /**
     * 初始化数据
     */
    public initData() {
        // this._mvvm.initData();
    }
    /**
     * 清理数据
     */
    public clearData() {
        // this._mvvm.clearData();
    }

    public subscribe<T extends keyof this>(key: T, callback: (value: this[T]) => void) {
        this.unsubscribeCallbacks.push(this._mvvm.subscribe(key, callback));

    }

    public subscribeComputed<T extends keyof this>(fn: () => this[T], callback: (value: this[T]) => void) {
        this.unsubscribeCallbacks.push(this._mvvm.subscribeComputed(fn, callback));
    }

    destroy() {
        this.unsubscribeCallbacks.forEach(unsubscribe => unsubscribe());
        this._mvvm.destroy();
    }



}


//使用教程
// user-example.ts
import { createMVVM, observableArray } from './mvvm';

// 定义用户模型接口
interface UserModel {
    id: number;
    firstName: string;
    lastName: string;
    age: number;
    email: string;
    isActive: boolean;
    roles: string[];
    tasks: Array<{
        id: number;
        title: string;
        completed: boolean;
        dueDate: Date;
    }>;

    // 方法 - 不可订阅
    updateProfile: (firstName: string, lastName: string, age: number) => void;

    // 计算属性 - 不可订阅
    get fullName(): string;
}

// 创建用户模型
const userModel: UserModel = {
    id: 1,
    firstName: 'John',
    lastName: 'Doe',
    age: 30,
    email: 'john.doe@example.com',
    isActive: true,
    roles: observableArray(['user']),
    tasks: observableArray([
        { id: 1, title: 'Complete project', completed: false, dueDate: new Date('2023-12-31') },
        { id: 2, title: 'Write documentation', completed: true, dueDate: new Date('2023-11-15') }
    ]),

    // 方法实现
    updateProfile(firstName: string, lastName: string, age: number) {
        this.firstName = firstName;
        this.lastName = lastName;
        this.age = age;
    },

    // 计算属性实现
    get fullName() {
        return `${this.firstName} ${this.lastName}`;
    }
};

// 创建 MVVM 实例
const userMVVM = createMVVM<UserModel>(userModel, {
    shallow: true,      // 使用浅观察优化
    batchUpdates: true,  // 启用批量更新
    observeArrayElements: true // 启用数组元素观察
});

// 创建视图类
class UserView {
    private mvvm: MVVM<UserModel>;
    private unsubscribeCallbacks: (() => void)[] = [];

    constructor() {
        this.mvvm = userMVVM;

        // 正确订阅数据属性
        this.unsubscribeCallbacks.push(
            this.mvvm.subscribe('firstName', (newValue, oldValue) => {
                console.log(`First name changed from "${oldValue}" to "${newValue}"`);
                this.updateFirstNameDisplay(newValue);
            })
        );

        // 正确订阅数组元素
        this.unsubscribeCallbacks.push(
            this.mvvm.subscribeArrayElement('tasks', 0, (newTask, oldTask) => {
                if (newTask.completed !== oldTask.completed) {
                    console.log(`Task 1 completed status changed to: ${newTask.completed}`);
                    this.updateTaskStatusDisplay(0, newTask.completed);
                }
            })
        );

        // 尝试订阅计算属性 - 会抛出错误
        try {
            this.unsubscribeCallbacks.push(
                this.mvvm.subscribe('fullName', (newValue, oldValue) => {
                    console.log(`Full name changed from "${oldValue}" to "${newValue}"`);
                })
            );
        } catch (error) {
            console.error('Error subscribing to fullName:', error.message);
            // 正确做法：使用 subscribeComputed
            this.unsubscribeCallbacks.push(
                this.mvvm.subscribeComputed(
                    () => this.mvvm.model.fullName,
                    (newValue, oldValue) => {
                        console.log(`Full name changed from "${oldValue}" to "${newValue}"`);
                        this.updateFullNameDisplay(newValue);
                    }
                )
            );
        }

        // 尝试订阅方法 - 会抛出错误
        try {
            this.unsubscribeCallbacks.push(
                this.mvvm.subscribe('updateProfile', () => {
                    console.log('updateProfile method called');
                })
            );
        } catch (error) {
            console.error('Error subscribing to updateProfile:', error.message);
        }
    }

    updateUserInfo(firstName: string, lastName: string, age: number) {
        // 调用模型方法更新数据
        this.mvvm.model.updateProfile(firstName, lastName, age);
    }

    toggleActive() {
        this.mvvm.updateModel({ isActive: !this.mvvm.model.isActive });
    }

    toggleTaskCompletion(taskIndex: number) {
        const tasks = [...this.mvvm.model.tasks];
        tasks[taskIndex] = {
            ...tasks[taskIndex],
            completed: !tasks[taskIndex].completed
        };
        this.mvvm.updateModel({ tasks });
    }

    private updateFirstNameDisplay(value: string) {
        // 更新 UI 中显示名字的部分
        console.log('Updating first name display:', value);
    }

    private updateTaskStatusDisplay(taskIndex: number, completed: boolean) {
        // 更新 UI 中任务状态显示
        console.log(`Updating task ${taskIndex} status display:`, completed);
    }

    private updateFullNameDisplay(value: string) {
        // 更新 UI 中显示全名的部分
        console.log('Updating full name display:', value);
    }

    destroy() {
        // 取消所有订阅
        this.unsubscribeCallbacks.forEach(unsubscribe => unsubscribe());
        this.unsubscribeCallbacks = [];
    }
}

// 使用视图
const userView = new UserView();

// 测试操作
userView.updateUserInfo('Jane', 'Smith', 25); // 调用方法更新数据
userView.toggleTaskCompletion(0); // 切换第一个任务的完成状态

//正确的计算属性订阅方式
// 错误方式（会抛出异常）
// mvvm.subscribe('fullName', callback);

// 正确方式
// mvvm.subscribeComputed(
//     () => mvvm.model.fullName,
//     callback
// );