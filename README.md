# buyunju
卜运居

## Web 前端

从 IDE 运行 `com.sugeladi.buyunju.Application` 后，访问 `http://localhost:8080/`。前端由 Spring Boot 同源提供，支持桌面和手机浏览器。游客可直接测算，登录后可编辑个人资料或在测算时使用已保存的生日。验证码登录和资料保存使用下方的 MySQL 与密钥配置。

## 星座详情与分享

V1.1 的「我的今日」提供综合、工作、人际三个阅读选项。游客选过星座后，再次打开首页可阅读摘要。常用城市、活动安排和阅读选项保存在当前浏览器，按游客和账号分别记录。天气测算成功后会记住城市，在今日卡片可移除。分享链接只包含星座、日期、时区及周期。

桌面和手机共用「星座」「免费测算」「个人资料」「历史记录」四个主导航入口。登录成功或打开「星座」时，页面根据个人资料的 `zodiacSign` 直接显示对应星座。未填写生日时，可以先手动选择或前往个人资料补填。详情页的「切换星座」打开 `/#sign-picker`，手动选择和分享链接优先于账号星座，不修改个人资料。

游客可从首页点选十二星座或「上次查看」进入星座详情和日运，也可在 `/#birthday` 输入公历生日查星座。点击星座卡片或生日查询结果里的详情入口会播放该星座的音乐。详情页展示日期区间、元素、象征、模式、传统守护星和原创解读，并提供今天、明天及分享链接，例如 `/#daily?sign=ARIES&date=2026-12-09&timezone=Asia%2FShanghai`。直接打开分享链接时可手动播放音乐。日期按所选时区计算。

生日查询调用 `POST /api/v1/zodiac/lookup`，JSON 如 `{"birthDate":"2000-03-21"}`，返回 `{"zodiacSign":"ARIES","zodiacName":"白羊座"}`。生日格式为 `yyyy-MM-dd`，不得晚于上海时区的当天。接口可匿名访问，生日不进入查询页或日运分享链接。

详情页调用 `GET /api/v1/fortunes/daily?sign=ARIES&date=2026-12-09&timezone=Asia%2FShanghai`。星座编码与日期必填，时区默认上海，结果与按生日查询使用同一套规则。

详情页支持「本周」和「本月」。周运按周一至周日显示，月运按自然月显示。每个星座的周运和月运各有三套独立文案，综合、工作和人际解读按周或月轮换。同一周期内打开分享链接可以看到相同的解读。

`GET /api/v1/fortunes/period?sign=ARIES&period=week`。周期为 `week` 或 `month`，可用 `date` 指定所属周期，默认取所选时区的当天。响应包含 `startDate`、`endDate` 及综合、工作、人际三个部分。

## 星座音乐

桌面页面右栏和手机底部都可打开播放器。十二星座各有一首在浏览器生成的原创循环氛围曲。点击播放后，切换站内页面可继续收听。播放器默认跟随最近查询的星座，未测算时使用个人资料中的星座或白羊座。手动选择星座或切歌会切换到手动模式，点击「跟随页面星座」可恢复自动匹配。

## 免费测算

打开 `/#tools` 即可使用「生日密码」与「血型分析」。生日密码将公历生日的每位数字相加，反复计算直到得到 1 至 9，并显示计算步骤和对应建议。血型分析提供 A、B、O、AB 四种血型的民间文化描述与相处建议。两个工具都在浏览器内运行，输入内容不发送给服务器，也不保存到账号。

## 星座配对

在星座详情页点击「星座配对」可跳转至配对区域。页面自动列出当前星座的五个推荐对象。选择对方星座后点击「查看配对」，可阅读相处特点、常见分歧和建议。支持同星座配对，共有 78 份对称解读。切换日期或运势周期会保留配对，切换星座则重新推荐。

`GET /api/v1/zodiac/compatibility?sign=ARIES&with=LEO`。`sign` 必填，`with` 可选，均使用现有星座编码，支持大小写。响应包含本人星座、`matches` 推荐列表、`comparison` 指定配对、`ruleVersion` 和 `note`。每条配对包含 `zodiacSign`、`zodiacName`、`element`、`stars`、`label`、`reason`、`description`、`tip`。指定配对另有 `disagreement`，交换两个星座后解读文本一致。非法编码返回 `400 INVALID_ZODIAC_SIGN`。

