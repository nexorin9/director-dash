/**
 * 院长管理驾驶舱 - API 服务入口
 */
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

// 获取当前文件目录
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 创建 Express 应用
const app: Express = express();

// 中间件配置
app.use(cors());  // 允许跨域
app.use(express.json());  // JSON 解析
app.use(express.urlencoded({ extended: true }));

// 静态文件服务 (前端页面)
app.use(express.static(path.join(__dirname, '../../web')));

// 健康检查端点
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'DirectorDash API',
    timestamp: new Date().toISOString()
  });
});

// 启动服务器
const PORT = process.env.PORT || 3000;

// 路由模块 - 延迟导入避免循环依赖，等待所有路由注册完成后再启动服务器
async function startServer() {
  try {
    // 注册科室路由
    try {
      const deptModule = await import('./routes/departments.js');
      app.use('/api/departments', deptModule.default);
      console.log('科室路由已注册');
    } catch (err: any) {
      console.warn('科室路由未注册:', err.message);
    }

    // 注册指标路由
    try {
      const metricsModule = await import('./routes/metrics.js');
      app.use('/api/metrics', metricsModule.default);
      console.log('指标路由已注册');
    } catch (err: any) {
      console.warn('指标路由未注册:', err.message);
    }

    // 注册告警路由
    try {
      const alertsModule = await import('./routes/alerts.js');
      app.use('/api/alerts', alertsModule.default);
      console.log('告警路由已注册');
    } catch (err: any) {
      console.warn('告警路由未注册:', err.message);
    }

    // 注册配置路由
    try {
      const configModule = await import('./routes/config.js');
      app.use('/api/config', configModule.default);
      console.log('配置路由已注册');
    } catch (err: any) {
      console.warn('配置路由未注册:', err.message);
    }

    // 404 处理 - 必须注册在所有路由之后
    app.use((_req: Request, res: Response) => {
      res.status(404).json({ error: 'Not Found' });
    });

    app.listen(PORT, () => {
      console.log(`院长管理驾驶舱 API 服务已启动`);
      console.log(`监听端口: ${PORT}`);
      console.log(`健康检查: http://localhost:${PORT}/api/health`);
    });
  } catch (err) {
    console.error('服务器启动失败:', err);
    process.exit(1);
  }
}

startServer();

export default app;
