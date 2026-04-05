/**
 * 异常告警 API 路由
 * GET /api/alerts 返回当前异常科室和异常指标列表
 */
import { Router } from 'express';
import { DataAggregator } from '../../data-adapter/DataAggregator.js';
import type { Alert } from '../../data-adapter/types.js';

const router = Router();
const dataAggregator = new DataAggregator();

/**
 * GET /api/alerts
 * 返回当前异常科室和异常指标列表（触发 ±2σ 的指标）
 */
router.get('/', async (_req, res) => {
  try {
    const alerts: Alert[] = await dataAggregator.getAbnormalIndicators();

    res.json({
      success: true,
      data: {
        alerts,
        total: alerts.length,
        criticalCount: alerts.filter(a => a.alertLevel === 'critical').length,
        warningCount: alerts.filter(a => a.alertLevel === 'warning').length
      }
    });
  } catch (err: any) {
    console.error('获取异常告警失败:', err);
    res.status(500).json({
      success: false,
      error: '获取异常告警失败',
      message: err.message
    });
  }
});

/**
 * GET /api/alerts/:department
 * 返回指定科室的异常指标详情
 */
router.get('/:department', async (req, res) => {
  try {
    const { department } = req.params;
    const alerts: Alert[] = await dataAggregator.getAbnormalIndicators();
    const deptAlert = alerts.find(a => a.department === department);

    if (!deptAlert) {
      res.status(404).json({
        success: false,
        error: '未找到该科室的异常告警'
      });
      return;
    }

    res.json({
      success: true,
      data: deptAlert
    });
  } catch (err: any) {
    console.error('获取科室异常告警失败:', err);
    res.status(500).json({
      success: false,
      error: '获取科室异常告警失败',
      message: err.message
    });
  }
});

export default router;