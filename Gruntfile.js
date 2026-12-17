module.exports = function (grunt) {
    require('jit-grunt')(grunt, {
        postcss: '@lodder/grunt-postcss'
    });

    grunt.initConfig({
        pkg: grunt.file.readJSON('package.json'),

        less: {
            development: {
                // No compress here — postcss:minify (cssnano) handles minification
                // after rtlcss, so RTL variants are minified too.
                files: [
                    {
                        // Extensions are in the combined bundle too — in the editor and with
                        // Asset Manager on, `sa-{extension}` is registered as a virtual handle
                        // aliased to sky-addons.css, so anything left out here is simply absent.
                        "assets/css/sky-addons.css": ['src/less/utils/**/*.less', 'src/less/widgets/**/*.less', 'src/less/extensions/**/*.less'],
                        // Shared utility CSS only (helpers, post/wc classes, keyframes) — the
                        // standalone base stylesheet that per-widget sheets depend on in
                        // non-optimized mode, and that the optimizer prepends to the bundle.
                        "assets/css/sky-addons-base.css": ['src/less/utils/**/*.less'],
                        "assets/css/sky-editor.css": 'src/less/editor/*.less',
                        "assets/css/sky-widget-icons.css": "src/less/widget-icons.less",
                    },
                    {
                        // Widgets CSS to assets/css/modules/
                        expand: true,
                        cwd: 'src/less/widgets/',
                        src: ['*.less'],
                        dest: 'assets/css/modules/',
                        ext: '.css',
                        rename: function (dest, src) { return dest + 'sa-' + src; }
                    },
                    {
                        // Extensions CSS to assets/css/extensions/ — the path
                        // modules-manager.php registers `sa-{extension}` from.
                        expand: true,
                        cwd: 'src/less/extensions/',
                        src: ['*.less'],
                        dest: 'assets/css/extensions/',
                        ext: '.css',
                        rename: function (dest, src) { return dest + 'sa-' + src; }
                    }
                ]
            }
        },

        concat: {
            main: {
                // src/js/base.js is intentionally NOT here — it is shipped as a
                // standalone handle (`sky-addons-base`, built to sky-addons-base.js) so
                // widgets, extensions and the pro plugin can all depend on its helpers
                // without re-bundling them. See plugin.php enqueue_scripts().
                src: [
                    'src/js/widgets/*.js',
                    'src/js/extensions/*.js',
                ],
                dest: 'assets/js/sky-addons.js',
            }
        },

        terser: {
            options: { mangle: true },
            main: {
                files: {
                    'assets/js/sky-addons.min.js': 'assets/js/sky-addons.js',
                    'assets/js/sky-addons-base.min.js': 'src/js/base.js',
                    'assets/js/sky-addons-editor.min.js': 'src/js/editor.js',
                }
            },
            modules: {
                files: [
                    {
                        // Minify all module and extension scripts in their subdirectories
                        expand: true,
                        cwd: 'assets/js/',
                        src: ['modules/sa-*.js', 'extensions/sa-*.js', '!**/*.min.js'],
                        dest: 'assets/js/',
                        ext: '.min.js',
                        extDot: 'last'
                    }
                ]
            }
        },

        copy: {
            main: {
                files: [
                    { expand: true, cwd: 'src/fonts/', src: '**', dest: 'assets/fonts/' },
                    { expand: true, cwd: 'src/images/', src: '**', dest: 'assets/images/' },
                    { expand: true, cwd: 'src/vendor/', src: ['**'], dest: 'assets/vendor/' },
                    { expand: true, cwd: 'src/others/', src: '**', dest: 'assets/others/' }
                ]
            },
            modules: {
                files: [
                    {
                        // Widgets JS to assets/js/modules/
                        expand: true,
                        cwd: 'src/js/widgets/',
                        src: ['*.js'],
                        dest: 'assets/js/modules/',
                        rename: function (dest, src) { return dest + 'sa-' + src; }
                    },
                    {
                        // Extensions JS to assets/js/extensions/
                        expand: true,
                        cwd: 'src/js/extensions/',
                        src: ['*.js'],
                        dest: 'assets/js/extensions/',
                        rename: function (dest, src) { return dest + 'sa-' + src; }
                    },
                    {
                        'assets/js/sky-addons-base.js': 'src/js/base.js',
                        'assets/js/sky-addons-editor.js': 'src/js/editor.js',
                    }
                ]
            }
        },

        rtlcss: {
            options: { opts: { clean: true }, saveUnmodified: true },
            dynamic: {
                expand: true,
                cwd: 'assets/css/',
                dest: 'assets/css/',
                src: ['**/*.css', '!**/*.rtl.css'],
                ext: '.rtl.css'
            }
        },

        postcss: {
            minify: {
                options: {
                    processors: [
                        require('cssnano')({ preset: 'default' })
                    ]
                },
                files: [
                    {
                        expand: true,
                        cwd: 'assets/css/',
                        src: ['**/*.css'],
                        dest: 'assets/css/'
                    },
                    {
                        expand: true,
                        cwd: 'assets/admin/',
                        src: ['*.css'],
                        dest: 'assets/admin/'
                    }
                ]
            }
        },

        watch: {
            styles: {
                files: ['src/less/**/*.less'],
                tasks: ['less', 'rtlcss', 'postcss']
            },
            js: {
                files: ['src/js/**/*.js'],
                tasks: ['concat', 'copy:modules', 'terser']
            },
            // Icon font swaps: the CSS rebuilds via `styles`, the font files need copying too.
            fonts: {
                files: ['src/fonts/**'],
                tasks: ['copy:main']
            }
        }
    });

    grunt.loadNpmTasks('grunt-contrib-less');
    grunt.loadNpmTasks('grunt-rtlcss');
    grunt.loadNpmTasks('grunt-contrib-concat');
    grunt.loadNpmTasks('grunt-terser');
    grunt.loadNpmTasks('grunt-contrib-copy');

    if (process.env.NODE_ENV === 'production') {
        grunt.registerTask('default', ['copy:main', 'less', 'rtlcss', 'postcss', 'concat', 'copy:modules', 'terser']);
    } else {
        grunt.registerTask('default', ['copy:main', 'less', 'rtlcss', 'postcss', 'concat', 'copy:modules', 'terser', 'watch']);
    }
};
