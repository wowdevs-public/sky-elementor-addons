const defaultConfig = require("@wordpress/scripts/config/webpack.config");
module.exports = {
    ...defaultConfig,
    devServer: {
        ...defaultConfig.devServer,
        allowedHosts: "all",
    },
    externals: {
      ...defaultConfig.externals,
      window: 'window',
    },
    output: {
        ...defaultConfig.output,
        chunkFilename: '[id].[contenthash].js',
    },
};
