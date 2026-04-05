/**
 * 系统配置 API 路由
 * GET /api/config - 返回系统配置（异常阈值、雷达图权重等）
 */
import { Router } from 'express';
import fs from 'fs';
import path from 'path';

const router = Router();

interface RadarWeights {
  [indicator: string]: number;
}

interface WeightCategories {
  [category: string]: {
    weight: number;
    indicators: string[];
  };
}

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
  radarWeights: RadarWeights;
  weightCategories: WeightCategories;
  description?: string;
}

/**
 * GET /api/config
 * 返回完整配置（包括异常阈值和雷达图权重）
 */
router.get('/', async (_req, res) => {
  try {
    const configPath = path.join(process.cwd(), 'data', 'config.json');

    if (!fs.existsSync(configPath)) {
      res.status(404).json({ error: '配置文件不存在' });
      return;
    }

    const configData = fs.readFileSync(configPath, 'utf-8');
    const config: Config = JSON.parse(configData);

    res.json({
      success: true,
      data: {
        anomalyThresholds: config.anomalyThresholds || {},
        alertLevels: config.alertLevels || { warningSigma: 2.0, criticalSigma: 3.0 },
        radarWeights: config.radarWeights || {},
        weightCategories: config.weightCategories || {}
      }
    });
  } catch (error) {
    console.error('获取配置失败:', error);
    res.status(500).json({ error: '获取配置失败' });
  }
});

/**
 * GET /api/config/radar-weights
 * 返回雷达图指标权重（用于前端雷达图渲染）
 */
router.get('/radar-weights', async (_req, res) => {
  try {
    const configPath = path.join(process.cwd(), 'data', 'config.json');

    if (!fs.existsSync(configPath)) {
      // 返回默认权重
      res.json({
        success: true,
        data: {
          '门诊人次': 1.0,
          '住院人次': 1.0,
          '均次费用': 1.0,
          '平均住院日': 1.0,
          '床位使用率': 1.0,
          '病历质量分': 1.0,
          '药占比': 1.0,
          '耗占比': 1.0,
          '院感发生率': 1.0,
          '满意度评分': 1.0
        }
      });
      return;
    }

    const configData = fs.readFileSync(configPath, 'utf-8');
    const config: Config = JSON.parse(configData);

    res.json({
      success: true,
      data: config.radarWeights || {}
    });
  } catch (error) {
    console.error('获取雷达图权重失败:', error);
    res.status(500).json({ error: '获取雷达图权重失败' });
  }
});

export default router;