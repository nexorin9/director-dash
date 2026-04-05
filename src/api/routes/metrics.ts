/**
 * 综合指标 API 路由
 * GET /api/metrics/all - 返回所有科室综合指标（业务量+质控+满意度），包含异常标记
 * GET /api/metrics/trends/:department - 返回指定科室各指标近12个月趋势数据
 * GET /api/metrics/export - 支持 CSV 格式导出
 */
import { Router } from 'express';
import { DataAggregator } from '../../data-adapter/DataAggregator.js';

const router = Router();
const dataAggregator = new DataAggregator();

/**
 * GET /api/metrics/all
 * 返回所有科室综合指标（最新周期），包含异常标记
 */
router.get('/all', async (_req, res) => {
  try {
    const combinedData = await dataAggregator.getLatestCombinedData();
    res.json({
      success: true,
      data: combinedData,
      count: combinedData.length
    });
  } catch (error) {
    console.error('获取综合指标失败:', error);
    res.status(500).json({ error: '获取综合指标失败' });
  }
});

/**
 * GET /api/metrics/trends/:department
 * 返回指定科室各指标近12个月趋势数据
 * 支持查询参数：
 *   - start: 开始月份 (YYYY-MM格式)
 *   - end: 结束月份 (YYYY-MM格式)
 *   - months: 月份数量 (3/6/12)，优先级低于 start/end
 */
router.get('/trends/:department', async (req, res) => {
  try {
    const { department } = req.params;
    const { start, end, months } = req.query;

    const trend = await dataAggregator.getDepartmentTrend(department);

    if (!trend) {
      res.status(404).json({ error: '未找到该科室的趋势数据' });
      return;
    }

    // 如果指定了日期范围或月份数，对数据进行过滤
    let filteredPeriods = trend.periods;

    if (start && end) {
      // 按日期范围过滤
      const startMonth = start as string;
      const endMonth = end as string;
      filteredPeriods = trend.periods.filter(p => p.month >= startMonth && p.month <= endMonth);
    } else if (months) {
      // 按月份数量过滤（取最近的 N 个月）
      const monthsNum = parseInt(months as string, 10);
      if (!isNaN(monthsNum) && monthsNum > 0) {
        filteredPeriods = trend.periods.slice(-monthsNum);
      }
    }

    res.json({
      success: true,
      data: {
        ...trend,
        periods: filteredPeriods
      }
    });
  } catch (error) {
    console.error('获取科室趋势失败:', error);
    res.status(500).json({ error: '获取科室趋势失败' });
  }
});

/**
 * GET /api/metrics/export
 * 导出所有数据为 CSV 格式
 * 支持 ?format=csv 查询参数
 */
router.get('/export', async (req, res) => {
  try {
    const format = req.query.format as string;

    if (format === 'csv') {
      // 获取所有历史数据
      const allData = await dataAggregator.aggregateByDepartment();

      // 生成 CSV 内容
      const headers = [
        '科室',
        '类别',
        '周期',
        '门诊人次',
        '住院人次',
        '均次费用',
        '平均住院日',
        '床位使用率',
        '病历质量分',
        '药占比',
        '耗占比',
        '院感发生率',
        '满意度评分',
        '投诉率',
        '异常指标数'
      ];

      const rows = allData.map(item => [
        item.department,
        item.category,
        item.period,
        item.his.outpatientVisits,
        item.his.inpatientVisits,
        item.his.avgCost,
        item.his.avgStayDays,
        item.his.bedOccupancyRate,
        item.quality.medicalRecordScore,
        item.quality.drugRatio,
        item.quality.materialRatio,
        item.quality.infectionRate,
        item.satisfaction.satisfactionScore,
        item.satisfaction.complaintRate,
        item.abnormalIndicators.length
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.join(','))
      ].join('\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename=metrics-export.csv');
      res.send(csvContent);
    } else {
      // 默认返回 JSON
      const allData = await dataAggregator.aggregateByDepartment();
      res.json({
        success: true,
        data: allData,
        count: allData.length
      });
    }
  } catch (error) {
    console.error('导出数据失败:', error);
    res.status(500).json({ error: '导出数据失败' });
  }
});

export default router;