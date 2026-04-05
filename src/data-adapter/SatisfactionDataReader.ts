/**
 * 患者满意度数据 CSV 读取器
 * 从 data/satisfaction.csv 读取患者满意度数据
 */

import fs from 'fs';
import path from 'path';
import csv from 'csv-parser';
import type { SatisfactionData } from './types.js';

export class SatisfactionDataReader {
  private dataPath: string;

  constructor(dataDir?: string) {
    this.dataPath = path.join(dataDir || 'data', 'satisfaction.csv');
  }

  /**
   * 读取患者满意度数据
   * @returns Promise<SatisfactionData[]> 科室满意度数据数组
   */
  async readSatisfactionData(): Promise<SatisfactionData[]> {
    return new Promise((resolve, reject) => {
      const results: SatisfactionData[] = [];
      const absolutePath = path.resolve(this.dataPath);

      // 检查文件是否存在
      if (!fs.existsSync(absolutePath)) {
        // 如果文件不存在，返回空数组（便于开发阶段不阻塞）
        console.warn(`[SatisfactionDataReader] 文件不存在: ${absolutePath}，返回空数组`);
        resolve([]);
        return;
      }

      fs.createReadStream(absolutePath)
        .pipe(csv({
          mapHeaders: ({ header }) => header.trim()
        }))
        .on('data', (row: Record<string, string>) => {
          try {
            const record: SatisfactionData = {
              department: row['科室'] || row['科室名称'] || row['department'] || '',
              period: row['统计周期'] || row['月份'] || row['period'] || '',
              satisfactionScore: parseFloat(row['满意度评分'] || row['satisfactionScore'] || '0'),
              complaintRate: parseFloat(row['投诉率'] || row['complaintRate'] || '0')
            };

            // 跳过无效记录
            if (record.department && record.period) {
              results.push(record);
            }
          } catch (err) {
            console.warn('[SatisfactionDataReader] 解析行失败:', row, err);
          }
        })
        .on('end', () => {
          resolve(results);
        })
        .on('error', (err) => {
          console.error('[SatisfactionDataReader] 读取CSV失败:', err);
          reject(err);
        });
    });
  }

  /**
   * 按科室名称筛选数据
   */
  async getDataByDepartment(department: string): Promise<SatisfactionData[]> {
    const all = await this.readSatisfactionData();
    return all.filter(s => s.department === department);
  }

  /**
   * 按统计周期筛选数据
   */
  async getDataByPeriod(period: string): Promise<SatisfactionData[]> {
    const all = await this.readSatisfactionData();
    return all.filter(s => s.period === period);
  }

  /**
   * 获取所有科室名称列表
   */
  async getDepartments(): Promise<string[]> {
    const all = await this.readSatisfactionData();
    return [...new Set(all.map(s => s.department))];
  }

  /**
   * 获取所有统计周期列表
   */
  async getPeriods(): Promise<string[]> {
    const all = await this.readSatisfactionData();
    return [...new Set(all.map(s => s.period))];
  }
}