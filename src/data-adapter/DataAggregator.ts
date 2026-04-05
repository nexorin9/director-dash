/**
 * 数据聚合引擎
 * 聚合 HIS+质控+满意度三个数据源，按科室名称匹配合并
 */

import { HisDataReader } from './HisDataReader.js';
import { QualityDataReader } from './QualityDataReader.js';
import { SatisfactionDataReader } from './SatisfactionDataReader.js';
import fs from 'fs';
import path from 'path';
import type {
  HISMetrics,
  QualityScore,
  SatisfactionData,
  CombinedDepartmentData,
  AbnormalIndicator,
  Alert,
  DepartmentTrend,
  TrendDataPoint
} from './types.js';

interface AnomalyThresholds {
  [indicator: string]: number;
}

interface AlertLevels {
  warningSigma: number;
  criticalSigma: number;
}

interface Config {
  anomalyThresholds: AnomalyThresholds;
  alertLevels: AlertLevels;
}

export class DataAggregator {
  private hisReader: HisDataReader;
  private qualityReader: QualityDataReader;
  private satisfactionReader: SatisfactionDataReader;
  private hisData: HISMetrics[] = [];
  private qualityData: QualityScore[] = [];
  private satisfactionData: SatisfactionData[] = [];
  private anomalyThresholds: AnomalyThresholds = {};
  private alertLevels: AlertLevels = { warningSigma: 2.0, criticalSigma: 3.0 };
  private loaded: boolean = false;
  private configLoaded: boolean = false;

  constructor(dataDir?: string) {
    this.hisReader = new HisDataReader(dataDir);
    this.qualityReader = new QualityDataReader(dataDir);
    this.satisfactionReader = new SatisfactionDataReader(dataDir);
  }

  /**
   * 加载配置文件
   */
  private loadConfig(): void {
    if (this.configLoaded) return;

    try {
      const configPath = path.join(process.cwd(), 'data', 'config.json');
      if (fs.existsSync(configPath)) {
        const configData = fs.readFileSync(configPath, 'utf-8');
        const config: Config = JSON.parse(configData);
        this.anomalyThresholds = config.anomalyThresholds || {};
        this.alertLevels = config.alertLevels || { warningSigma: 2.0, criticalSigma: 3.0 };
        this.configLoaded = true;
        console.log('[DataAggregator] 异常阈值配置已加载:', JSON.stringify(this.anomalyThresholds));
      } else {
        // 使用默认值
        const defaultIndicators = ['门诊人次', '住院人次', '均次费用', '平均住院日', '床位使用率', '病历质量分', '药占比', '耗占比', '院感发生率', '满意度评分', '投诉率'];
        defaultIndicators.forEach(key => {
          if (!this.anomalyThresholds[key]) {
            this.anomalyThresholds[key] = 2.0;
          }
        });
        console.log('[DataAggregator] 使用默认异常阈值配置 (±2σ)');
        this.configLoaded = true;
      }
    } catch (err) {
      console.warn('[DataAggregator] 配置文件加载失败，使用默认值:', err);
      // 使用默认值
      const defaultIndicators = ['门诊人次', '住院人次', '均次费用', '平均住院日', '床位使用率', '病历质量分', '药占比', '耗占比', '院感发生率', '满意度评分', '投诉率'];
      defaultIndicators.forEach(key => {
        if (!this.anomalyThresholds[key]) {
          this.anomalyThresholds[key] = 2.0;
        }
      });
      this.configLoaded = true;
    }
  }

  /**
   * 加载所有数据源
   */
  async loadData(): Promise<void> {
    if (this.loaded) return;

    // 先加载配置
    this.loadConfig();

    try {
      const [his, quality, satisfaction] = await Promise.all([
        this.hisReader.readHisMetrics(),
        this.qualityReader.readQualityScores(),
        this.satisfactionReader.readSatisfactionData()
      ]);

      this.hisData = his;
      this.qualityData = quality;
      this.satisfactionData = satisfaction;
      this.loaded = true;

      console.log(`[DataAggregator] 数据加载完成: HIS=${his.length}条, 质控=${quality.length}条, 满意度=${satisfaction.length}条`);
    } catch (err) {
      console.error('[DataAggregator] 数据加载失败:', err);
      throw err;
    }
  }

