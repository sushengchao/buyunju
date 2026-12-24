# buyunju
卜运居

## Web 前端

从 IDE 运行 `com.sugeladi.buyunju.Application` 后，访问 `http://localhost:8080/`。前端由 Spring Boot 同源提供，支持桌面和手机浏览器。游客可直接测算，登录后可编辑个人资料或在测算时使用已保存的生日。验证码登录和资料保存使用下方的 MySQL 与密钥配置。

## 塔罗学习与年度回顾

首页和「免费测算」都提供两个入口。沿用现有日记表，无需新增数据库表或模型配置。

### [塔罗学习](http://localhost:8080/#tarot)

从「趣味探索」也可以进入牌库。按牌组、关键词和学习状态筛选，查看原创图示，切换正位和逆位，结合问题练习解读。每轮从筛选结果中随机选取最多 5 张牌。答错的牌会进入错题列表，再次答对后自动移出。已学状态由用户手动标记。

牌组结构参考 [V&A 的塔罗牌史](https://www.vam.ac.uk/articles/tarot-cards/) 和 [大都会艺术博物馆的塔罗牌介绍](https://www.metmuseum.org/perspectives/tarot-2)，包含 22 张大阿尔卡那和 4 组各 14 张小阿尔卡那。图示和练习文案为本站编写，供文化学习与自我观察。

上次学习的牌、已学、收藏与错题保存在当前站点的 `localStorage`（`buyunju.tarot.v1`），同一浏览器的账号与游客共用。存储不可用时，只在当前页面保留进度。

### [年度回顾](http://localhost:8080/#annual)

也可从「历史记录」进入。切换年份、星座和每月图表，点击日期打开对应星座的日记。记录天数按日期去重，日记、心情或建议反馈任一项有内容即算一天。单独的收藏只计入收藏数。心情均值按实际评分次数计算。当前年统计到所选时区的今天。分享预览只包含年份和汇总数字，用户可先编辑再分享。

游客使用启用本机日记后保存的数据。登录后通过 `GET /api/v1/me/journal/annual?year=2024` 读取当前账号的年度数据。接口复用日记登录凭证，按年份返回日期、星座、心情、建议反馈、收藏及是否有正文的标记，不传输日记正文。游客和账号记录分别汇总。

## V2.2 月相日历、日月升与个人星盘

从首页或「免费测算」打开 [月相日历](http://localhost:8080/#moon) 和 [个人星盘](http://localhost:8080/#chart)。无需登录、模型密钥或新增数据库表。

### 月相日历

可查看 1900 至 2100 年的月相，按选定时区标出新月、上弦月、满月、下弦月的发生日期和估算时刻。点选日期查看当地中午的亮面比例、月龄、月亮星座和下一个主要月相。月面示意图以右侧亮表示渐盈，不模拟观测地的实际朝向。可以从当天详情打开日记，也可以从历史记录返回同一天的月历。

### 出生资料与排盘

- 填写 1900 年起的公历生日、出生地当地时间、经纬度和时区。可直接选城市，或修正城市中心坐标。时区使用浏览器的历史时区数据。若当地回拨时钟，需选择重复时段中的一次。跳过的时刻不能用于排盘。
- 以地心视黄经、回归黄道和整宫制计算。日月升卡片分别解读太阳、月亮和上升星座。点选盘面符号或星体列表查看详情，可切换十二宫和五种主要相位，下载 SVG 盘面。星座交界日的结果可能与按固定日期查星座不同。
- 不清楚出生时间时，勾选「出生时间不详」并填写日期和时区。按当地实际一天逐小时采样，补算当天最后一刻，仅列出可能的星体落座。上升、天顶、宫位、相位和精确度数不展示。
- 排盘在浏览器内完成，表单内容不写入账号或本地存储。下载的星盘图不附生日和城市，但图中的星体位置仍可能反映出生信息，分享时请留意。输入城市名先查本机的 3,330 条记录。点击「联网搜索」时通过 `GET /api/v1/weather/locations?q=城市名` 查询 Open-Meteo，查询参数不含出生日期和时间。搜索结果增加 `latitude` 和 `longitude`，天气快照保持原有字段。

### 数据来源与验证

星历使用 [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy) 的 JavaScript 模块，MIT 许可随文件保留。城市库取自 [GeoNames cities15000](https://download.geonames.org/export/dump/)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)），筛选部分城市并整理名称、别名、坐标和时区。星历与城市索引按需加载。

使用 Node.js 22.12+ 运行 `node --test buyunju_start/src/test/web/astro.test.mjs`。测试包括与[美国海军天文台 2024 年月相表](https://aa.usno.navy.mil/api/moon/phases/year?year=2024)对照四月的四个主要月相，另覆盖历史夏令时、跨日、上升点、宫位和出生时间不详。

## V2.1 趣味探索

首页和「免费测算」均有「趣味探索」入口，游客可直接使用。三个项目都在浏览器内运行，无需新增数据库表或配置模型。结果可先预览、编辑，再自行复制或调用系统分享。

- [每日抽卡](http://localhost:8080/#explore) 按设备当地日期每天抽一次。晨光和月夜系列各 12 张，每张包含一句寄语和一项小行动。集齐前只从尚未获得的星卡中选择，最后两天相应地只显示两张和一张。集齐后继续每天抽卡，避开上一次的结果。卡册按最近抽到的日期排序，可以点开回看、收藏和筛选。
- [趣味性格测试](http://localhost:8080/#personality) 共 8 道情境题，支持返回修改。每次选择对应行动、规划、创意或共情中的一项，结果展示四项次数。按最高次数生成 4 种单元素、6 种双元素或 1 种四项均衡的解读。仅供娱乐和自我观察。
- [星座答题](http://localhost:8080/#quiz) 入门题覆盖星座元素、象征、固定日期和英文名，进阶题覆盖对宫、传统守护星和模式。题目取自站内十二星座资料。每轮随机选 10 个不同星座，提交即显示答案和解析。结束后可逐题查看、单独重练错题或再来一轮，两种难度分别记最高分，重练不改写纪录。

卡册、收藏和答题最高分保存在当前浏览器的 `localStorage`（`buyunju.explore.v1`），由该浏览器的游客和登录用户共用，不同步到账号。存储不可用时仅保留在当前页面。性格和答题选项不写入本机存储，切换三个项目可以继续，刷新或离开趣味探索会清除本轮选项。

使用 Node.js 22.12+ 运行 `node --test buyunju_start/src/test/web/explore.test.mjs`。

## V2.1 一周回顾、双人小任务与提醒

首页十二星座下方提供三个入口。已有 MySQL 环境请先执行 [fortune-history-schema.sql](buyunju_start/src/main/resources/db/fortune-history-schema.sql)，为登录账号新增 `pair_task_checkin` 表。脚本使用 `CREATE TABLE IF NOT EXISTS`。游客体验无需数据库。

### 一周回顾

- 打开「历史记录」，可看截至日历所选日期的 7 天，也可按周翻页或回到今天。按星座汇总，跨月合并。同一天有心情、正文或建议反馈就计为一天，单独收藏不计入。心情在 1 至 5 分之间，只计算实际填写的天数。点击日期可回到日记，展开「回看有帮助的建议」可看当天综合建议。
- 登录后使用账号日记。游客可主动启用本机日记，内容保存在此浏览器的 `localStorage`，不会同步到账号。共享设备上请注意隐私，可用「清除本机日记并停用」删除全部本机日记。
- 至少两天写了正文才显示「小卜回顾」。勾选日记并预览，游客或未配置模型时在浏览器内生成简短回顾。登录且模型可用时，用户确认后才调用 `POST /api/v1/me/journal/review`，请求体包括 `consent: true` 和以日期为键、正文为值的 `notes` 对象。只向模型提供预览中确认的日期与原文，不自动附带其他资料。模型故障会回到内置规则。可点击日期查看原文，取消或离开时丢弃总结。分享预览默认仅有时间范围和统计，可编辑后复制或调用系统分享。

### 每日双人小任务

在「免费测算」选择双方星座与关系，或展开已有配对结果。任务按设备当地日期更新，六类关系均可使用。邀请前可预览并编辑文案，链接只包含星座、关系和任务日期。对方打开链接时双方视角互换，任务相同。双方独立标记、撤销完成，各自可见近七天打卡次数。相同的星座组合与关系共用进度，不按联系人姓名区分。

游客进度保存在本机。登录后 `GET /api/v1/me/pair-tasks/LEO/ARIES/FRIEND/2026-12-24` 读取账号截至指定日的七天打卡日期，`PUT` 幂等标记当天完成，`DELETE` 撤销。链接要在其他设备打开，需使用对方可访问的站点地址。

### 提醒

点击顶部铃铛，可以为每日任务、心情日记和每周回顾分别设置时间，周报还可选星期。提醒按设备本地时间运行，默认关闭，设置由同一浏览器的不同账号共用。站内提醒支持跳转、忽略和延后 10 分钟。勾选浏览器通知并保存后才会请求通知权限。站内和浏览器通知都依赖网页运行，后台节流可能延迟提醒。

需要关闭网页后继续提醒时，点击「导出日历」下载已勾选项目的 `.ics` 文件并导入设备日历，检查系统日历的提醒权限。导入后的日程独立存在，后续修改或关闭站内提醒不会改动它们。

前端逻辑测试使用 Node.js 22.12+。以下命令覆盖周报、年报、提醒、星盘、趣味探索、塔罗学习、城市搜索和月历缓存。后端接口测试使用 `mvn test`。

```shell
node --test buyunju_start/src/test/web/astro.test.mjs buyunju_start/src/test/web/plans.test.mjs buyunju_start/src/test/web/explore.test.mjs buyunju_start/src/test/web/lookup.test.mjs buyunju_start/src/test/web/learning.test.mjs
```

## V2.0 小卜 AI 与主题解读

桌面顶部和手机底部的「小卜 AI」打开同一个对话面板。可选择星座、解读主题和回答风格。日运、周运、月运和天气结果里的「追问这份解读」会沿用当前星座和周期。在日运和首页摘要中点击爱情、事业、财富、健康指数，按需读取 `GET /api/v1/fortunes/columns` 中对应的爱情、职业、财务、健康解读。人际指数使用日运原文。

在星座配对里选好双方和关系后，点击「小卜 · 帮我开口」。也可从小卜面板直接选择「关系分析」。支持六种关系、常用问题、话术改写和复制。清空对话、切换场景、资料、星座、关系或页面时清除原来的问答。关掉面板后，在当前页面从相同入口重新打开可继续聊。聊天不写入数据库或浏览器存储。

### 内置规则和可选模型

默认使用内置规则，无需账号、密钥或模型下载。内置回复基于站内文案、问题关键词和有限的追问规则，适合体验推荐问题。自由对话和复杂改写可通过配置兼容 Chat Completions 的模型服务启用。以下变量均配置在 Spring Boot 服务端，修改后重启并刷新页面。

| 环境变量 | 用途 |
| --- | --- |
| `BUYUNJU_AI_ENDPOINT` | 模型的完整 POST 地址，包括服务商规定的路径，例如 `https://example.com/v1/chat/completions`。远程地址要求 HTTPS，回环地址可用 HTTP |
| `BUYUNJU_AI_MODEL` | 服务商提供的模型 ID，与地址同时填写即启用 |
| `BUYUNJU_AI_API_KEY` | 服务商要求的 Bearer 密钥，无需鉴权的本地服务可留空。请勿提交到 Git 或写入前端 |
| `BUYUNJU_AI_TIMEOUT_MS` | 读取超时，默认 25000 毫秒，范围 1000～60000 |

模型请求使用 `model`、`messages`、`stream: false` 和 `max_tokens`，读取 `choices[0].message.content`。请求失败、超时或回答为空时，页面会标明回退到内置解读。配置状态不代表供应商一定可用。点「停止回答」可以中断页面等待，已经到达模型服务的请求仍可能产生费用。

### 小卜接口

首次打开小卜或登录后进入历史记录时，浏览器通过 `GET /api/v1/assistant/chat` 查询模型配置，返回值只有 `configured` 布尔值。浏览器在模型已配置时才会设置 `useModel: true`，省略或设为 false 始终使用内置规则。接口不会接受浏览器指定的模型地址或密钥。

`POST /api/v1/assistant/chat` 接受 JSON。返回 `answer` 和 `source`，来源为 `builtin`（内置）、`ai`（模型）或 `fallback`（模型不可用时的内置解读）。

```json
{
  "question": "朋友临时取消了两次约饭，怎么开口？",
  "topic": "pair",
  "sign": "ARIES",
  "with": "TAURUS",
  "relation": "FRIEND",
  "tone": "gentle",
  "useModel": false,
  "history": []
}
```

单人模式的 `topic` 可选 `overall`、`work`、`relationships`、`love`、`career`、`finance`、`health`。指定星座时同时传入 `date`，时区默认上海。`period` 默认 `day`，周月使用 `week` 或 `month` 且只支持前三个主题。风格 `tone` 可选 `gentle`、`direct`、`fun`。

模型可见本轮问题、最近四轮问答和当前页面的必要解读。职业与兴趣、天气与活动需在「带入资料」中主动勾选。页面不会自动发送生日、账号、精确位置、联系人姓名和日记正文。请勿在问题中粘贴敏感信息。每个问题最多 500 字，历史使用 `question` 和 `answer` 字段，请求体最多 32 KiB。每个应用实例按分钟限制单个来源 IP 15 次、总计 120 次，模型并发上限 6。对公网开放付费模型前，建议根据部署情况额外设置网关配额和供应商消费上限。

## 星座详情与分享

V1.1 的「我的今日」提供综合、工作、人际三个阅读选项。游客选过星座后，再次打开首页可阅读摘要。常用城市、活动安排和阅读选项保存在当前浏览器，按游客和账号分别记录。天气测算成功后会记住城市，在今日卡片可移除。分享链接只包含星座、日期、时区及周期。

桌面和手机共用「星座」「免费测算」「小卜 AI」「个人资料」「历史记录」五个主导航入口。登录成功或打开「星座」时，页面根据个人资料的 `zodiacSign` 直接显示对应星座。未填写生日时，可以先手动选择或前往个人资料补填。详情页的「切换星座」打开 `/#sign-picker`，手动选择和分享链接优先于账号星座，不修改个人资料。

游客可从首页点选十二星座或「上次查看」进入星座详情和日运，也可在 `/#birthday` 输入公历生日查星座。首页支持按火象、土象、风象和水象筛选，点「全部」恢复十二星座。点击星座卡片或生日查询结果里的详情入口会播放该星座的音乐。详情页展示日期区间、元素、象征、模式、传统守护星和原创解读，并提供今天、明天及分享链接，例如 `/#daily?sign=ARIES&date=2026-12-09&timezone=Asia%2FShanghai`。直接打开分享链接时可手动播放音乐。日期按所选时区计算。

生日查询调用 `POST /api/v1/zodiac/lookup`，JSON 如 `{"birthDate":"2000-03-21"}`，返回 `{"zodiacSign":"ARIES","zodiacName":"白羊座"}`。生日格式为 `yyyy-MM-dd`，不得晚于上海时区的当天。接口可匿名访问，生日不进入查询页或日运分享链接。

详情页调用 `GET /api/v1/fortunes/daily?sign=ARIES&date=2026-12-09&timezone=Asia%2FShanghai`。星座编码与日期必填，时区默认上海，结果与按生日查询使用同一套规则。

详情页支持「本周」和「本月」。周运按周一至周日显示，月运按自然月显示。每个星座的周运和月运各有三套独立文案，综合、工作和人际解读按周或月轮换。同一周期内打开分享链接可以看到相同的解读。

`GET /api/v1/fortunes/period?sign=ARIES&period=week`。周期为 `week` 或 `month`，可用 `date` 指定所属周期，默认取所选时区的当天。响应包含 `startDate`、`endDate` 及综合、工作、人际三个部分。

## 星座音乐

点击顶部导航右侧的声波图标打开播放器。点击面板外或按 Esc 可收起播放器。十二星座各有一首在浏览器生成的原创循环氛围曲。点击播放后，切换站内页面可继续收听。播放器默认跟随最近查询的星座，未测算时使用个人资料中的星座或白羊座。手动选择星座或切歌会切换到手动模式，点击「跟随页面星座」可恢复自动匹配。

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

已有 MySQL 环境需重新执行 `buyunju_start/src/main/resources/db/fortune-history-schema.sql`，补齐 `zodiac_contact`、`fortune_journal` 和 `pair_task_checkin` 表。脚本可重复执行，保留原有天气快照。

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
