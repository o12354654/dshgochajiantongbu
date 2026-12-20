window.__SOLUTIONS__ = {
  "generatedAt": "2026-12-20T19:14:30.546Z",
  "industries": [
    {
      "id": "education",
      "name": "教育备考",
      "desc": "语言学习、考试、论文写作类场景"
    },
    {
      "id": "ai-connect",
      "name": "AI 模型连接",
      "desc": "接入各家大模型与 AI 服务"
    },
    {
      "id": "knowledge",
      "name": "知识与上下文",
      "desc": "长期记忆、上下文管理、信息整理"
    },
    {
      "id": "personalize",
      "name": "个性化美化",
      "desc": "主题、界面、桌面伴侣等个性化场景"
    },
    {
      "id": "tools",
      "name": "效率工具",
      "desc": "插件发现、界面增强、下载管理等工具"
    },
    {
      "id": "productivity",
      "name": "生产力",
      "desc": "文件编辑、工作区等生产力场景"
    },
    {
      "id": "dev",
      "name": "开发运维",
      "desc": "浏览器控制、远程接入、模型开发"
    }
  ],
  "solutions": [
    {
      "id": "exam-prep",
      "name": "语言备考套装",
      "industry": "education",
      "industryName": "教育备考",
      "summary": "单词复习 + 上下文管理，适合语言类考试备考",
      "tags": [
        "备考",
        "英语",
        "词汇"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-09",
      "file": "education/exam-prep.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/education/exam-prep.json",
      "dsh": ">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0",
      "pluginCount": 2,
      "plugins": [
        {
          "name": "dsh-vocab-review",
          "version": "2.5.0",
          "title": "单词复习",
          "kind": "bundle"
        },
        {
          "name": "dsh-context",
          "version": "0.91.1",
          "title": "上下文管理",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-09T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"exam-prep\",\n    \"name\": \"语言备考套装\",\n    \"industry\": \"education\",\n    \"summary\": \"单词复习 + 上下文管理，适合语言类考试备考\",\n    \"tags\": [\"备考\", \"英语\", \"词汇\"],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-09\"\n  },\n  \"host\": { \"profile\": \"any\", \"dsh\": \">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0\" },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-vocab-review\",\n      \"version\": \"2.5.0\",\n      \"title\": \"单词复习\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"2.5.0\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-context\",\n      \"version\": \"0.91.1\",\n      \"title\": \"上下文管理\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.91.1\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "new-dsh-pro",
      "name": "0.3 进阶创作套装",
      "industry": "ai-connect",
      "industryName": "AI 模型连接",
      "summary": "界面动效 + 指纹识别 + RunningHub 工作流，0.3 专属的进阶玩法",
      "tags": [
        "0.3",
        "动效",
        "工作流"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "ai-connect/new-dsh-pro.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/ai-connect/new-dsh-pro.json",
      "dsh": ">=0.3.0-rc.2 <0.4.0-0",
      "pluginCount": 3,
      "plugins": [
        {
          "name": "@ratel-works/dsh-lumina",
          "version": "1.2.2",
          "title": "界面动效",
          "kind": "bundle"
        },
        {
          "name": "dsh-fingerprint",
          "version": "0.8.0",
          "title": "指纹识别",
          "kind": "bundle"
        },
        {
          "name": "dsh-runninghub-plugin",
          "version": "0.3.3",
          "title": "RunningHub 工作流",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"new-dsh-pro\",\n    \"name\": \"0.3 进阶创作套装\",\n    \"industry\": \"ai-connect\",\n    \"summary\": \"界面动效 + 指纹识别 + RunningHub 工作流，0.3 专属的进阶玩法\",\n    \"tags\": [\n      \"0.3\",\n      \"动效\",\n      \"工作流\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.3.0-rc.2 <0.4.0-0\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"@ratel-works/dsh-lumina\",\n      \"version\": \"1.2.2\",\n      \"title\": \"界面动效\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"1.2.2\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-fingerprint\",\n      \"version\": \"0.8.0\",\n      \"title\": \"指纹识别\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.8.0\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-runninghub-plugin\",\n      \"version\": \"0.3.3\",\n      \"title\": \"RunningHub 工作流\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.3.3\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "model-connect",
      "name": "订阅模型接入套装",
      "industry": "ai-connect",
      "industryName": "AI 模型连接",
      "summary": "ChatGPT 订阅免 Key 接入 + TokenDance 聚合网关，一次接好多家模型",
      "tags": [
        "模型",
        "订阅",
        "接入"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "ai-connect/model-connect.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/ai-connect/model-connect.json",
      "dsh": ">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0",
      "pluginCount": 2,
      "plugins": [
        {
          "name": "dsh-codex-official-adapter",
          "version": "0.1.8",
          "title": "ChatGPT 订阅接入",
          "kind": "bundle"
        },
        {
          "name": "onekey-models",
          "version": "0.1.0",
          "title": "TokenDance 网关",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"model-connect\",\n    \"name\": \"订阅模型接入套装\",\n    \"industry\": \"ai-connect\",\n    \"summary\": \"ChatGPT 订阅免 Key 接入 + TokenDance 聚合网关，一次接好多家模型\",\n    \"tags\": [\n      \"模型\",\n      \"订阅\",\n      \"接入\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-codex-official-adapter\",\n      \"version\": \"0.1.8\",\n      \"title\": \"ChatGPT 订阅接入\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.1.8\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"onekey-models\",\n      \"version\": \"0.1.0\",\n      \"title\": \"TokenDance 网关\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.1.0\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "model-connectors",
      "name": "AI 模型连接套装",
      "industry": "ai-connect",
      "industryName": "AI 模型连接",
      "summary": "一次接入多家模型，按需要切换，不用逐个找",
      "tags": [
        "AI",
        "模型",
        "接入"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-09",
      "file": "ai-connect/model-connectors.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/ai-connect/model-connectors.json",
      "dsh": ">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0",
      "pluginCount": 4,
      "plugins": [
        {
          "name": "dsh-connect-doubao",
          "version": "0.8.4",
          "title": "豆包接入",
          "kind": "bundle"
        },
        {
          "name": "dsh-connect-workbuddy",
          "version": "5.38.10",
          "title": "WorkBuddy 接入",
          "kind": "bundle"
        },
        {
          "name": "dsh-connect-trae",
          "version": "4.19.13",
          "title": "Trae 接入",
          "kind": "bundle"
        },
        {
          "name": "dsh-connect-opencode-free",
          "version": "0.5.3",
          "title": "OpenCode 免费接入",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-09T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"model-connectors\",\n    \"name\": \"AI 模型连接套装\",\n    \"industry\": \"ai-connect\",\n    \"summary\": \"一次接入多家模型，按需要切换，不用逐个找\",\n    \"tags\": [\"AI\", \"模型\", \"接入\"],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-09\"\n  },\n  \"host\": { \"profile\": \"any\", \"dsh\": \">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0\" },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-connect-doubao\",\n      \"version\": \"0.8.4\",\n      \"title\": \"豆包接入\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.8.4\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-connect-workbuddy\",\n      \"version\": \"5.38.10\",\n      \"title\": \"WorkBuddy 接入\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"5.38.10\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-connect-trae\",\n      \"version\": \"4.19.13\",\n      \"title\": \"Trae 接入\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"4.19.13\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-connect-opencode-free\",\n      \"version\": \"0.5.3\",\n      \"title\": \"OpenCode 免费接入\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.5.3\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "knowledge-memory",
      "name": "本地知识库套装",
      "industry": "knowledge",
      "industryName": "知识与上下文",
      "summary": "本地优先的 RAG 知识库 + 长程上下文清洗，让资料可引用、对话不崩坏",
      "tags": [
        "知识库",
        "RAG",
        "上下文"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "knowledge/knowledge-memory.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/knowledge/knowledge-memory.json",
      "dsh": ">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0",
      "pluginCount": 2,
      "plugins": [
        {
          "name": "local-knowledge-base",
          "version": "1.0.4",
          "title": "本地知识库",
          "kind": "bundle"
        },
        {
          "name": "dsh-context-sanitizer",
          "version": "1.1.4",
          "title": "上下文清洗",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"knowledge-memory\",\n    \"name\": \"本地知识库套装\",\n    \"industry\": \"knowledge\",\n    \"summary\": \"本地优先的 RAG 知识库 + 长程上下文清洗，让资料可引用、对话不崩坏\",\n    \"tags\": [\n      \"知识库\",\n      \"RAG\",\n      \"上下文\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"local-knowledge-base\",\n      \"version\": \"1.0.4\",\n      \"title\": \"本地知识库\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"1.0.4\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-context-sanitizer\",\n      \"version\": \"1.1.4\",\n      \"title\": \"上下文清洗\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"1.1.4\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "session-hygiene",
      "name": "会话整理套装",
      "industry": "knowledge",
      "industryName": "知识与上下文",
      "summary": "清理碎句循环 + 结构化会话管理，长会话保持干净",
      "tags": [
        "会话",
        "整理",
        "上下文"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "knowledge/session-hygiene.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/knowledge/session-hygiene.json",
      "dsh": ">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0",
      "pluginCount": 2,
      "plugins": [
        {
          "name": "dsh-session-detox",
          "version": "0.3.3",
          "title": "碎句清理",
          "kind": "bundle"
        },
        {
          "name": "dsh-session-conductor",
          "version": "1.5.9",
          "title": "会话管理",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"session-hygiene\",\n    \"name\": \"会话整理套装\",\n    \"industry\": \"knowledge\",\n    \"summary\": \"清理碎句循环 + 结构化会话管理，长会话保持干净\",\n    \"tags\": [\n      \"会话\",\n      \"整理\",\n      \"上下文\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-session-detox\",\n      \"version\": \"0.3.3\",\n      \"title\": \"碎句清理\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.3.3\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-session-conductor\",\n      \"version\": \"1.5.9\",\n      \"title\": \"会话管理\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"1.5.9\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "memory-context",
      "name": "记忆与上下文套装",
      "industry": "knowledge",
      "industryName": "知识与上下文",
      "summary": "长期记忆 + 上下文 + 积分管理，让 DSH 跨会话记住事",
      "tags": [
        "记忆",
        "上下文",
        "积分"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-09",
      "file": "knowledge/memory-context.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/knowledge/memory-context.json",
      "dsh": ">=0.2.1-rc.3 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0",
      "pluginCount": 3,
      "plugins": [
        {
          "name": "dsh-hermes-memory",
          "version": "2.1.0",
          "title": "长期记忆",
          "kind": "bundle"
        },
        {
          "name": "dsh-context",
          "version": "0.91.1",
          "title": "上下文管理",
          "kind": "bundle"
        },
        {
          "name": "dsh-tokenbank",
          "version": "0.3.18",
          "title": "积分管理",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-09T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"memory-context\",\n    \"name\": \"记忆与上下文套装\",\n    \"industry\": \"knowledge\",\n    \"summary\": \"长期记忆 + 上下文 + 积分管理，让 DSH 跨会话记住事\",\n    \"tags\": [\"记忆\", \"上下文\", \"积分\"],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-09\"\n  },\n  \"host\": { \"profile\": \"any\", \"dsh\": \">=0.2.1-rc.3 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0\" },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-hermes-memory\",\n      \"version\": \"2.1.0\",\n      \"title\": \"长期记忆\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"2.1.0\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-context\",\n      \"version\": \"0.91.1\",\n      \"title\": \"上下文管理\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.91.1\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-tokenbank\",\n      \"version\": \"0.3.18\",\n      \"title\": \"积分管理\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.3.18\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "new-dsh-style",
      "name": "0.3 新界面美化套装",
      "industry": "personalize",
      "industryName": "个性化美化",
      "summary": "明日方舟主题 + 会话导航，适配 0.3 的新界面",
      "tags": [
        "美化",
        "主题",
        "0.3"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "personalize/new-dsh-style.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/personalize/new-dsh-style.json",
      "dsh": ">=0.3.0-rc.2 <0.4.0-0",
      "pluginCount": 2,
      "plugins": [
        {
          "name": "dsh-arknights-skins",
          "version": "0.3.3",
          "title": "明日方舟主题",
          "kind": "bundle"
        },
        {
          "name": "dsh-session-navigator",
          "version": "1.4.1",
          "title": "会话导航",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"new-dsh-style\",\n    \"name\": \"0.3 新界面美化套装\",\n    \"industry\": \"personalize\",\n    \"summary\": \"明日方舟主题 + 会话导航，适配 0.3 的新界面\",\n    \"tags\": [\n      \"美化\",\n      \"主题\",\n      \"0.3\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.3.0-rc.2 <0.4.0-0\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-arknights-skins\",\n      \"version\": \"0.3.3\",\n      \"title\": \"明日方舟主题\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.3.3\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-session-navigator\",\n      \"version\": \"1.4.1\",\n      \"title\": \"会话导航\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"1.4.1\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "theme-huaqiu",
      "name": "秋丘主题套装",
      "industry": "personalize",
      "industryName": "个性化美化",
      "summary": "一套完整替换界面的中文主题，明暗皆宜",
      "tags": [
        "美化",
        "主题",
        "中文"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "personalize/theme-huaqiu.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/personalize/theme-huaqiu.json",
      "dsh": ">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0",
      "pluginCount": 1,
      "plugins": [
        {
          "name": "@huaqiu/dsh-ui-theme-huaqiu",
          "version": "0.8.21",
          "title": "秋丘主题",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"theme-huaqiu\",\n    \"name\": \"秋丘主题套装\",\n    \"industry\": \"personalize\",\n    \"summary\": \"一套完整替换界面的中文主题，明暗皆宜\",\n    \"tags\": [\n      \"美化\",\n      \"主题\",\n      \"中文\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"@huaqiu/dsh-ui-theme-huaqiu\",\n      \"version\": \"0.8.21\",\n      \"title\": \"秋丘主题\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.8.21\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "desktop-style",
      "name": "桌面伴侣套装",
      "industry": "personalize",
      "industryName": "个性化美化",
      "summary": "桌面女友 + 设置项自由排序，把 DSH 变成自己的样子",
      "tags": [
        "美化",
        "桌面",
        "个性化"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "personalize/desktop-style.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/personalize/desktop-style.json",
      "dsh": ">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0",
      "pluginCount": 2,
      "plugins": [
        {
          "name": "dsh-her",
          "version": "0.11.0",
          "title": "桌面女友",
          "kind": "bundle"
        },
        {
          "name": "dsh-settings-nav-order",
          "version": "1.0.0",
          "title": "设置项重排",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"desktop-style\",\n    \"name\": \"桌面伴侣套装\",\n    \"industry\": \"personalize\",\n    \"summary\": \"桌面女友 + 设置项自由排序，把 DSH 变成自己的样子\",\n    \"tags\": [\n      \"美化\",\n      \"桌面\",\n      \"个性化\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-her\",\n      \"version\": \"0.11.0\",\n      \"title\": \"桌面女友\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.11.0\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-settings-nav-order\",\n      \"version\": \"1.0.0\",\n      \"title\": \"设置项重排\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"1.0.0\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "plugin-finder",
      "name": "插件发现套装",
      "industry": "tools",
      "industryName": "效率工具",
      "summary": "创作灵感库 + 本机 Agent 值守台，发现插件并看清谁在跑",
      "tags": [
        "插件",
        "发现",
        "值守"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "tools/plugin-finder.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/tools/plugin-finder.json",
      "dsh": ">=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.3.0-rc.3",
      "pluginCount": 2,
      "plugins": [
        {
          "name": "@beacon-ai-labs/dsh-explore",
          "version": "0.6.15",
          "title": "创作灵感库",
          "kind": "bundle"
        },
        {
          "name": "dsh-plugin-tower",
          "version": "0.12.16",
          "title": "Agent 值守台",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"plugin-finder\",\n    \"name\": \"插件发现套装\",\n    \"industry\": \"tools\",\n    \"summary\": \"创作灵感库 + 本机 Agent 值守台，发现插件并看清谁在跑\",\n    \"tags\": [\n      \"插件\",\n      \"发现\",\n      \"值守\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.3.0-rc.3\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"@beacon-ai-labs/dsh-explore\",\n      \"version\": \"0.6.15\",\n      \"title\": \"创作灵感库\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.6.15\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-plugin-tower\",\n      \"version\": \"0.12.16\",\n      \"title\": \"Agent 值守台\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.12.16\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "ui-registry",
      "name": "界面增强套装",
      "industry": "tools",
      "industryName": "效率工具",
      "summary": "聚合插件发现 + 下载中心，管理插件与导出文件",
      "tags": [
        "界面",
        "插件",
        "下载"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "tools/ui-registry.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/tools/ui-registry.json",
      "dsh": ">=0.2.2-rc.1 <0.3.0-0",
      "pluginCount": 2,
      "plugins": [
        {
          "name": "@stolyarovmn/dsh-ui-registry-aggregator",
          "version": "0.5.3",
          "title": "插件发现聚合",
          "kind": "bundle"
        },
        {
          "name": "dsh-export-center",
          "version": "1.0.0",
          "title": "下载中心",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"ui-registry\",\n    \"name\": \"界面增强套装\",\n    \"industry\": \"tools\",\n    \"summary\": \"聚合插件发现 + 下载中心，管理插件与导出文件\",\n    \"tags\": [\n      \"界面\",\n      \"插件\",\n      \"下载\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.2.2-rc.1 <0.3.0-0\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"@stolyarovmn/dsh-ui-registry-aggregator\",\n      \"version\": \"0.5.3\",\n      \"title\": \"插件发现聚合\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.5.3\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-export-center\",\n      \"version\": \"1.0.0\",\n      \"title\": \"下载中心\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"1.0.0\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "file-workspace",
      "name": "文件工作流套装",
      "industry": "productivity",
      "industryName": "生产力",
      "summary": "右侧栏直接编辑文本文件 + 文件管理，工作区文件随手处理",
      "tags": [
        "文件",
        "编辑",
        "工作区"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "productivity/file-workspace.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/productivity/file-workspace.json",
      "dsh": ">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0",
      "pluginCount": 2,
      "plugins": [
        {
          "name": "dsh-workspace-editor",
          "version": "1.0.0",
          "title": "文件编辑",
          "kind": "bundle"
        },
        {
          "name": "@lolkda/dsh-file-manager",
          "version": "0.6.5",
          "title": "文件管理",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"file-workspace\",\n    \"name\": \"文件工作流套装\",\n    \"industry\": \"productivity\",\n    \"summary\": \"右侧栏直接编辑文本文件 + 文件管理，工作区文件随手处理\",\n    \"tags\": [\n      \"文件\",\n      \"编辑\",\n      \"工作区\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-workspace-editor\",\n      \"version\": \"1.0.0\",\n      \"title\": \"文件编辑\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"1.0.0\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"@lolkda/dsh-file-manager\",\n      \"version\": \"0.6.5\",\n      \"title\": \"文件管理\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.6.5\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "browser-tools",
      "name": "浏览器控制套装",
      "industry": "dev",
      "industryName": "开发运维",
      "summary": "在 DSH 里操控本机 Chrome：标签页、快照、截图、填表",
      "tags": [
        "浏览器",
        "自动化",
        "Chrome"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "dev/browser-tools.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/dev/browser-tools.json",
      "dsh": ">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0",
      "pluginCount": 1,
      "plugins": [
        {
          "name": "@chendaleiq/dsh-chrome",
          "version": "0.1.3",
          "title": "Chrome 控制",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"browser-tools\",\n    \"name\": \"浏览器控制套装\",\n    \"industry\": \"dev\",\n    \"summary\": \"在 DSH 里操控本机 Chrome：标签页、快照、截图、填表\",\n    \"tags\": [\n      \"浏览器\",\n      \"自动化\",\n      \"Chrome\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.2.1-rc.2 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"@chendaleiq/dsh-chrome\",\n      \"version\": \"0.1.3\",\n      \"title\": \"Chrome 控制\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.1.3\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    },
    {
      "id": "dev-remote",
      "name": "远程与模型开发套装",
      "industry": "dev",
      "industryName": "开发运维",
      "summary": "远程接入 + 模型开发辅助，适合折腾模型与多端协同",
      "tags": [
        "远程",
        "开发",
        "模型"
      ],
      "author": "dsh-go-plugin-sync",
      "updated": "2026-12-21",
      "file": "dev/dev-remote.json",
      "downloadUrl": "https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/dev/dev-remote.json",
      "dsh": ">=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.3.0-rc.5",
      "pluginCount": 2,
      "plugins": [
        {
          "name": "dsh-remote",
          "version": "2.0.1",
          "title": "远程控制",
          "kind": "bundle"
        },
        {
          "name": "dsh-models-dev",
          "version": "0.1.10",
          "title": "模型开发",
          "kind": "bundle"
        }
      ],
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-21T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"dev-remote\",\n    \"name\": \"远程与模型开发套装\",\n    \"industry\": \"dev\",\n    \"summary\": \"远程接入 + 模型开发辅助，适合折腾模型与多端协同\",\n    \"tags\": [\n      \"远程\",\n      \"开发\",\n      \"模型\"\n    ],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-21\"\n  },\n  \"host\": {\n    \"profile\": \"any\",\n    \"dsh\": \">=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.3.0-rc.5\"\n  },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-remote\",\n      \"version\": \"2.0.1\",\n      \"title\": \"远程控制\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"2.0.1\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-models-dev\",\n      \"version\": \"0.1.10\",\n      \"title\": \"模型开发\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.1.10\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    }
  ]
};
