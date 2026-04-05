/**
 * 科室列表 API 路由
 * GET /api/departments - 返回所有科室名称列表
 * GET /api/departments/:name - 返回指定科室的详细指标（业务量、质控、满意度）和历史趋势
 */
import { Router } from 'express';
import { DataAggregator } from '../../data-adapter/DataAggregator.js';

const router = Router();
const dataAggregator = new DataAggregator();

/**
 * GET /api/departments
 * 返回所有科室名称列表
 */
router.get('/', async (_req, res) => {
  try {
    const departments = await dataAggregator.getDepartments();
    res.json({
      departments
    });
  } catch (error) {
    console.error('获取科室列表失败:', error);
    res.status(500).json({ error: '获取科室列表失败' });
  }
});

/**
 * GET /api/departments/:name
 * 返回指定科室的详细指标（业务量、质控、满意度）和历史趋势
 */
router.get('/:name', async (req, res) => {
  try {
    const departmentName = decodeURIComponent(req.params.name);

    // 获取所有科室综合数据
    const allData = await dataAggregator.aggregateByDepartment();
    const deptData = allData.filter(d => d.department === departmentName);

    if (deptData.length === 0) {
      res.status(404).json({ error: '科室不存在或无数据' });
      return;
    }

    // 获取最新周期的数据作为当前指标
    const latestData = deptData.reduce((latest, item) =>
      item.period > latest.period ? item : latest
    );

    // 获取历史趋势
    const history = await dataAggregator.getDepartmentTrend(departmentName);

    res.json({
      department: departmentName,
      category: latestData.category,
      period: latestData.period,
      metrics: {
        his: latestData.his,
        quality: latestData.quality,
        satisfaction: latestData.satisfaction,
        abnormalIndicators: latestData.abnormalIndicators
      },
      history: history || { department: departmentName, periods: [] }
    });
  } catch (error) {
    console.error('获取科室详情失败:', error);
    res.status(500).json({ error: '获取科室详情失败' });
  }
});

export default router;