  /**
   * 按科室和周期聚合数据
   */
  async aggregateByDepartment(): Promise<CombinedDepartmentData[]> {
    await this.loadData();

    // 获取所有科室-周期组合
    const deptPeriodMap = new Map<string, Set<string>>();

    this.hisData.forEach(h => {
      if (!deptPeriodMap.has(h.department)) {
        deptPeriodMap.set(h.department, new Set());
      }
      deptPeriodMap.get(h.department)!.add(h.period);
    });

    const result: CombinedDepartmentData[] = [];

    // 对每个科室-周期组合进行聚合
    for (const [dept, periods] of deptPeriodMap) {
      for (const period of periods) {
        const hisItem = this.hisData.find(h => h.department === dept && h.period === period);
        const qualityItem = this.qualityData.find(q => q.department === dept && q.period === period);
        const satisfactionItem = this.satisfactionData.find(s => s.department === dept && s.period === period);

        if (!hisItem) continue; // 必须有 HIS 数据

        // 计算异常指标
        const abnormalIndicators = this.detectAbnormalIndicators(dept, period);

        result.push({
          department: dept,
          category: this.inferCategory(dept),
          period,
          his: {
            outpatientVisits: hisItem.outpatientVisits,
            inpatientVisits: hisItem.inpatientVisits,
            avgCost: hisItem.avgCost,
            avgStayDays: hisItem.avgStayDays,
            bedOccupancyRate: hisItem.bedOccupancyRate
          },
          quality: {
            medicalRecordScore: qualityItem?.medicalRecordScore || 0,
            drugRatio: qualityItem?.drugRatio || 0,
            materialRatio: qualityItem?.materialRatio || 0,
            infectionRate: qualityItem?.infectionRate || 0
          },
          satisfaction: {
            satisfactionScore: satisfactionItem?.satisfactionScore || 0,
            complaintRate: satisfactionItem?.complaintRate || 0
          },
          abnormalIndicators
        });
      }
    }

    // 按科室名称和周期排序
    result.sort((a, b) => {
      if (a.department !== b.department) {
        return a.department.localeCompare(b.department);
      }
      return a.period.localeCompare(b.period);
    });

    return result;
  }

  /**
   * 获取所有科室列表
   */
  async getDepartments(): Promise<string[]> {
    await this.loadData();
    const depts = new Set<string>();
    this.hisData.forEach(h => depts.add(h.department));
    return Array.from(depts).sort();
  }

  /**
   * 获取所有统计周期
   */
  async getPeriods(): Promise<string[]> {
    await this.loadData();
    const periods = new Set<string>();
    this.hisData.forEach(h => periods.add(h.period));
    return Array.from(periods).sort();
  }

  /**
   * 获取最新周期的综合数据
   */
  async getLatestCombinedData(): Promise<CombinedDepartmentData[]> {
    const all = await this.aggregateByDepartment();
    if (all.length === 0) return [];

    // 找出最新周期
    const latestPeriod = all.reduce((max, item) =>
      item.period > max.period ? item : max
    ).period;

    return all.filter(item => item.period === latestPeriod);
  }

