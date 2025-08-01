/*
 * @Author: Feeling
 * @Date: 2024-07-17 20:58:53
 * @LastEditTime: 2025-04-23 20:02:19
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\gulpfile.js
 * @Description: 
 */
const gulp = require('gulp')
const rollup = require('rollup')
const ts = require('gulp-typescript');
const rename = require("gulp-rename");
const uglify = require('gulp-uglify-es').default;
const dts = require('dts-bundle')
const tsProject = ts.createProject('tsconfig.json', {
    declaration: true
});
const inject = require('gulp-inject-string');

const onwarn = warning => {
    // Silence circular dependency warning for moment package
    if (warning.code === 'CIRCULAR_DEPENDENCY')
        return

    console.warn(`(!) ${warning.message}`)
}

gulp.task('buildJs', () => {
    // return tsProject.src().pipe(tsProject())
    // // .js.pipe(inject.replace('var flui;', ''))
    // // .pipe(inject.prepend('window.flui = {};\nwindow.flgenui = window.flui;\n'))
    // // .pipe(inject.replace('var __extends', 'window.__extends'))
    // .pipe(gulp.dest('./build'));

    return tsProject.src().pipe(tsProject()).pipe(gulp.dest('./build'));
})

gulp.task("rollup", async function () {
    const subTask = await rollup.rollup({
        input: "build/fl-framework.js",
        external: ['cc', 'cc/env']
    });
    await subTask.write({
        file: 'dist/flframework.mjs',
        format: 'esm',
        // format: 'cjs',
        extend: true,
        name: 'flui',
    });
});

gulp.task("uglify", function () {
    return gulp.src("dist/flframework.mjs")
        .pipe(rename({
            suffix: '.min'
        }))
        .pipe(uglify( /* options */ ))
        .pipe(gulp.dest("dist/"));
});

gulp.task('buildDts', function () {
    return new Promise(function (resolve, reject) {
        dts.bundle({
            name: "fl-framework",
            main: "./build/fl-framework.d.ts",
            out: "../dist/fl-framework.d.ts",
            indent: "    "
        });
        resolve();
    });
    // return tsProject.src()
    // .pipe(tsProject())
    // .dts.pipe(inject.append('import flgenui = flui;'))
    // .pipe(gulp.dest('./build'));
});

gulp.task("copy", () => {
    return gulp.src('dist/**/*')
        .pipe(gulp.dest('../SmallMonster/assets/libs/fl-framework/'))
});

gulp.task("copy-cc", () => {
    return gulp.src('dist/**/*')
        .pipe(gulp.dest('../fl-framework-demo/assets/framework/lib/'))
});

gulp.task('build', gulp.series(
    'buildJs',
    'rollup',
    'uglify',
    'buildDts',
    // "copy-cc",
    // "copy"
))