export interface RegressionTestCase {
    name: string;
    run: () => void | Promise<void>;
}
