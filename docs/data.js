window.__SOLUTIONS__ = {
  "generatedAt": "2026-12-13T10:03:10.355Z",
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
      "dsh": ">=0.2.0",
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
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-09T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"exam-prep\",\n    \"name\": \"语言备考套装\",\n    \"industry\": \"education\",\n    \"summary\": \"单词复习 + 上下文管理，适合语言类考试备考\",\n    \"tags\": [\"备考\", \"英语\", \"词汇\"],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-09\"\n  },\n  \"host\": { \"profile\": \"any\", \"dsh\": \">=0.2.0\" },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-vocab-review\",\n      \"version\": \"2.5.0\",\n      \"title\": \"单词复习\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"2.5.0\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-context\",\n      \"version\": \"0.91.1\",\n      \"title\": \"上下文管理\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.91.1\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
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
      "dsh": "",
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
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-09T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"model-connectors\",\n    \"name\": \"AI 模型连接套装\",\n    \"industry\": \"ai-connect\",\n    \"summary\": \"一次接入多家模型，按需要切换，不用逐个找\",\n    \"tags\": [\"AI\", \"模型\", \"接入\"],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-09\"\n  },\n  \"host\": { \"profile\": \"any\" },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-connect-doubao\",\n      \"version\": \"0.8.4\",\n      \"title\": \"豆包接入\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.8.4\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-connect-workbuddy\",\n      \"version\": \"5.38.10\",\n      \"title\": \"WorkBuddy 接入\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"5.38.10\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-connect-trae\",\n      \"version\": \"4.19.13\",\n      \"title\": \"Trae 接入\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"4.19.13\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-connect-opencode-free\",\n      \"version\": \"0.5.3\",\n      \"title\": \"OpenCode 免费接入\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.5.3\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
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
      "dsh": ">=0.2.1-rc.3",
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
      "raw": "{\n  \"v\": 1,\n  \"generator\": \"dsh-solution-market\",\n  \"exportedAt\": \"2026-12-09T00:00:00.000Z\",\n  \"solution\": {\n    \"id\": \"memory-context\",\n    \"name\": \"记忆与上下文套装\",\n    \"industry\": \"knowledge\",\n    \"summary\": \"长期记忆 + 上下文 + 积分管理，让 DSH 跨会话记住事\",\n    \"tags\": [\"记忆\", \"上下文\", \"积分\"],\n    \"author\": \"dsh-go-plugin-sync\",\n    \"updated\": \"2026-12-09\"\n  },\n  \"host\": { \"profile\": \"any\", \"dsh\": \">=0.2.1-rc.3\" },\n  \"plugins\": [\n    {\n      \"name\": \"dsh-hermes-memory\",\n      \"version\": \"2.1.0\",\n      \"title\": \"长期记忆\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"2.1.0\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-context\",\n      \"version\": \"0.91.1\",\n      \"title\": \"上下文管理\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.91.1\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    },\n    {\n      \"name\": \"dsh-tokenbank\",\n      \"version\": \"0.3.18\",\n      \"title\": \"积分管理\",\n      \"hash\": null,\n      \"relDir\": null,\n      \"depSpec\": \"0.3.18\",\n      \"kind\": \"bundle\",\n      \"installed\": false\n    }\n  ]\n}\n"
    }
  ]
};
