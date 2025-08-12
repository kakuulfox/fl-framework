/*
 * @Author: Feeling
 * @Date: 2025-08-11 23:00:45
 * @LastEditTime: 2025-08-12 23:39:39
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\mvvm-data-base.ts
 * @Description: mvvm数据基类，继承该类的数据将会被mvvm管理
*/

import { filter } from "lodash";
import { MVVM, MVVMConfig, TrackedProperties } from "./mvvm";

export abstract class MVVMDataBase {
    protected _mvvm: MVVM<this, TrackedProperties<this, MVVMConfig<this>>>

    private unsubscribeCallbacks: (() => void)[] = [];
    constructor() {
        // const mvvm = createMVVM(this, this.createMVVMConfig());
        // this._mvvm = mvvm;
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

export class testData extends MVVMDataBase {
    public name: string = 'test';
    public age: number = 18;
    public list: string[] = observableArray(['1', '2', '3']);
    public obj: { [key: string]: string } = {
        name: 'test',
        age: '18'
    }
    protected _mvvm1: MVVM<testData, TrackedProperties<testData, MVVMConfig<testData>>>;

    constructor() {
        super();
        const mvvm = createMVVM(this as testData, {
            optimizePropertyTracking: true,
            pickProperties: (model: testData) => {
                return {
                    name: model.name,
                    age: model.age,
                    list: model.list,
                    obj: model.obj,
                }
            },
            filterProperty: (key: keyof testData, value: this[keyof testData]) => {
                return key !== 'list' && key !== 'obj';
            }
        });
        this._mvvm1 = mvvm;


    }

    createMVVMConfig(): MVVMConfig<testData> {
        return {
            optimizePropertyTracking: true,
            pickProperties: (model: testData) => {
                return {
                    name: model.name,
                    age: model.age,
                    list: model.list,
                    obj: model.obj,
                }
            },
            filterProperty: (key: keyof testData, value: this[keyof testData]) => {
                return key !== 'list' && key !== 'obj';
            }
        }
    }

    test() {
        // this._mvvm.subscribe('')
    }

}

export class testModel {
    public user: testData = new testData();
    constructor() {
        const mvvm = createMVVM(this.user, {
            optimizePropertyTracking: true,
            pickProperties: (model: testData) => {
                return {
                    name: model.name,
                    age: model.age,
                    list: model.list,
                    obj: model.obj,

                };
            },
            filterProperty: (key: keyof testData, value: testData[keyof testData]) => {
                return key !== 'obj' && key !== 'obj';
            }

        });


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
    ])
};

let a = {
    optimizePropertyTracking: true,
    pickProperties: (model: UserModel) => {
        // 现在 model 参数具有完整的 UserModel 类型
        console.log(model.email); // 可以访问所有属性
        return {
            firstName: model.firstName,
            lastName: model.lastName,
            // age: model.age,
            isActive: model.isActive,
            tasks: model.tasks
        };
    },
    batchUpdates: true,
    observeArrayElements: true,

}

// 创建 MVVM 实例，只追踪部分属性
const userMVVM = createMVVM(userModel, a);

// 正确订阅追踪属性
userMVVM.subscribe('firstName', (newValue, oldValue) => {
    console.log(`First name changed from "${oldValue}" to "${newValue}"`);
});

// 正确订阅数组元素
userMVVM.subscribeArrayElement('tasks', 0, (newTask, oldTask) => {
    if (newTask.completed !== oldTask.completed) {
        console.log('Task completion status changed');
    }
});

// 尝试订阅未被追踪的属性 - 在编辑器中报错

userMVVM.subscribe('age', (newEmail) => {
    console.log('Email changed:', newEmail);
});

// 尝试订阅未被追踪的数组属性 - 在编辑器中报错
userMVVM.subscribeArrayElement('roles', 0, (newRole) => {
    console.log('Role changed:', newRole);
});

//正确的计算属性订阅方式
// 错误方式（会抛出异常）
// mvvm.subscribe('fullName', callback);

// 正确方式
// mvvm.subscribeComputed(
//     () => mvvm.model.fullName,
//     callback
// );