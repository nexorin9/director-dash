/**
 * 质控数据 CSV 读取器
 * 从 data/quality-scores.csv 读取质控评分数据
 */

import fs from 'fs';
import path from 'path';
import csv from 'csv-parser';
import type { QualityScore } from './types.js';

export class QualityDataReader {
  private dataPath: string;

  constructor(dataDir?: string) {
    this.dataPath = path.join(dataDir || 'data', 'quality-scores.csv');
  }

  /**
   * 读取质控评分数据
   * @returns Promise<QualityScore[]> 科室质控评分数组
   */
  async readQualityScores(): Promise<QualityScore[]> {
    return new Promise((resolve, reject) => {
      const results: QualityScore[] = [];
      const absolutePath = path.resolve(this.dataPath);

      // 检查文件是否存在
      if (!fs.existsSync(absolutePath)) {
        // 如果文件不存在，返回空数组（便于开发阶段不阻塞）
        console.warn(`[QualityDataReader] 文件不存在: ${absolutePath}，返回空数组`);
        resolve([]);
        return;
      }

      fs.createReadStream(absolutePath)
        .pipe(csv({
          mapHeaders: ({ header }) => header.trim()
        }))
        .on('data', (row: Record<string, string>) => {
          try {
            const record: QualityScore = {
              department: row['科室'] || row['科室名称'] || row['department'] || '',
              period: row['统计周期'] || row['月份'] || row['period'] || '',
              medicalRecordScore: parseFloat(row['病历质量分'] || row['medicalRecordScore'] || '0'),
              drugRatio: parseFloat(row['药占比'] || row['drugRatio'] || '0'),
              materialRatio: parseFloat(row['耗占比'] || row['materialRatio'] || '0'),
              infectionRate: parseFloat(row['院感发生率'] || row['infectionRate'] || '0')
            };

            // 跳过无效记录
            if (record.department && record.period) {
              results.push(record);
            }
          } catch (err) {
            console.warn('[QualityDataReader] 解析行失败:', row, err);
          }
        })
        .on('end', () => {
          resolve(results);
        })
        .on('error', (err) => {
          console.error('[QualityDataReader] 读取CSV失败:', err);
          reject(err);
        });
    });
  }

  /**
   * 按科室名称筛选数据
   */
  async getScoresByDepartment(department: string): Promise<QualityScore[]> {
    const all = await this.readQualityScores();
    return all.filter(s => s.department === department);
  }

  /**
   * 按统计周期筛选数据
   */
  async getScoresByPeriod(period: string): Promise<QualityScore[]> {
    const all = await this.readQualityScores();
    return all.filter(s => s.period === period);
  }

  /**
   * 获取所有科室名称列表
   */
  async getDepartments(): Promise<string[]> {
    const all = await this.readQualityScores();
    return [...new Set(all.map(s => s.department))];
  }

  /**
   * 获取所有统计周期列表
   */
  async getPeriods(): Promise<string[]> {
    const all = await this.readQualityScores();
    return [...new Set(all.map(s => s.period))];
  }
}