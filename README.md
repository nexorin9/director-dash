# DirectorDash - 院长管理驾驶舱

## 项目概述

院长管理驾驶舱 — 集成 HIS 业务量、质控系统评分、患者满意度三个数据源，用雷达图、趋势图、异常标记帮助院长快速定位问题科室，支持钻取下钻和历史对比。

## 技术栈

- 后端: Node.js/TypeScript + Express
- 前端: TypeScript + ECharts 5
- 数据: CSV 轻量导入
- 部署: Docker + 单页 HTML

## 核心模块

1. 数据适配层 (src/data-adapter/) — 读取 HIS/质控/满意度 CSV
2. API 服务层 (src/api/) — Express REST API
3. 前端可视化层 (web/) — ECharts 雷达图+趋势图
4. CLI 工具层 (cli/) — 数据导入

## 功能特性

### 已实现
- 多科室雷达图对比
- 指标趋势折线图（近12个月）
- 异常科室智能标记（±2σ 检测）
- 科室钻取详情页
- 数据导入 CLI 工具
- 响应式大屏布局（适配院长室展示）
- 实时时钟与数据刷新
- 科室排行榜（业务量TOP5/质控进步TOP5/满意度TOP5）

### 规划中
- 多语言国际化支持
- 数据定期自动同步
- 移动端适配优化
- 微信/钉钉企业号集成

## 快速开始

### 前置要求

- Node.js 18+
- npm 9+

### 安装与启动

```bash
# 1. 克隆项目后，进入项目目录
cd director-dash

# 2. 安装依赖
npm install

# 3. 配置环境变量（可选，默认使用内置配置）
cp .env.example .env

# 4. 启动 API 服务（开发模式，热重载）
npm run api:dev
# API 服务地址: http://localhost:3000

# 5. 启动前端（另一个终端窗口）
npm run web:dev
# 前端访问地址: http://localhost:8080

# 6. 打开浏览器访问 http://localhost:8080 查看驾驶舱
```

### 数据导入

```bash
# 导入示例数据（演示用）
npm run cli:import -- --his data/his-metrics.csv --quality data/quality-scores.csv --satisfaction data/satisfaction.csv

# 查看已导入数据摘要
npm run cli:import -- --list

# 导入自定义 CSV 文件
npm run cli:import -- --his /path/to/your/his-data.csv --quality /path/to/your/quality-data.csv --satisfaction /path/to/your/satisfaction-data.csv
```

### Docker 部署

```bash
# 构建并启动所有服务
docker-compose up -d

# 访问应用
# API: http://localhost:3000
# 前端: http://localhost:8080
```

### API 健康检查

```bash
curl http://localhost:3000/api/health
```

预期响应：
```json
{"status":"ok","service":"DirectorDash API","timestamp":"2026-04-05T00:00:00.000Z"}
```

## 数据格式

详见 `data/METRICS_SPEC.md`

## API 接口

### 基础信息

| 项 | 说明 |
|----|------|
| 基础 URL | `http://localhost:3000/api` |
| 响应格式 | JSON |
| 认证 | 无（本地部署使用） |

### 接口列表

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/health` | 健康检查 |
| GET | `/departments` | 获取所有科室列表 |
| GET | `/metrics/all` | 获取所有科室综合指标（含异常标记） |
| GET | `/departments/:name` | 获取单科室钻取详情 |
| GET | `/alerts` | 获取当前异常科室告警列表 |
| GET | `/trends/:department` | 获取科室历史趋势（近12月） |
| GET | `/export` | 导出全部数据为 CSV |

### 接口详情

#### GET /health
健康检查接口，返回服务状态。

```bash
curl http://localhost:3000/api/health
```

响应：
```json
{
  "status": "ok",
  "service": "DirectorDash API",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

#### GET /departments
返回所有科室名称列表。

```bash
curl http://localhost:3000/api/departments
```

响应：
```json
{
  "departments": [
    "内科",
    "外科",
    "儿科",
    "妇产科",
    "骨科",
    "神经内科",
    "眼科",
    "口腔科",
    "急诊科",
    "ICU"
  ]
}
```

#### GET /metrics/all
返回所有科室综合指标（业务量+质控+满意度），包含异常标记。

```bash
curl http://localhost:3000/api/metrics/all
```

响应（节选）：
```json
{
  "departments": [
    {
      "department": "内科",
      "period": "2024-01",
      "his": {
        "outpatientVisits": 8500,
        "inpatientVisits": 320,
        "avgCost": 385.5,
        "avgStayDays": 8.2,
        "bedOccupancyRate": 92.3
      },
      "quality": {
        "medicalRecordScore": 88.5,
        "drugRatio": 32.1,
        "materialRatio": 12.3,
        "infectionRate": 0.8
      },
      "satisfaction": {
        "satisfactionScore": 86.2,
        "complaintRate": 0.5
      },
      "alerts": [
        { "indicator": "drugRatio", "level": "warning", "sigma": 2.1 }
      ]
    }
  ],
  "generatedAt": "2024-01-15T10:30:00.000Z"
}
```

#### GET /departments/:name
获取指定科室的钻取详情，包含综合指标和历史趋势。

```bash
curl http://localhost:3000/api/departments/内科
```

响应：
```json
{
  "department": "内科",
  "current": {
    "his": { "outpatientVisits": 8500, "inpatientVisits": 320, ... },
    "quality": { "medicalRecordScore": 88.5, ... },
    "satisfaction": { "satisfactionScore": 86.2, ... }
  },
  "history": [
    { "month": "2023-02", "his": {...}, "quality": {...}, "satisfaction": {...} },
    ...
  ]
}
```

#### GET /alerts
返回当前异常科室和异常指标列表。

```bash
curl http://localhost:3000/api/alerts
```

响应：
```json
{
  "alerts": [
    {
      "department": "内科",
      "indicator": "drugRatio",
      "value": 35.2,
      "threshold": 32.5,
      "sigma": 2.3,
      "level": "warning",
      "direction": "high"
    }
  ],
  "summary": {
    "total": 1,
    "warning": 1,
    "critical": 0
  }
}
```

#### GET /trends/:department
获取指定科室各指标近12个月趋势数据。

```bash
curl "http://localhost:3000/api/trends/内科"
```

响应：
```json
{
  "department": "内科",
  "periods": [
    { "month": "2023-02", "his": {...}, "quality": {...}, "satisfaction": {...} },
    { "month": "2023-03", "his": {...}, "quality": {...}, "satisfaction": {...} },
    ...
  ]
}
```

#### GET /export
导出全部数据的 CSV 格式下载。

```bash
curl -O http://localhost:3000/api/export?format=csv
```

详细接口文档见 `docs/API.md`

## 目录结构

```
director-dash/
├── src/
│   ├── data-adapter/    # 数据适配层
│   └── api/             # API 服务层
├── web/                 # 前端可视化
├── cli/                 # CLI 工具
├── data/                # 数据和配置
├── docs/                # 文档
└── ...
```

## License

MIT

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
