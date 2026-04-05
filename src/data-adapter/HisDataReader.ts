/**
 * HIS 数据 CSV 读取器
 * 从 data/his-metrics.csv 读取 HIS 业务量数据
 * 支持 field-mapping.json 字段映射配置，兼容不同医院 CSV 字段名差异
 */

import fs from 'fs';
import path from 'path';
import csv from 'csv-parser';
import type { HISMetrics } from './types.js';

interface FieldMapping {
  department: string[];
  period: string[];
  outpatientVisits: string[];
  inpatientVisits: string[];
  avgCost: string[];
  avgStayDays: string[];
  bedOccupancyRate: string[];
}

interface FieldMappingConfig {
  description?: string;
  version?: string;
  his: FieldMapping;
}

export class HisDataReader {
  private dataPath: string;
  private fieldMapping: FieldMapping | null = null;

  constructor(dataDir?: string) {
    this.dataPath = path.join(dataDir || 'data', 'his-metrics.csv');
  }

  /**
   * 加载字段映射配置
   */
  private async loadFieldMapping(): Promise<FieldMapping | null> {
    if (this.fieldMapping) {
      return this.fieldMapping;
    }

    const mappingPath = path.resolve('data', 'field-mapping.json');

    if (!fs.existsSync(mappingPath)) {
      console.warn('[HisDataReader] field-mapping.json 不存在，使用默认字段名');
      return null;
    }

    try {
      const content = fs.readFileSync(mappingPath, 'utf-8');
      const config: FieldMappingConfig = JSON.parse(content);
      this.fieldMapping = config.his;
      console.log('[HisDataReader] 已加载 field-mapping.json 字段映射配置');
      return this.fieldMapping;
    } catch (err) {
      console.warn('[HisDataReader] 加载 field-mapping.json 失败:', err);
      return null;
    }
  }

  /**
   * 根据字段映射配置获取字段值
   * @param row CSV 行数据
   * @param fieldName 字段名（如 'department', 'period' 等）
   * @returns 字段值
   */
  private getFieldValue(row: Record<string, string>, fieldName: keyof FieldMapping): string {
    if (!this.fieldMapping) {
      // 无映射配置时使用默认字段名
      const defaults: Record<string, string[]> = {
        department: ['科室', '科室名称', 'department'],
        period: ['统计周期', '月份', 'period'],
        outpatientVisits: ['门诊人次', 'outpatientVisits'],
        inpatientVisits: ['住院人次', 'inpatientVisits'],
        avgCost: ['均次费用', 'avgCost'],
        avgStayDays: ['平均住院日', 'avgStayDays'],
        bedOccupancyRate: ['床位使用率', 'bedOccupancyRate']
      };
      for (const name of defaults[fieldName]) {
        if (row[name] !== undefined) {
          return row[name];
        }
      }
      return '';
    }

    const aliases = this.fieldMapping[fieldName];
    for (const alias of aliases) {
      if (row[alias] !== undefined) {
        return row[alias];
      }
    }
    return '';
  }

  /**
   * 读取 HIS 业务量数据
   * @returns Promise<HISMetrics[]> 科室业务量指标数组
   */
  async readHisMetrics(): Promise<HISMetrics[]> {
    // 先加载字段映射配置
    await this.loadFieldMapping();

    return new Promise((resolve, reject) => {
      const results: HISMetrics[] = [];
      const absolutePath = path.resolve(this.dataPath);

      // 检查文件是否存在
      if (!fs.existsSync(absolutePath)) {
        // 如果文件不存在，返回空数组（便于开发阶段不阻塞）
        console.warn(`[HisDataReader] 文件不存在: ${absolutePath}，返回空数组`);
        resolve([]);
        return;
      }

      fs.createReadStream(absolutePath)
        .pipe(csv({
          mapHeaders: ({ header }) => header.trim()
        }))
        .on('data', (row: Record<string, string>) => {
          try {
            const department = this.getFieldValue(row, 'department');
            const period = this.getFieldValue(row, 'period');
            const outpatientVisits = parseInt(this.getFieldValue(row, 'outpatientVisits') || '0', 10);
            const inpatientVisits = parseInt(this.getFieldValue(row, 'inpatientVisits') || '0', 10);
            const avgCost = parseFloat(this.getFieldValue(row, 'avgCost') || '0');
            const avgStayDays = parseFloat(this.getFieldValue(row, 'avgStayDays') || '0');
            const bedOccupancyRate = parseFloat(this.getFieldValue(row, 'bedOccupancyRate') || '0');

            const record: HISMetrics = {
              department,
              period,
              outpatientVisits,
              inpatientVisits,
              avgCost,
              avgStayDays,
              bedOccupancyRate
            };

            // 跳过无效记录
            if (record.department && record.period) {
              results.push(record);
            }
          } catch (err) {
            console.warn('[HisDataReader] 解析行失败:', row, err);
          }
        })
        .on('end', () => {
          resolve(results);
        })
        .on('error', (err) => {
          console.error('[HisDataReader] 读取CSV失败:', err);
          reject(err);
        });
    });
  }

  /**
   * 按科室名称筛选数据
   */
  async getMetricsByDepartment(department: string): Promise<HISMetrics[]> {
    const all = await this.readHisMetrics();
    return all.filter(m => m.department === department);
  }

  /**
   * 按统计周期筛选数据
   */
  async getMetricsByPeriod(period: string): Promise<HISMetrics[]> {
    const all = await this.readHisMetrics();
    return all.filter(m => m.period === period);
  }

  /**
   * 获取所有科室名称列表
   */
  async getDepartments(): Promise<string[]> {
    const all = await this.readHisMetrics();
    return [...new Set(all.map(m => m.department))];
  }

  /**
   * 获取所有统计周期列表
   */
  async getPeriods(): Promise<string[]> {
    const all = await this.readHisMetrics();
    return [...new Set(all.map(m => m.period))];
  }
}
