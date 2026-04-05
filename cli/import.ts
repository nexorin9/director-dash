#!/usr/bin/env node
/**
 * 院长管理驾驶舱 - CLI 数据导入工具
 * 支持导入 HIS 业务量、质控评分、满意度三类 CSV 数据
 */

import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import csvParser from 'csv-parser';

const program = new Command();

// 预期 CSV 头字段
const EXPECTED_HEADERS = {
  his: ['科室', '统计周期', '门诊人次', '住院人次', '均次费用', '平均住院日', '床位使用率'],
  quality: ['科室', '统计周期', '病历质量分', '药占比', '耗占比', '院感发生率'],
  satisfaction: ['科室', '统计周期', '满意度评分', '投诉率']
};

// CSV 目标文件名
const TARGET_FILENAMES = {
  his: 'his-metrics.csv',
  quality: 'quality-scores.csv',
  satisfaction: 'satisfaction.csv'
};

/**
 * 验证 CSV 文件头
 */
function validateHeaders(filePath: string, expectedHeaders: string[]): Promise<{ valid: boolean; actualHeaders: string[]; rowCount: number }> {
  return new Promise((resolve) => {
    const results: string[] = [];
    let rowCount = 0;

    fs.createReadStream(filePath)
      .pipe(csvParser())
      .on('headers', (headers: string[]) => {
        results.push(...headers);
      })
      .on('data', () => {
        rowCount++;
      })
      .on('end', () => {
        const valid = expectedHeaders.length === results.length &&
          expectedHeaders.every((h, i) => h === results[i]);
        resolve({
          valid,
          actualHeaders: results,
          rowCount
        });
      })
      .on('error', (err: Error) => {
        console.error(`读取文件失败: ${err.message}`);
        resolve({ valid: false, actualHeaders: [], rowCount: 0 });
      });
  });
}

/**
 * 导入指定类型的 CSV 文件
 */
async function importCSV(type: 'his' | 'quality' | 'satisfaction', filePath: string): Promise<boolean> {
  const dataDir = path.join(process.cwd(), 'data');
  const targetFileName = TARGET_FILENAMES[type];
  const targetPath = path.join(dataDir, targetFileName);

  console.log(`\n[${type.toUpperCase()}] 开始导入: ${filePath}`);

  // 检查源文件是否存在
  if (!fs.existsSync(filePath)) {
    console.error(`  ❌ 文件不存在: ${filePath}`);
    return false;
  }

  // 验证 CSV 头
  const validation = await validateHeaders(filePath, EXPECTED_HEADERS[type]);

  if (!validation.valid) {
    console.error(`  ❌ CSV 格式验证失败`);
    console.error(`  预期头字段: ${EXPECTED_HEADERS[type].join(', ')}`);
    console.error(`  实际头字段: ${validation.actualHeaders.join(', ')}`);
    return false;
  }

  console.log(`  ✅ CSV 头字段验证通过`);
  console.log(`  📊 数据行数: ${validation.rowCount}`);

  // 备份原文件（如果存在）
  if (fs.existsSync(targetPath)) {
    const backupPath = path.join(dataDir, `${targetFileName}.bak`);
    fs.copyFileSync(targetPath, backupPath);
    console.log(`  📦 原文件已备份至: ${backupPath}`);
  }

  // 复制文件到 data 目录
  fs.copyFileSync(filePath, targetPath);
  console.log(`  ✅ 文件已导入: ${targetPath}`);

  return true;
}

/**
 * 显示数据统计摘要
 */
async function showDataSummary(type: 'his' | 'quality' | 'satisfaction'): Promise<void> {
  const targetPath = path.join(process.cwd(), 'data', TARGET_FILENAMES[type]);

  if (!fs.existsSync(targetPath)) {
    console.log(`  (无数据)`);
    return;
  }

  return new Promise((resolve) => {
    const departments = new Set<string>();
    const periods = new Set<string>();

    fs.createReadStream(targetPath)
      .pipe(csvParser())
      .on('data', (row: Record<string, string>) => {
        departments.add(row['科室']);
        periods.add(row['统计周期']);
      })
      .on('end', () => {
        console.log(`  📈 科室数: ${departments.size}, 周期数: ${periods.size}`);
        resolve();
      });
  });
}

async function main() {
  program
    .name('import')
    .description('导入 HIS 业务量、质控评分、满意度 CSV 数据到 data/ 目录')
    .version('1.0.0');

  program
    .option('--his <path>', 'HIS 业务量数据 CSV 文件路径')
    .option('--quality <path>', '质控评分数据 CSV 文件路径')
    .option('--satisfaction <path>', '满意度数据 CSV 文件路径')
    .option('--list', '查看已导入数据摘要')
    .action(async (options) => {
      const { his, quality, satisfaction, list } = options;

      console.log('═══════════════════════════════════════════');
      console.log('  院长管理驾驶舱 - CLI 数据导入工具');
      console.log('═══════════════════════════════════════════');

      // 查看数据摘要模式
      if (list) {
        console.log('\n[数据摘要]');
        console.log('\nHIS 业务量数据:');
        await showDataSummary('his');
        console.log('\n质控评分数据:');
        await showDataSummary('quality');
        console.log('\n满意度数据:');
        await showDataSummary('satisfaction');
        return;
      }

      // 检查是否提供了任何导入选项
      if (!his && !quality && !satisfaction) {
        console.log('\n请提供要导入的 CSV 文件路径:');
        console.log('  --his <path>         导入 HIS 业务量数据');
        console.log('  --quality <path>    导入质控评分数据');
        console.log('  --satisfaction <path> 导入满意度数据');
        console.log('\n或使用 --list 查看已导入数据摘要');
        return;
      }

      let successCount = 0;
      let failCount = 0;

      // 导入 HIS 数据
      if (his) {
        const success = await importCSV('his', his);
        if (success) successCount++;
        else failCount++;
      }

      // 导入质控数据
      if (quality) {
        const success = await importCSV('quality', quality);
        if (success) successCount++;
        else failCount++;
      }

      // 导入满意度数据
      if (satisfaction) {
        const success = await importCSV('satisfaction', satisfaction);
        if (success) successCount++;
        else failCount++;
      }

      // 输出导入结果摘要
      console.log('\n═══════════════════════════════════════════');
      console.log(`  导入完成: 成功 ${successCount}, 失败 ${failCount}`);
      console.log('═══════════════════════════════════════════');
    });

  await program.parseAsync();
}

main().catch((err) => {
  console.error('执行出错:', err);
  process.exit(1);
});