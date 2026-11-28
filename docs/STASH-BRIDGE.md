# Stash Bridge — 容器页面向面板注入仓库数据

这个站点提供一个**沉浸式仓库页** `/stash`：整页只有仓库详情，没有顶栏、侧边栏和底部，适合被别的页面用 `<iframe>` 嵌进去当面板。它**先加载、后由容器推送数据**——容器不必把快照塞进 URL，只要调用一个 JS 接口，数据到了就铺满显示。

> iframe 直接指向 `https://你的域名/stash`（不带 `pkg`，用默认数据包 = 全部数据）。打开时先显示"等待注入"状态，数据一到立即换成仓库详情。

另外还有一个**玩家自助入口**：工具 → 仓库查看器（`/tools/stash`），玩家可以自己上传 `.json` / `.csv` 快照查看内容（搜索、排序、语言切换、点物品看详情、导入摊位都能用），不需要容器注入。

## 一、最快上手（同源，直接调函数）

如果容器页面和本站点**同源**（同一个域名/端口），最简单：等 iframe 加载完，直接调用它暴露的全局函数。

```html
<iframe id="panel" src="https://你的域名/stash"></iframe>
<script>
  const frame = document.getElementById("panel");
  frame.addEventListener("load", () => {
    // snapshot 就是快照 JSON 解析后的对象，或 CSV/JSON 原始文本
    frame.contentWindow.RWROPS_STASH.inject(snapshot).then(
      () => console.log("注入成功"),
      (err) => console.error("注入失败", err)
    );
  });
</script>
```

`RWROPS_STASH` 还提供：

| 方法 | 作用 |
|---|---|
| `inject(payload)` → Promise | 注入快照，返回 Promise（成功 resolve，失败 reject） |
| `clear()` | 关闭面板、清空数据 |
| `isReady()` → boolean | 桥接是否已安装 |
| `subscribe(fn)` → 取消订阅函数 | 同源下监听快照变化 |

## 二、通用方式（跨域，postMessage）

容器和面板**不同源**时用这套。面板加载完成后会主动向父页面发一条 `READY`；父页面收到后再注入，避免时序问题。

```html
<iframe id="panel" src="https://rwrops.b.rwr-infra.uk/stash?stashOrigins=*"></iframe>
<script>
  const CHANNEL = "rwrops:stash";
  const frame = document.getElementById("panel");

  // 1) 等面板说 READY，再推数据（关键：解决"先打开再注入"的时序）
  window.addEventListener("message", (e) => {
    if (e.origin !== "https://rwrops.b.rwr-infra.uk") return;
    const m = e.data;
    if (!m || m.channel !== CHANNEL) return;

    if (m.type === "READY") {
      frame.contentWindow.postMessage({
        channel: CHANNEL,
        type: "INJECT",
        requestId: String(Date.now()),
        payload: snapshot,          // 见下方"payload 支持的三种形式"
      }, "https://rwrops.b.rwr-infra.uk");
    }
    if (m.type === "ACK")    console.log("已注入", m.meta);
    if (m.type === "ERROR")  console.error("注入失败", m.error);
  });

  // 2) 面板已就绪但你想主动探测时，可发 PING，面板会回 READY
  // frame.contentWindow.postMessage({ channel: CHANNEL, type: "PING" }, "*");
</script>
```

> **安全说明**：面板默认只接受同源父窗口的消息。跨域接入必须显式声明允许的来源，二选一：
> - iframe URL 加参数：`?stashOrigins=https://你的容器域名`
>   （多个用逗号分隔，或写 `*` 接受任意来源）
> - 在面板脚本执行前设置：`window.RWROPS_STASH_ALLOWED_ORIGINS = ["https://你的容器域名"]`

## 三、payload 支持的三种形式

`inject(payload)` 或 postMessage 的 `payload` 可以是：

1. **JSON 文本**：快照 `.json` 文件的完整内容（字符串）。
2. **CSV 文本**：快照 `.csv` 文件的完整内容（字符串），自动识别格式。
3. **对象**：已经 `JSON.parse` 过的快照对象（含 `items` 数组）。也支持 `{ data: ... }` 包装。
4. **ArrayBuffer / Uint8Array（Transferable）**：UTF-8 编码后的快照字节，通过 postMessage 第三参移交，零拷贝。适合大快照。
5. **远程 URL**：`{ url: "https://…/stash.json" }`，面板自己去 fetch（**该地址必须允许 CORS**）。

### 用 Transferable 传递（零拷贝）

