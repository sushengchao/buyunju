# buyunju
卜运居

## 今日运势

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
