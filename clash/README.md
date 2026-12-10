# Clash / FlClash

三个版本都包含 Meta Muse 分流（`AI`）。这些是 **JavaScript 覆写脚本**，不含节点，不是订阅链接。

| 版本 | 适用场景 | 脚本 |
| --- | --- | --- |
| 轻量版 | 日常推荐；默认不加载三份大型广告规则集；兜底走 `PROXY` | [轻量版.js][lite] |
| 常规版 | 需要完整规则集和广告过滤；兜底走 `PROXY` | [常规版.js][standard] |
| 公司版 | 公司网络已有可用出口；Figma 主域名、通用代理规则及未匹配流量走「公司兜底」，默认 `DIRECT`，可切 `PROXY`。Muse、谷歌、海外媒体等专属分组不变 | [公司版.js][office] |

## 使用

1. 先导入服务商提供的 **Clash / Mihomo YAML 订阅**，保留一份能用的原订阅作回退。
2. **FlClash**：在当前订阅的「覆写 → 脚本」导入对应脚本，并在当前订阅选中它。**Clash Verge Rev**：把脚本全文贴入该订阅的扩展脚本。每份订阅只启用一个版本。
3. 使用「规则」模式。公司版在「代理 → 公司兜底」切换 `DIRECT` / `PROXY`；选择 `PROXY` 后，可再到同名组手选节点。切换后用新连接检查日志。
4. 本地粘贴或导入为副本的脚本不会随订阅自动替换；需要更新时，重新导入上表的原始链接。

**旧地址仍可用。** 原来的 `qiao-verge-stable.js`、`qiao-verge.js`、`qiao-verge-office.js` 只为兼容已分享的链接；新安装以上表为准。

## 维护

- `profiles/`：三个正式入口。改动脚本时，同步同版本的旧路径副本，避免旧链接行为分叉。
- `rules/`：49 份共享规则集，常规版全部使用；轻量版、公司版默认启用其中 46 份。规则 URL 不改名，客户端仍从原路径加载。
- `maintenance/`：转换来源、验证记录与测试。仓库根目录运行 `node clash/maintenance/test-routing.js`。
- 脚本保留服务商的节点和动态订阅，重建策略组与分流规则；不迁移 Shadowrocket 的 URL Rewrite、MITM 等功能。FlClash 实际连接以设备日志为准。

[验证记录](maintenance/VALIDATION.md) · [规则来源及哈希](maintenance/manifest.json)

[lite]: https://raw.githubusercontent.com/QIAO1520/qiao-shadowrocket/main/clash/profiles/%E8%BD%BB%E9%87%8F%E7%89%88.js
[standard]: https://raw.githubusercontent.com/QIAO1520/qiao-shadowrocket/main/clash/profiles/%E5%B8%B8%E8%A7%84%E7%89%88.js
[office]: https://raw.githubusercontent.com/QIAO1520/qiao-shadowrocket/main/clash/profiles/%E5%85%AC%E5%8F%B8%E7%89%88.js
