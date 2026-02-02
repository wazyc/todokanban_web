/**
 * TODO Kanban Web Webpack設定
 *
 * TypeScriptとSCSSをビルドし、Flask staticディレクトリに出力する。
 */

const path = require('path');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');
const TerserPlugin = require('terser-webpack-plugin');

module.exports = (env, argv) => {
  const isProduction = argv.mode === 'production';

  return {
    // エントリーポイント
    entry: {
      main: './src/main.ts',
      admin: './src/admin.ts',
    },

    // 出力設定
    output: {
      filename: 'js/[name].bundle.js',
      path: path.resolve(__dirname, '../todokanban-files/static'),
      clean: {
        keep: /vendor\//,  // vendorディレクトリは保持
      },
    },

    // ソースマップ設定
    devtool: isProduction ? 'source-map' : 'eval-source-map',

    // モジュール解決設定
    resolve: {
      extensions: ['.ts', '.js'],
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@components': path.resolve(__dirname, 'src/components'),
        '@utils': path.resolve(__dirname, 'src/utils'),
        '@styles': path.resolve(__dirname, 'src/styles'),
      },
    },

    // モジュールルール
    module: {
      rules: [
        // TypeScript
        {
          test: /\.ts$/,
          use: {
            loader: 'ts-loader',
            options: {
              configFile: 'tsconfig.build.json',
            },
          },
          exclude: [/node_modules/, /\.test\.ts$/, /\.spec\.ts$/],
        },
        // SCSS
        {
          test: /\.scss$/,
          use: [
            MiniCssExtractPlugin.loader,
            'css-loader',
            'sass-loader',
          ],
        },
        // CSS
        {
          test: /\.css$/,
          use: [
            MiniCssExtractPlugin.loader,
            'css-loader',
          ],
        },
      ],
    },

    // プラグイン
    plugins: [
      new MiniCssExtractPlugin({
        filename: 'css/[name].css',
      }),
    ],

    // 最適化設定
    optimization: {
      minimize: isProduction,  // 本番ビルド時のみミニファイを有効化
      minimizer: [
        // JavaScriptのミニファイ
        new TerserPlugin({
          terserOptions: {
            compress: {
              drop_console: false,  // console.logを残す（必要に応じてtrueに変更）
            },
            format: {
              comments: false,  // コメントを削除
            },
          },
          extractComments: false,  // ライセンスコメントを別ファイルに抽出しない
        }),
        // CSSのミニファイ
        new CssMinimizerPlugin(),
      ],
    },

    // ウォッチ設定
    watchOptions: {
      ignored: /node_modules/,
      aggregateTimeout: 300,
    },

    // パフォーマンスヒント
    performance: {
      hints: isProduction ? 'warning' : false,
      maxEntrypointSize: 512000,
      maxAssetSize: 512000,
    },
  };
};