  /**
   * 异常检测逻辑：指标超出历史均值 ±2σ 标记为异常
   */
  private detectAbnormalIndicators(department: string, period: string): AbnormalIndicator[] {
    const anomalies: AbnormalIndicator[] = [];
    const allData = this.hisData.filter(h => h.department === department);

    // 门诊人次异常检测
    anomalies.push(...this.checkAnomaly(
      '门诊人次',
      allData.map(d => d.outpatientVisits),
      this.hisData.find(h => h.department === department && h.period === period)?.outpatientVisits || 0,
      'low' // 门诊人次过低是问题
    ));

    // 住院人次异常检测
    anomalies.push(...this.checkAnomaly(
      '住院人次',
      allData.map(d => d.inpatientVisits),
      this.hisData.find(h => h.department === department && h.period === period)?.inpatientVisits || 0,
      'low'
    ));

    // 均次费用异常检测
    anomalies.push(...this.checkAnomaly(
      '均次费用',
      allData.map(d => d.avgCost),
      this.hisData.find(h => h.department === department && h.period === period)?.avgCost || 0,
      'high' // 费用过高是问题
    ));

    // 平均住院日异常检测
    anomalies.push(...this.checkAnomaly(
      '平均住院日',
      allData.map(d => d.avgStayDays),
      this.hisData.find(h => h.department === department && h.period === period)?.avgStayDays || 0,
      'high' // 住院日过长是问题
    ));

    // 床位使用率异常检测（过低或过高都不好）
    const bedData = this.hisData.filter(h => h.department === department);
    if (bedData.length > 0) {
      const bedValues = bedData.map(d => d.bedOccupancyRate);
      const currentBed = this.hisData.find(h => h.department === department && h.period === period)?.bedOccupancyRate || 0;
      const { mean, std } = this.calculateStats(bedValues);

      if (std > 0) {
        const sigma = (currentBed - mean) / std;
        const bedThreshold = this.anomalyThresholds['床位使用率'] || 2.0;
        if (Math.abs(sigma) > bedThreshold) {
          anomalies.push({
            indicator: '床位使用率',
            value: currentBed,
            threshold: bedThreshold,
            sigma: Math.abs(sigma),
            direction: sigma > 0 ? 'high' : 'low'
          });
        }
      }
    }

    // 质控数据异常检测
    const qualityData = this.qualityData.filter(q => q.department === department);
    if (qualityData.length > 0) {
      // 病历质量分过低
      anomalies.push(...this.checkAnomaly(
        '病历质量分',
        qualityData.map(d => d.medicalRecordScore),
        qualityData.find(q => q.department === department && q.period === period)?.medicalRecordScore || 0,
        'low'
      ));

      // 药占比过高
      anomalies.push(...this.checkAnomaly(
        '药占比',
        qualityData.map(d => d.drugRatio),
        qualityData.find(q => q.department === department && q.period === period)?.drugRatio || 0,
        'high'
      ));

      // 耗占比过高
      anomalies.push(...this.checkAnomaly(
        '耗占比',
        qualityData.map(d => d.materialRatio),
        qualityData.find(q => q.department === department && q.period === period)?.materialRatio || 0,
        'high'
      ));

      // 院感发生率过高
      anomalies.push(...this.checkAnomaly(
        '院感发生率',
        qualityData.map(d => d.infectionRate),
        qualityData.find(q => q.department === department && q.period === period)?.infectionRate || 0,
        'high'
      ));
    }

    // 满意度数据异常检测
    const satData = this.satisfactionData.filter(s => s.department === department);
    if (satData.length > 0) {
      // 满意度评分过低
      anomalies.push(...this.checkAnomaly(
        '满意度评分',
        satData.map(d => d.satisfactionScore),
        satData.find(s => s.department === department && s.period === period)?.satisfactionScore || 0,
        'low'
      ));

      // 投诉率过高
      anomalies.push(...this.checkAnomaly(
        '投诉率',
        satData.map(d => d.complaintRate),
        satData.find(s => s.department === department && s.period === period)?.complaintRate || 0,
        'high'
      ));
    }

    return anomalies;
  }

  /**
   * 检查单个指标是否异常
   */
  private checkAnomaly(
    indicator: string,
    historicalValues: number[],
    currentValue: number,
    abnormalDirection: 'high' | 'low'
  ): AbnormalIndicator[] {
    if (historicalValues.length < 2) return [];

    const { mean, std } = this.calculateStats(historicalValues);
    if (std === 0) return [];

    const sigmaThreshold = this.anomalyThresholds[indicator] || 2.0;
    const sigma = (currentValue - mean) / std;

    // 根据方向判断是否异常
    const isAbnormal = abnormalDirection === 'high'
      ? sigma > sigmaThreshold
      : sigma < -sigmaThreshold;

    if (isAbnormal) {
      return [{
        indicator,
        value: currentValue,
        threshold: sigmaThreshold,
        sigma: Math.abs(sigma),
        direction: abnormalDirection
      }];
    }

    return [];
  }

  /**
   * 计算均值和标准差
   */
  private calculateStats(values: number[]): { mean: number; std: number } {
    if (values.length === 0) return { mean: 0, std: 0 };

    const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    const std = Math.sqrt(variance);

    return { mean, std };
  }

  /**
   * 获取异常科室列表
   */
  async getAbnormalIndicators(): Promise<Alert[]> {
    const combined = await this.getLatestCombinedData();
    const alerts: Alert[] = [];

    for (const dept of combined) {
      if (dept.abnormalIndicators.length > 0) {
        const alertLevel = dept.abnormalIndicators.some(a => Math.abs(a.sigma) > this.alertLevels.criticalSigma)
          ? 'critical'
          : 'warning';

        alerts.push({
          department: dept.department,
          indicators: dept.abnormalIndicators,
          alertLevel
        });
      }
    }

    // 按告警级别和异常指标数量排序
    alerts.sort((a, b) => {
      if (a.alertLevel !== b.alertLevel) {
        return a.alertLevel === 'critical' ? -1 : 1;
      }
      return b.indicators.length - a.indicators.length;
    });

    return alerts;
  }

