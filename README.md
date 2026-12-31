# 卜运居 4.0 · 星座问答、家居风水、周易卜卦

主导航含首页、星座问答、家居风水、周易卜卦、探索和我的。周易的共享实现位于 `web/yi-texts.js`、`web/yi-core.js`、`web/yi.js` 和 `web/yi.css`。第一期支持智慧库、每日一卦、互动起卦、小卜问易、家居九宫与行动回访。周易记录跟随设备与浏览器存储。小卜默认用内置解读，在线深读需要用户预览并同意。

运行 `node tests/yi-core.cjs` 检验卦象和变爻，运行 `python tests/run.py tests/yi-flow.cjs tests/hub-data.cjs tests/catalog31.cjs` 验证网页和模拟安卓交互。构建产物位于 `output/release-4.0/`。

当前主线合并了卜运居星座、塔罗与栖衡家居工作室。网页和安卓共用 `web/`，顶部搜索可以直接进入个人行运、双人合盘、浪漫星空、塔罗牌阵、塔罗日记和家居工具。

## 运行与构建

- 在仓库根目录运行 `python -m http.server 7862 --bind 127.0.0.1 --directory web` 后打开 http://127.0.0.1:7862/ 。访客可使用本机模式。
- `stars/` 存放星座和塔罗源文件，`merge/` 处理统一导航、离线数据和页面组装。根目录执行 `npm install --no-save --no-package-lock esbuild@0.25.5`，再运行 `python merge/assemble.py` 更新 Web 静态文件。首次构建可以从已提交的 `web/assets/skydata.js` 读取配对数据。
- `service/` 为 Java 后端。使用 Java 8、Maven 在该目录执行 `mvn test`。本机启动入口为 `com.sugeladi.buyunju.LocalLauncher`，默认监听 http://127.0.0.1:8096/ 。需要在线账号、天气及模型服务时请使用服务版。
- `python merge/bundle.py` 打包静态网页、单文件离线版和 GPU 工作站。安卓构建入口为 `android/build.py`，依赖本机 Android 构建工具、ARCore 和签名环境。私钥、数据库、临时工具和安装包均不随仓库提交。

## 回归检查

在仓库根目录运行 `node --test "service/buyunju_start/src/test/web/*.test.mjs"`。安装 Playwright 并准备 Chrome 后可运行 `python tests/run.py tests/merged.cjs tests/hub-data.cjs tests/catalog31.cjs`。

## 参考资料

- [星座、行运、月相和塔罗功能说明](docs/星座与塔罗.md)
- [家居、实景识别与三维重建说明](docs/栖衡家居.md)
- [4.0 版交付与验收记录](docs/交付与验收-4.0.md)
- [3.1 版交付与验收记录](docs/交付与验收-3.1.md)

以上文档保留各自版本的历史路径与验证记录。当前目录结构和端口以本页为准。
