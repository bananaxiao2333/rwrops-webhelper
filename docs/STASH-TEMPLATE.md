# Stash Template — 零依赖本地渲染模板

`docs/stash-template.html` 是一个**单文件、可离线打开**的仓库快照展示模板。视觉沿用本站设计 Token（深色 + 琥珀强调 + 等宽字体），但**不加载任何外部脚本、字体或 CDN**——朋友的程序把数据传进去，它就渲染出和网站一致的仓库详情，不需要访问或抓取本站。

## 一、最小用法

把 `stash-template.html` 放到任意位置（本地磁盘、你的程序资源目录都行），然后调用全局接口：

```js
// 传快照对象（JSON.parse 后的结果）
window.RWROPS_TEMPLATE.render(snapshot);

// 或者传 JSON 文本 / CSV 文本
window.RWROPS_TEMPLATE.render(jsonText);
window.RWROPS_TEMPLATE.render(csvText);

// 或者传 ArrayBuffer（UTF-8 编码的快照文本）
var buf = new TextEncoder().encode(JSON.stringify(snapshot)).buffer;
window.RWROPS_TEMPLATE.render(buf);
```

页面立刻显示完整仓库面板：账号/服务器/时间/种类/件数/容量、搜索、排序、分类、物品网格，点击物品可看详情。

## 二、API 一览

| 方法 | 作用 |
|---|---|
| `render(payload, opts?)` → `{meta, count}` | 传入数据并渲染。`opts`: `{lang, iconResolver, priceResolver}` |
| `clear()` | 清空，回到"等待数据"状态 |
| `setLang(lang)` / `getLang()` | 切换界面语言（`cn` / `en`） |
| `setIconResolver(fn)` | 设置图标解析器（下方说明） |
| `setPriceResolver(fn)` | 设置价格解析器（下方说明） |
| `on(event, fn)` → 取消订阅函数 | 监听事件：`render` / `langchange` / `itemclick` |
| `getSnapshot()` | 取回当前解析后的快照 |

另有简写 `window.renderStash(data, opts)` 等价于 `render`。

## 三、图标与价格（离线场景）

模板离线运行，**没有游戏数据包**，所以图标和价格需要宿主程序提供；不提供则显示类型占位符（W/P/C）和 `—`。

```js
window.RWROPS_TEMPLATE.render(snapshot, {
  lang: 'cn',
  // 返回图片 URL 或 data URL；模板直接放进 <img src>
  iconResolver: function (item) {
    return myIconMap[item.key] || null;   // item: {key,name,itemClass,resourceIndex,...}
  },
  // 返回单价（数字）
  priceResolver: function (item) {
    return myPriceMap[item.key] || 0;
  }
});
```

也可以后续单独设置：`setIconResolver(fn)` / `setPriceResolver(fn)`，设置后立即重绘。

## 四、iframe 场景（postMessage）

如果模板被 `<iframe>` 加载，也可以复用本站的注入协议：

```js
iframe.contentWindow.postMessage({
  channel: 'rwrops:stash', type: 'INJECT',
  lang: 'cn', payload: snapshot
}, '*');
```

模板收到 `INJECT` 会渲染并回 `ACK`；还支持 `PING`（回 `READY`）、`CLEAR`、`SET_LANG`。

## 五、事件

```js
window.RWROPS_TEMPLATE.on('render', function (e) {
  console.log(e.count, e.meta.account);
});
window.RWROPS_TEMPLATE.on('langchange', function (e) {
  console.log('language ->', e.lang);
});
window.RWROPS_TEMPLATE.on('itemclick', function (e) {
  console.log('clicked item', e.item.key);
});
```

## 六、数据格式

与本站仓库快照完全一致（就是那两种导出文件）：

```json
{
  "account": "ACCUTRON3",
  "server": "InvasionASIA3",
  "capturedLocal": "2026-11-18T21:05:22+08:00",
  "totalItems": 463, "uniqueItems": 51,
  "capacity": 500, "freeSlots": 37,
  "items": [
    { "key": "aav7_flare.projectile", "name": "AAV-G17/A1 Drop",
      "category": "投掷物与爆炸物", "itemClass": 1, "resourceIndex": 124, "amount": 79 }
  ]
}
```

CSV 用同样的列头（类别、道具名称（英文）、数量、游戏标识、道具类别编号、资源编号、账号、服务器、快照时间），直接传文本即可。

## 七、特点与限制

- **完全离线**：单文件、零依赖，双击即可打开，不发起任何网络请求
- **图标/价格靠注入**：默认占位符 + `—`，用 resolver 补全
- **详情为快照字段**：详情弹窗展示快照里已有的原始字段（名称、key、类别、类型、数量、资源编号），没有本站那套游戏数据可视化
- **语言两种**：`cn` / `en`，通过 `setLang` 或工具栏下拉切换
