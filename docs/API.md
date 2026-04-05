# DirectorDash API 接口文档

## 概述

院长管理驾驶舱 API 服务，提供医院业务数据查询、异常告警、趋势分析等 RESTful 接口。

**基础 URL**: `http://localhost:3000/api`

**响应格式**: JSON

**认证**: 无（本地部署使用）

---

## 目录

- [健康检查](#健康检查)
- [科室管理](#科室管理)
- [综合指标](#综合指标)
- [异常告警](#异常告警)
- [系统配置](#系统配置)

---

## 健康检查

### GET /health

服务健康检查接口，返回服务状态和启动时间。

**请求示例**

```bash
curl http://localhost:3000/api/health
```

**响应**

```json
{
  "status": "ok",
  "service": "DirectorDash API",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| status | string | 服务状态，`ok` 表示正常 |
| service | string | 服务名称 |
| timestamp | string | 服务器当前时间（ISO 8601） |

---

## 科室管理

### GET /departments

返回所有科室名称列表。

**请求示例**

```bash
curl http://localhost:3000/api/departments
```

**响应**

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

### GET /departments/:name

获取指定科室的详细指标和历史趋势，用于钻取详情页。

**路径参数**

| 参数 | 类型 | 说明 |
|------|------|------|
| name | string | 科室名称（URL 编码） |

**请求示例**

```bash
# 编码空格
curl "http://localhost:3000/api/departments/%E5%86%85%E7%A7%91"
# 或直接中文（部分工具支持）
curl http://localhost:3000/api/departments/内科
```

**响应**

```json
{
  "department": "内科",
  "category": "内科",
  "period": "2024-01",
  "metrics": {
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
    "abnormalIndicators": [
      { "indicator": "drugRatio", "level": "warning", "sigma": 2.1 }
    ]
  },
  "history": {
    "department": "内科",
    "periods": [
      {
        "month": "2023-02",
        "his": { "outpatientVisits": 7800, "inpatientVisits": 290, "avgCost": 372.0, "avgStayDays": 8.5, "bedOccupancyRate": 88.1 },
        "quality": { "medicalRecordScore": 85.2, "drugRatio": 30.5, "materialRatio": 11.8, "infectionRate": 0.9 },
        "satisfaction": { "satisfactionScore": 84.1, "complaintRate": 0.6 }
      }
    ]
  }
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| department | string | 科室名称 |
| category | string | 科室类别 |
| period | string | 当前周期（YYYY-MM） |
| metrics | object | 当前指标综合数据 |
| metrics.his | object | HIS 业务量指标 |
| metrics.quality | object | 质控评分指标 |
| metrics.satisfaction | object | 患者满意度指标 |
| metrics.abnormalIndicators | array | 异常指标列表 |
| history | object | 历史趋势数据 |
| history.periods | array | 各月份数据数组 |

**HIS 业务量指标字段**

| 字段 | 类型 | 说明 | 单位 |
|------|------|------|------|
| outpatientVisits | number | 门诊人次 | 人次 |
| inpatientVisits | number | 住院人次 | 人次 |
| avgCost | number | 均次费用 | 元 |
| avgStayDays | number | 平均住院日 | 天 |
| bedOccupancyRate | number | 床位使用率 | % |

**质控评分指标字段**

| 字段 | 类型 | 说明 | 单位 |
|------|------|------|------|
| medicalRecordScore | number | 病历质量分 | 分 |
| drugRatio | number | 药占比 | % |
| materialRatio | number | 耗占比 | % |
| infectionRate | number | 院感发生率 | % |

**满意度指标字段**

| 字段 | 类型 | 说明 | 单位 |
|------|------|------|------|
| satisfactionScore | number | 满意度评分 | 分 |
| complaintRate | number | 投诉率 | % |

**异常指标字段**

| 字段 | 类型 | 说明 |
|------|------|------|
| indicator | string | 指标名称 |
| level | string | 告警级别（`warning` / `critical`） |
| sigma | number | 偏离标准差的倍数 |

**错误响应**

```json
{
  "error": "科室不存在或无数据"
}
```

状态码：`404 Not Found`

---

## 综合指标

### GET /metrics/all

返回所有科室综合指标（最新周期），包含异常标记。

**请求示例**

```bash
curl http://localhost:3000/api/metrics/all
```

**响应**

```json
{
  "success": true,
  "data": [
    {
      "department": "内科",
      "category": "内科",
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
      "abnormalIndicators": [
        { "indicator": "drugRatio", "level": "warning", "sigma": 2.1 }
      ]
    }
  ],
  "count": 10,
  "generatedAt": "2024-01-15T10:30:00.000Z"
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| success | boolean | 请求是否成功 |
| data | array | 科室综合指标数组 |
| count | number | 科室数量 |
| generatedAt | string | 数据生成时间 |

### GET /metrics/trends/:department

获取指定科室各指标近12个月趋势数据。

**路径参数**

| 参数 | 类型 | 说明 |
|------|------|------|
| department | string | 科室名称（URL 编码） |

**请求示例**

```bash
curl "http://localhost:3000/api/metrics/trends/%E5%86%85%E7%A7%91"
```

**响应**

```json
{
  "success": true,
  "data": {
    "department": "内科",
    "periods": [
      {
        "month": "2023-02",
        "his": { "outpatientVisits": 7800, "inpatientVisits": 290, "avgCost": 372.0, "avgStayDays": 8.5, "bedOccupancyRate": 88.1 },
        "quality": { "medicalRecordScore": 85.2, "drugRatio": 30.5, "materialRatio": 11.8, "infectionRate": 0.9 },
        "satisfaction": { "satisfactionScore": 84.1, "complaintRate": 0.6 }
      },
      {
        "month": "2023-03",
        "his": { "outpatientVisits": 8200, "inpatientVisits": 305, "avgCost": 378.5, "avgStayDays": 8.3, "bedOccupancyRate": 90.5 },
        "quality": { "medicalRecordScore": 86.8, "drugRatio": 31.2, "materialRatio": 12.0, "infectionRate": 0.85 },
        "satisfaction": { "satisfactionScore": 85.0, "complaintRate": 0.55 }
      }
    ]
  }
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| department | string | 科室名称 |
| periods | array | 各月份数据，按时间升序排列 |

**错误响应**

```json
{
  "error": "未找到该科室的趋势数据"
}
```

状态码：`404 Not Found`

### GET /metrics/export

导出全部数据，支持 CSV 和 JSON 两种格式。

**查询参数**

| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| format | string | `json` | 导出格式，可选 `csv` 或 `json` |

**请求示例**

```bash
# JSON 格式（默认）
curl http://localhost:3000/api/metrics/export

# CSV 格式
curl -o metrics.csv "http://localhost:3000/api/metrics/export?format=csv"
```

**CSV 格式响应头**

```
Content-Type: text/csv; charset=utf-8
Content-Disposition: attachment; filename=metrics-export.csv
```

**CSV 字段**

| 列名 | 说明 |
|------|------|
| 科室 | 科室名称 |
| 类别 | 科室类别 |
| 周期 | 数据周期（YYYY-MM） |
| 门诊人次 | 当月门诊人次 |
| 住院人次 | 当月住院人次 |
| 均次费用 | 平均每次门诊费用 |
| 平均住院日 | 平均住院天数 |
| 床位使用率 | 床位占用百分比 |
| 病历质量分 | 病历质量评分 |
| 药占比 | 药品收入占比 |
| 耗占比 | 耗材收入占比 |
| 院感发生率 | 院内感染发生率 |
| 满意度评分 | 患者满意度评分 |
| 投诉率 | 患者投诉率 |
| 异常指标数 | 当期异常指标数量 |

---

## 异常告警

### GET /alerts

返回当前所有异常科室和异常指标列表。

**请求示例**

```bash
curl http://localhost:3000/api/alerts
```

**响应**

```json
{
  "success": true,
  "data": {
    "alerts": [
      {
        "department": "内科",
        "indicator": "drugRatio",
        "value": 35.2,
        "threshold": 32.5,
        "sigma": 2.3,
        "alertLevel": "warning",
        "direction": "high",
        "currentPeriod": "2024-01",
        "description": "药占比超出阈值 32.5，当前值 35.2，偏离均值 +2.3σ"
      },
      {
        "department": "外科",
        "indicator": "infectionRate",
        "value": 2.1,
        "threshold": 1.5,
        "sigma": 3.2,
        "alertLevel": "critical",
        "direction": "high",
        "currentPeriod": "2024-01",
        "description": "院感发生率超出阈值 1.5，当前值 2.1，偏离均值 +3.2σ"
      }
    ],
    "total": 2,
    "criticalCount": 1,
    "warningCount": 1
  }
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| success | boolean | 请求是否成功 |
| data.alerts | array | 异常告警列表 |
| data.total | number | 异常总数 |
| data.criticalCount | number | 严重告警数（≥3σ） |
| data.warningCount | number | 警告告警数（≥2σ） |

**告警级别说明**

| 级别 | sigma 倍数 | 说明 |
|------|-----------|------|
| warning | ≥2.0σ | 指标偏离历史均值超过 2 倍标准差 |
| critical | ≥3.0σ | 指标偏离历史均值超过 3 倍标准差 |

**异常指标详情字段**

| 字段 | 类型 | 说明 |
|------|------|------|
| department | string | 科室名称 |
| indicator | string | 异常指标名称 |
| value | number | 当前值 |
| threshold | number | 异常检测阈值 |
| sigma | number | 偏离标准差倍数 |
| alertLevel | string | 告警级别 |
| direction | string | 偏离方向（`high` / `low`） |
| currentPeriod | string | 当前周期 |
| description | string | 告警描述 |

### GET /alerts/:department

返回指定科室的异常指标详情。

**路径参数**

| 参数 | 类型 | 说明 |
|------|------|------|
| department | string | 科室名称（URL 编码） |

**请求示例**

```bash
curl "http://localhost:3000/api/alerts/%E5%86%85%E7%A7%91"
```

**响应**

```json
{
  "success": true,
  "data": {
    "department": "内科",
    "indicator": "drugRatio",
    "value": 35.2,
    "threshold": 32.5,
    "sigma": 2.3,
    "alertLevel": "warning",
    "direction": "high",
    "currentPeriod": "2024-01",
    "description": "药占比超出阈值 32.5，当前值 35.2，偏离均值 +2.3σ"
  }
}
```

**错误响应**

```json
{
  "success": false,
  "error": "未找到该科室的异常告警"
}
```

状态码：`404 Not Found`

---

## 系统配置

### GET /config

返回系统完整配置，包括异常检测阈值和雷达图权重。

**请求示例**

```bash
curl http://localhost:3000/api/config
```

**响应**

```json
{
  "success": true,
  "data": {
    "anomalyThresholds": {
      "门诊人次": 2.0,
      "住院人次": 2.0,
      "均次费用": 2.0,
      "平均住院日": 2.0,
      "床位使用率": 2.0,
      "病历质量分": 2.0,
      "药占比": 2.0,
      "耗占比": 2.0,
      "院感发生率": 2.0,
      "满意度评分": 2.0,
      "投诉率": 2.0
    },
    "alertLevels": {
      "warningSigma": 2.0,
      "criticalSigma": 3.0
    },
    "radarWeights": {
      "门诊人次": 1.5,
      "住院人次": 1.5,
      "均次费用": 1.0,
      "平均住院日": 1.0,
      "床位使用率": 1.2,
      "病历质量分": 1.3,
      "药占比": 1.0,
      "耗占比": 1.0,
      "院感发生率": 1.4,
      "满意度评分": 1.6
    },
    "weightCategories": {
      "业务量指标": {
        "weight": 1.2,
        "indicators": ["门诊人次", "住院人次", "床位使用率"]
      },
      "质控指标": {
        "weight": 1.0,
        "indicators": ["病历质量分", "药占比", "耗占比", "院感发生率"]
      },
      "满意度指标": {
        "weight": 1.3,
        "indicators": ["满意度评分"]
      }
    }
  }
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| anomalyThresholds | object | 各指标异常检测阈值（sigma 倍数） |
| alertLevels | object | 告警级别阈值 |
| alertLevels.warningSigma | number | 警告级别阈值（默认 2.0） |
| alertLevels.criticalSigma | number | 严重级别阈值（默认 3.0） |
| radarWeights | object | 雷达图指标权重 |
| weightCategories | object | 指标分类及分类权重 |

**错误响应**

```json
{
  "error": "配置文件不存在"
}
```

状态码：`404 Not Found`

### GET /config/radar-weights

返回雷达图指标权重，用于前端雷达图渲染归一化。

**请求示例**

```bash
curl http://localhost:3000/api/config/radar-weights
```

**响应**

```json
{
  "success": true,
  "data": {
    "门诊人次": 1.5,
    "住院人次": 1.5,
    "均次费用": 1.0,
    "平均住院日": 1.0,
    "床位使用率": 1.2,
    "病历质量分": 1.3,
    "药占比": 1.0,
    "耗占比": 1.0,
    "院感发生率": 1.4,
    "满意度评分": 1.6
  }
}
```

**权重说明**

- 权重值越大，该指标在雷达图上占用的面积越大
- 默认值为 1.0，表示各指标权重相等
- 权重配置影响雷达图的视觉呈现，不影响数据计算逻辑

---

## 错误响应格式

所有 API 接口在发生错误时返回统一的错误响应格式：

```json
{
  "success": false,
  "error": "错误描述",
  "message": "详细错误信息（可选）"
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| success | boolean | 固定为 `false` |
| error | string | 错误描述 |
| message | string | 详细错误信息（部分接口） |

**HTTP 状态码**

| 状态码 | 说明 |
|--------|------|
| 200 | 请求成功 |
| 404 | 资源不存在 |
| 500 | 服务器内部错误 |

---

## 接口列表汇总

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/health` | 健康检查 |
| GET | `/departments` | 获取所有科室列表 |
| GET | `/departments/:name` | 获取单科室钻取详情 |
| GET | `/metrics/all` | 获取所有科室综合指标 |
| GET | `/metrics/trends/:department` | 获取科室历史趋势 |
| GET | `/metrics/export` | 导出全部数据（CSV/JSON） |
| GET | `/alerts` | 获取所有异常告警 |
| GET | `/alerts/:department` | 获取指定科室异常告警 |
| GET | `/config` | 获取系统配置 |
| GET | `/config/radar-weights` | 获取雷达图权重 |

---

## 数据来源说明

API 数据来自以下 CSV 文件：

| 文件 | 来源 | 说明 |
|------|------|------|
| `data/his-metrics.csv` | HIS 系统 | 业务量数据 |
| `data/quality-scores.csv` | 质控系统 | 质控评分数据 |
| `data/satisfaction.csv` | 满意度调查 | 患者满意度数据 |
| `data/config.json` | 配置文件 | 异常阈值和权重配置 |
| `data/field-mapping.json` | 字段映射配置 | 不同 HIS 系统字段名差异映射 |

详细数据口径说明见 `data/METRICS_SPEC.md`。