```js
const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
const buffer = bytes.buffer;
iframe.contentWindow.postMessage({
  channel: 'rwrops:stash', type: 'INJECT',
  lang: 'cn',                 // 可选：指定面板显示语言
  payload: buffer
}, targetOrigin, [buffer]);   // ← 第三参移交 buffer 所有权
```

移交后父页面不能再访问该 buffer；面板侧解码成文本再解析，格式、校验逻辑与文本方式完全一致。

示例：

```js
// 文本
RWROPS_STASH.inject('{"account":"ACCUTRON3","items":[...]}');

// 对象
RWROPS_STASH.inject({ account: "ACCUTRON3", items: [/* ... */] });

// 远程文件
RWROPS_STASH.inject({ url: "https://cdn.example.com/stash.json" });
```

## 四、消息协议速查

| 方向 | type | 说明 |
|---|---|---|
| 面板 → 容器 | `READY` | 桥接就绪（安装后自动发一次；收到 `PING` 也会回） |
| 容器 → 面板 | `PING` | 探测就绪 |
| 容器 → 面板 | `INJECT` | 注入数据，携带 `payload`、可选 `lang` 和 `requestId` |
| 容器 → 面板 | `SET_LANG` | 切换面板语言，携带 `lang`（如 `cn` / `en`） |
| 容器 → 面板 | `CLEAR` | 关闭面板并清空数据 |
| 面板 → 容器 | `ACK` | 注入成功，回传 `requestId` 和摘要 `meta`（含 `lang`） |
| 面板 → 容器 | `ERROR` | 解析失败，回传 `requestId` 和 `error` |
| 面板 → 容器 | `LANG_CHANGED` | 用户在面板内切换了语言，回传 `lang` |

所有消息都带 `channel: "rwrops:stash"`。

## 四·补、语言控制

三种方式，按场景选：

1. **注入时指定**：`INJECT` 消息带 `lang: "cn"`，或 payload 用 `{ data: 快照, lang: "cn" }`。面板应用后 `ACK.meta.lang` 会回传确认。
2. **单独切换**：容器随时发 `{ type: "SET_LANG", lang: "de" }`；同源时也可 `iframe.contentWindow.RWROPS_STASH.setLang("de")`。
3. **面板内切换 / 同步回容器**：面板工具栏有语言下拉，用户切换后会发 `LANG_CHANGED`，容器监听它即可保持两边一致。

语言值用站点的 locale 代码：`en / cn / de / ru / es / fr`（以及数据包里的其他语言）。切换只影响 UI 文案和道具名翻译，不影响数据本身。

## 五、快照数据格式

和摆摊生成器导入的是同一种仓库快照：

```json
{
  "capturedUtc": "2026-11-18T13:05:22+00:00",
  "capturedLocal": "2026-11-18T21:05:22+08:00",
  "account": "ACCUTRON3",
  "server": "InvasionASIA3",
  "totalItems": 463,
  "uniqueItems": 51,
  "capacity": 500,
  "freeSlots": 37,
  "items": [
    { "key": "aav7_flare.projectile", "name": "AAV-G17/A1 Drop", "category": "投掷物与爆炸物", "itemClass": 1, "resourceIndex": 124, "amount": 79 }
  ]
}
```

关键字段：`key` 是游戏数据里的完整标识，`itemClass` 映射道具类型（0 武器 / 1 弹丸 / 3 携带物），`amount` 是数量。面板会用 `key` 匹配游戏数据补全图标和价格。CSV 的列头与快照导出一致，直接传文本即可。

## 六、注意事项

- **`/stash` 是专用沉浸式路由**，没有导航栏；直接打开且不注入数据时会停在"等待注入"状态。若想让整个站点任意页都能弹出仓库面板，给根路径 `/` 注入数据即可（会以上层弹窗形式展示）。
- **数据只在当前页面内存里**，刷新即消失；需要持久化请容器自己保存并在下次 `READY` 时重新注入。
- **图标和价格来自当前数据包**，URL 上带 `?pkg=` 可指定（如 `?pkg=man_vs_world`）；快照投影到不同数据包时，匹配不到的物品会显示 `?` 图标、无价格。
- **点击任意物品卡片可打开完整详情弹窗**（复用站点的 Detail 组件：属性、可视化、数据表全都在）；按 Esc 或右上角按钮关闭。只有匹配到游戏数据的物品才可点击。
- 面板里的「导入摊位」会把快照物品写入本站点 localStorage 并跳到摆摊生成器。
- 如果容器把 iframe 地址写死，记得把 `?stashOrigins=` 一起带上，否则跨域消息会被拒绝。
