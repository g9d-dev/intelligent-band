const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');
const TerserPlugin = require('terser-webpack-plugin');

module.exports = (env = {}, argv = {}) => {
  const isLib = env.target === 'lib';
  const isProduction = argv.mode === 'production';
  const styleLoader = isProduction ? MiniCssExtractPlugin.loader : 'style-loader';

  const styleRules = [
    {
      test: /\.css$/i,
      use: [
        styleLoader,
        { loader: 'css-loader', options: { importLoaders: 1 } },
        'postcss-loader',
      ],
    },
    {
      test: /\.s[ac]ss$/i,
      use: [
        styleLoader,
        { loader: 'css-loader', options: { importLoaders: 2 } },
        'postcss-loader',
        'sass-loader',
      ],
    },
  ];

  const common = {
    context: __dirname,
    resolve: {
      extensions: ['.js', '.jsx'],
      alias: {
        '@components': path.resolve(__dirname, 'src/components'),
        '@containers': path.resolve(__dirname, 'src/containers'),
        '@reducers': path.resolve(__dirname, 'src/reducers'),
        '@playground': path.resolve(__dirname, 'src/playground'),
      },
    },
    module: {
      rules: [
        {
          test: /\.jsx?$/i,
          type: 'javascript/auto',
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              envName: argv.mode === 'production' ? 'production' : 'development',
            },
          },
        },
        ...styleRules,
        {
          test: /\.(png|jpe?g|gif|svg|webp|ico|woff2?|eot|ttf|otf|mp3|wav|ogg|m4a|pdf)$/i,
          type: 'javascript/auto',
          use: [
            {
              loader: 'url-loader',
              options: {
                limit: 8192,
                name: 'assets/[name].[hash:8].[ext]',
                esModule: false,
              },
            },
          ],
        },
      ],
    },
    plugins: [],
    optimization: {
      minimize: isProduction,
      minimizer: [new TerserPlugin(), new CssMinimizerPlugin()],
    },
  };

  if (isLib) {
    return {
      ...common,
      entry: path.resolve(__dirname, 'src/index.js'),
      devtool: isProduction ? 'source-map' : 'eval-cheap-module-source-map',
      output: {
        path: path.resolve(__dirname, 'dist/lib'),
        filename: 'intelligent-band.js',
        clean: true,
        library: {
          name: 'IntelligentBand',
          type: 'umd',
        },
        globalObject: 'this',
      },
      externals: {
        react: {
          commonjs: 'react',
          commonjs2: 'react',
          amd: 'react',
          root: 'React',
        },
        'react-dom': {
          commonjs: 'react-dom',
          commonjs2: 'react-dom',
          amd: 'react-dom',
          root: 'ReactDOM',
        },
        'react-dom/client': {
          commonjs: 'react-dom/client',
          commonjs2: 'react-dom/client',
          amd: 'react-dom/client',
          root: ['ReactDOM', 'client'],
        },
        'react-redux': {
          commonjs: 'react-redux',
          commonjs2: 'react-redux',
          amd: 'react-redux',
          root: 'ReactRedux',
        },
        '@reduxjs/toolkit': {
          commonjs: '@reduxjs/toolkit',
          commonjs2: '@reduxjs/toolkit',
          amd: '@reduxjs/toolkit',
          root: 'RTK',
        },
        redux: {
          commonjs: 'redux',
          commonjs2: 'redux',
          amd: 'redux',
          root: 'Redux',
        },
      },
      plugins: [
        ...common.plugins,
        ...(isProduction
          ? [new MiniCssExtractPlugin({ filename: 'intelligent-band.css' })]
          : []),
      ],
    };
  }

  return {
    ...common,
    entry: {
      main: path.resolve(__dirname, 'src/playground/index.jsx'),
      'import-test': path.resolve(__dirname, 'src/playground/import-test.jsx'),
    },
    devtool: isProduction ? 'source-map' : 'eval-cheap-module-source-map',
    output: {
      path: path.resolve(__dirname, 'dist/app'),
      filename: '[name].[contenthash:8].js',
      chunkFilename: '[name].[contenthash:8].chunk.js',
      assetModuleFilename: 'assets/[name][hash:8][ext]',
      clean: true,
    },
    plugins: [
      ...common.plugins,
      new HtmlWebpackPlugin({
        template: path.resolve(__dirname, 'public/index.html'),
        filename: 'index.html',
        chunks: ['main'],
      }),
      new HtmlWebpackPlugin({
        template: path.resolve(__dirname, 'public/import-test.html'),
        filename: 'import-test.html',
        chunks: ['import-test'],
      }),
      ...(isProduction
        ? [new MiniCssExtractPlugin({ filename: '[name].[contenthash:8].css' })]
        : []),
    ],
    devServer: {
      host: '127.0.0.1',
      port: 5173,
      hot: true,
      historyApiFallback: true,
      static: {
        directory: path.resolve(__dirname, 'dist/app'),
      },
    },
  };
};