  /**
   * 获取科室历史趋势
   */
  async getDepartmentTrend(department: string): Promise<DepartmentTrend | null> {
    await this.loadData();

    const hisTrend = this.hisData
      .filter(h => h.department === department)
      .sort((a, b) => a.period.localeCompare(b.period));

    const qualityTrend = this.qualityData
      .filter(q => q.department === department)
      .sort((a, b) => a.period.localeCompare(b.period));

    const satTrend = this.satisfactionData
      .filter(s => s.department === department)
      .sort((a, b) => a.period.localeCompare(b.period));

    if (hisTrend.length === 0) return null;

    // 合并所有周期
    const allPeriods = new Set<string>();
    hisTrend.forEach(h => allPeriods.add(h.period));
    qualityTrend.forEach(q => allPeriods.add(q.period));
    satTrend.forEach(s => allPeriods.add(s.period));

    const periods: TrendDataPoint[] = Array.from(allPeriods)
      .sort()
      .map(period => {
        const his = hisTrend.find(h => h.period === period);
        const quality = qualityTrend.find(q => q.period === period);
        const sat = satTrend.find(s => s.period === period);

        return {
          month: period,
          his: {
            outpatientVisits: his?.outpatientVisits || 0,
            inpatientVisits: his?.inpatientVisits || 0,
            avgCost: his?.avgCost || 0,
            avgStayDays: his?.avgStayDays || 0,
            bedOccupancyRate: his?.bedOccupancyRate || 0
          },
          quality: {
            medicalRecordScore: quality?.medicalRecordScore || 0,
            drugRatio: quality?.drugRatio || 0,
            materialRatio: quality?.materialRatio || 0,
            infectionRate: quality?.infectionRate || 0
          },
          satisfaction: {
            satisfactionScore: sat?.satisfactionScore || 0,
            complaintRate: sat?.complaintRate || 0
          }
        };
      });

    return {
      department,
      periods
    };
  }

  /**
   * 推断科室类别
   */
  private inferCategory(department: string): string {
    const deptLower = department.toLowerCase();

    if (deptLower.includes('内科') || deptLower.includes('心血管') || deptLower.includes('消化') || deptLower.includes('呼吸')) {
      return '内科';
    }
    if (deptLower.includes('外科') || deptLower.includes('骨科') || deptLower.includes('神经外科') || deptLower.includes('泌尿')) {
      return '外科';
    }
    if (deptLower.includes('妇产') || deptLower.includes('妇科') || deptLower.includes('产科')) {
      return '妇产科';
    }
    if (deptLower.includes('儿科') || deptLower.includes('新生儿')) {
      return '儿科';
    }
    if (deptLower.includes('急诊') || deptLower.includes('ICU') || deptLower.includes('重症')) {
      return '急诊重症';
    }
    if (deptLower.includes('门诊') || deptLower.includes('便民')) {
      return '门诊';
    }
    if (deptLower.includes('中医') || deptLower.includes('康复')) {
      return '中医康复';
    }
    if (deptLower.includes('口腔') || deptLower.includes('眼科') || deptLower.includes('耳鼻喉')) {
      return '五官科';
    }
    if (deptLower.includes('超声') || deptLower.includes('放射') || deptLower.includes('检验') || deptLower.includes('病理') || deptLower.includes('影像')) {
      return '医技';
    }
    if (deptLower.includes('药剂') || deptLower.includes('药学') || deptLower.includes('静配')) {
      return '药剂';
    }
    if (deptLower.includes('手术') || deptLower.includes('麻醉')) {
      return '手术麻醉';
    }
    if (deptLower.includes('行政') || deptLower.includes('医务') || deptLower.includes('护理')) {
      return '职能';
    }

    return '其他';
  }

  /**
   * 设置异常检测阈值（运行时覆盖配置）
   * 将所有指标的阈值设为同一值，用于快速调整灵敏度
   */
  setSigmaThreshold(threshold: number): void {
    const indicators = ['门诊人次', '住院人次', '均次费用', '平均住院日', '床位使用率', '病历质量分', '药占比', '耗占比', '院感发生率', '满意度评分', '投诉率'];
    indicators.forEach(key => {
      this.anomalyThresholds[key] = threshold;
    });
    console.log(`[DataAggregator] 运行时阈值已更新为 ±${threshold}σ`);
  }
}
