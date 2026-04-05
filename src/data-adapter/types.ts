/**
 * 院长管理驾驶舱 - 数据适配层类型定义
 */

// HIS 业务量指标
export interface HISMetrics {
  department: string;       // 科室名称
  period: string;          // 统计周期 (如 2024-01)
  outpatientVisits: number; // 门诊人次
  inpatientVisits: number;  // 住院人次
  avgCost: number;         // 均次费用 (元)
  avgStayDays: number;     // 平均住院日
  bedOccupancyRate: number;// 床位使用率 (%)
}

// 质控评分数据
export interface QualityScore {
  department: string;      // 科室名称
  period: string;          // 统计周期
  medicalRecordScore: number;  // 病历质量分 (0-100)
  drugRatio: number;       // 药占比 (%)
  materialRatio: number;   // 耗占比 (%)
  infectionRate: number;    // 院感发生率 (%)
}

// 患者满意度数据
export interface SatisfactionData {
  department: string;      // 科室名称
  period: string;          // 统计周期
  satisfactionScore: number; // 满意度评分 (0-100)
  complaintRate: number;   // 投诉率 (%)
}

// 科室基础信息
export interface Department {
  name: string;            // 科室名称
  category: string;         // 科室类别 (内科/外科/门诊/医技等)
}

// 科室综合指标 (聚合后)
export interface CombinedDepartmentData {
  department: string;
  category: string;
  period: string;
  his: {
    outpatientVisits: number;
    inpatientVisits: number;
    avgCost: number;
    avgStayDays: number;
    bedOccupancyRate: number;
  };
  quality: {
    medicalRecordScore: number;
    drugRatio: number;
    materialRatio: number;
    infectionRate: number;
  };
  satisfaction: {
    satisfactionScore: number;
    complaintRate: number;
  };
  // 异常标记
  abnormalIndicators: AbnormalIndicator[];
}

// 异常指标项
export interface AbnormalIndicator {
  indicator: string;       // 指标名称
  value: number;           // 当前值
  threshold: number;        // 阈值
  sigma: number;            // 超出标准差的倍数
  direction: 'high' | 'low'; // 高于或低于正常值
}

// 异常告警信息
export interface Alert {
  department: string;
  indicators: AbnormalIndicator[];
  alertLevel: 'warning' | 'critical';
}

// 历史趋势数据点
export interface TrendDataPoint {
  month: string;
  his: {
    outpatientVisits: number;
    inpatientVisits: number;
    avgCost: number;
    avgStayDays: number;
    bedOccupancyRate: number;
  };
  quality: {
    medicalRecordScore: number;
    drugRatio: number;
    materialRatio: number;
    infectionRate: number;
  };
  satisfaction: {
    satisfactionScore: number;
    complaintRate: number;
  };
}

// 科室趋势历史
export interface DepartmentTrend {
  department: string;
  periods: TrendDataPoint[];
}

// 雷达图指标配置
export interface RadarIndicator {
  name: string;
  max: number;
  weight: number;
}

// 雷达图系列数据
export interface RadarSeriesData {
  department: string;
  values: number[];
  abnormalIndices: number[];
}
