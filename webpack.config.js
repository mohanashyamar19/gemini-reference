const HtmlWebpackPlugin = require("html-webpack-plugin");
const CopyWebpackPlugin = require("copy-webpack-plugin");
const path = require("path");

module.exports = {
    entry: {
        taskpane: "./src/index.js",
    },
    module: {
        rules: [
            {
                test: /\.(js|jsx)$/,
                exclude: /node_modules/,
                use: {
                    loader: "babel-loader",
                    options: {
                        presets: ["@babel/preset-env", "@babel/preset-react"],
                    },
                },
            },

            // CSS Modules (for .module.css files)
            {
                test: /\.module\.css$/,
                use: [
                    "style-loader",
                    {
                        loader: "css-loader",
                        options: {
                            esModule: false,
                            modules: {
                                namedExport: false,
                                localIdentName: "[name]__[local]--[hash:base64:5]",
                            },
                            importLoaders: 1,
                        },
                    },
                    "postcss-loader",
                ],
            },

            // Regular CSS (for global styles)
            {
                test: /\.css$/,
                exclude: /\.module\.css$/,
                use: ["style-loader", "css-loader", "postcss-loader"],
            },

            {
                test: /\.(png|jpg|jpeg|gif|ico)$/,
                type: "asset/resource",
                generator: {
                    filename: "assets/[name][ext][query]",
                },
            },
        ],
    },
    resolve: {
        extensions: [".js", ".jsx"],
        alias: {
            "react": path.resolve(__dirname, "./node_modules/react"),
            "react-dom": path.resolve(__dirname, "./node_modules/react-dom"),
        },
    },
    plugins: [
        new HtmlWebpackPlugin({
            filename: "taskpane.html",
            template: "./src/taskpane.html",
            chunks: ["taskpane"],
        }),
        new CopyWebpackPlugin({
            patterns: [
                {
                    from: "manifest.xml",
                    to: "manifest.xml",
                    transform(content) {
                        // Dev server URL replacement if needed
                        return content;
                    },
                },
                {
                    from: "assets",
                    to: "assets",
                    noErrorOnMissing: true
                }
            ],
        }),
    ],
    devServer: {
        static: {
            directory: path.join(__dirname, "dist"),
        },
        headers: {
            "Access-Control-Allow-Origin": "*",
        },
        server: {
            type: "https",
            options: {
                // Webpack dev server 4+ generates self-signed certs automatically
            }
        },
        port: 3000,
        hot: true,
    },
};