四象分类沿用西方占星传统。卜运居的五星制规则将不同星座的同元素组合评为 5 星、火风与土水组合评为 4 星，其余按元素组合给 2 至 3 星。同一星座对比为 4 星。所有配对结果供娱乐和交流参考。[四象分类](https://www.astro.com/astrowiki/en/Elements)

## V1.2 关系与分享

配对接口新增可选参数 `relation`，支持 LOVE（默认恋爱）、MARRIAGE（婚姻）、FRIEND（朋友）、WORK（同事）、FAMILY（家庭）、CRUSH（暧昧）。原星级保留，同星级按关系重点维度排序。返回 `dimensions`、`yourAdvice`、`theirAdvice`，以及顶层的 `focus` 与 `scoring`。分享链接只含两个星座和关系，海报在浏览器生成 PNG。

登录后通过 `GET /api/v1/me/contacts` 列出常用对象，`PUT` 同路径提交 `{"name":"小风","sign":"LEO","relation":"WORK"}`，同账号同名更新。`DELETE /api/v1/me/contacts/{id}` 删除。

## V1.3 运势日历和回顾

已有 MySQL 环境需重新执行 `buyunju_start/src/main/resources/db/fortune-history-schema.sql`，新增 `zodiac_contact` 和 `fortune_journal` 两张表。脚本可重复执行，保留原有天气快照。

- 「历史记录」中可切换星座与月份。公开接口 `GET /api/v1/fortunes/calendar?sign=LEO&month=2024-02&timezone=Asia%2FShanghai` 返回每日日期、关键词及六项指数。近 7 天截至选中日期。指数按星座规则生成，心情均值只统计实际填写的日期。
- 日运旁点击「收藏或写日记」。登录后可用 `GET /api/v1/me/journal?month=2024-02` 读取当月记录，或加 `favorites=true` 筛选收藏。省略月份时跨月查询。收藏指向星座和公历日期，重看时使用当前解读规则。
- `PUT /api/v1/me/journal/LEO/2024-02-29` 按账号、星座、日期整条保存，例如 `{"mood":4,"note":"散步","helpful":true,"favorite":true}`。心情可空或取 1 至 5，正文最多 1000 字符，反馈可空。`DELETE` 同路径删除日记及收藏。
- 天气历史列表支持可选的 `date=2024-02-29` 和 `city=上海`，按当地日期精确匹配、城市名称包含匹配，筛选后再分页。

## 天气联动与历史记录

Windows 使用旧版 JDK 8 时，若系统能访问 Open-Meteo 而 Java 因证书链验证失败返回 502，可在本项目的 JVM 启动参数中加入 `-Djavax.net.ssl.trustStoreType=Windows-ROOT -Djavax.net.ssl.trustStore=NONE`，使用系统信任的根证书。

天气接口可传 `sign` 代替 `birthDate`，两者只能选一项。首页自动加载传 `preview: true`，只读取预报；手动测算仍按登录状态保存历史。预报不可用时页面展示基础日运。历史详情兼容没有指数的旧快照。

从「免费测算」打开「天气测算」（`/#weather`）。其中的「天气联动」按所选城市的当地日期，结合该城市日预报、用户星座和活动安排，生成总体、工作、人际解读与建议。用户仍可在「基础运势」里按生日选择其他日期。登录用户可使用资料里的生日，天气联动的结果会保存到「历史记录」，可分页查看、打开详情和删除。历史记录包含当时的天气和完整分析，查看时直接读取该快照。

| 接口 | 行为 |
| --- | --- |
| `GET /api/v1/weather/locations?q=上海` | 搜索候选城市，返回 `locations`，可用省份、国家区分同名城市。 |
| `POST /api/v1/fortunes/weather` | 按 `locationId` 获取当地当天预报，返回 `location`、`weather`、`reading`、`activity` 和 `createdAt`。登录后另返回字符串 `historyId`。 |
| `GET /api/v1/me/fortune-history?limit=12` | 按记录 ID 降序返回本人记录。若 `nextBefore` 有值，将它作为下一页的 `before`。 |
| `GET /api/v1/me/fortune-history/{id}` | 返回本人记录的完整快照。 |
| `DELETE /api/v1/me/fortune-history/{id}` | 删除本人记录，成功返回 `204`。 |

```json
{
  "locationId": 1796236,
  "birthDate": "1996-04-08",
  "activity": "COMMUTE"
}
```

`activity` 可选 `GENERAL`、`COMMUTE`、`OUTDOORS`、`INDOORS`，省略时为 `GENERAL`。登录后可省略 `birthDate`，此时取已保存的生日。天气来源异常时返回 `502 WEATHER_UNAVAILABLE`。历史接口使用 `Authorization: Bearer <accessToken>`，记录缺失或不属于当前账号时返回 `404`。

部署时，先初始化已有账号表，再执行 `buyunju_start/src/main/resources/db/fortune-history-schema.sql`。天气和位置数据分别来自 Open-Meteo 与 GeoNames。服务器须能访问天气供应商的 HTTPS 接口，第三方请求只包含城市查询或预报所需的地点和日期。公共天气端点适用于非商业用途。若使用商业方案，配置 `BUYUNJU_WEATHER_GEOCODING_BASE`、`BUYUNJU_WEATHER_FORECAST_BASE` 和 `BUYUNJU_WEATHER_API_KEY`，取值以供应商分配的端点为准。[天气 API](https://open-meteo.com/en/docs) · [城市搜索 API](https://open-meteo.com/en/docs/geocoding-api) · [Open-Meteo 使用条款](https://open-meteo.com/en/terms)

## 今日运势

日运规则 `zodiac-daily-v2` 从 `fortune/daily.tsv` 的 32 组文案中按星座和日期分别编排综合、工作、人际内容。每栏连续 32 天不重复。响应的 `highlights` 包含关键词、宜忌、幸运色、数字、星座、方位和物品。五项娱乐指数由星座和公历日期确定，范围为 60 至 96，综合指数取五项均值四舍五入。携带有效登录凭证按星座查询日运或天气时，星座与本人资料一致才会根据职业与爱好生成 `personal` 建议。

`POST /api/v1/fortunes/daily` 接收 `application/json` 请求，支持游客访问。

```json
{
  "birthDate": "1996-04-08",
  "targetDate": "2026-12-05",
  "timezone": "Asia/Shanghai"
}
```

`birthDate` 必填，`targetDate` 省略时使用所选时区的当天，`timezone` 默认 `Asia/Shanghai`。日期格式为 `yyyy-MM-dd`。生日不得晚于当天，目标日期不得早于生日。

成功时返回 `200`，包含 `date`、`timezone`、`zodiacSign`（如 `ARIES`）、`zodiacName`（如「白羊座」）、`ruleVersion` 和 `note`。`overall`、`work` 和 `relationships` 分别提供 `summary`（解读）和 `advice`（行动建议）。首版按公历生日确定星座，并按星座与目标日期轮换内置文案。

缺少或无法读取 JSON 请求体时返回 `400` 和 `INVALID_REQUEST_BODY`，字段缺失或非法时返回 `400` 和 `INVALID_FORTUNE_REQUEST`。错误响应包含 `code` 和 `message`。

## 账号登录

启用时，在项目配置的 MySQL 数据库执行 `buyunju_start/src/main/resources/db/auth-schema.sql`，数据库字符集使用 `utf8mb4`。设置环境变量 `BUYUNJU_AUTH_JWT_SECRET` 为至少 32 个随机字节的 Base64 编码，多实例使用相同密钥。先为账号生成密码哈希并写入 `auth_account`，账号使用 3 至 64 个英文字母、数字、点、下划线或连字符，并以小写存储。

在交互式终端编译并生成密码哈希，工具会隐藏密码输入。

```powershell
mvn compile
java -cp buyunju_service/target/classes com.sugeladi.buyunju.auth.PasswordHashes
```

```sql
INSERT INTO auth_account (username, password_hash) VALUES ('reader', '<生成的密码哈希>');
```

1. `POST /api/v1/auth/captcha` 返回 `captchaId`、PNG 图片的 `imageBase64` 和有效秒数 `expiresIn`。图片可用 `data:image/png;base64,` 前缀展示。
2. `POST /api/v1/auth/login` 接收 `username`、`password`、`captchaId`、`captchaCode`。登录成功返回 `accessToken`、`tokenType` 和 `expiresIn`，JWT 有效期为一小时。

每张验证码有效 5 分钟，按签发来源 IP 绑定，第一次校验后即作废。每 10 分钟的固定窗口内，同一 IP 最多获取 30 张验证码、提交 50 次登录，同一账号通过验证码后最多进行 5 次密码校验。验证码无效返回 `400`，账号或密码不匹配返回 `401`，触发限流返回 `429`。登录服务未配置密钥时返回 `503`。

## 个人资料

通过 `Authorization: Bearer <accessToken>` 调用 `GET /api/v1/me/profile` 读取本人资料，或调用 `PUT /api/v1/me/profile` 保存。`PUT` 会覆盖整份资料，省略的字段会清空。

```json
{
  "nickname": "小卜",
  "gender": "FEMALE",
  "birthDate": "1996-04-08",
  "occupation": "工程师",
  "hobbies": ["登山", "摄影"]
}
```

`gender` 可选值为 `FEMALE`、`MALE`、`OTHER`、`UNSPECIFIED`。生日填写 `yyyy-MM-dd` 格式的公历日期，年龄按上海时区的当天计算，星座使用今日运势的公历星座规则。响应包含 `username`、资料字段和派生字段 `age`、`zodiacSign`、`zodiacName`。登录用户尚未保存资料时返回空资料。
