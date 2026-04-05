/**
 * DirectorDash 首页应用入口
 * 初始化并协调所有可视化组件
 */

import { RadarChart } from './RadarChart.js';
import { TrendChart } from './TrendChart.js';
import { AlertList } from './AlertList.js';
import { DepartmentCompare } from './DepartmentCompare.js';

// ECharts 全局类型声明（CDN 引入）
declare const echarts: any;

// API 基础地址
const API_BASE = '/api';

// 全局组件实例
let radarChart: RadarChart | null = null;
let trendChart: TrendChart | null = null;
let alertList: AlertList | null = null;
let departmentCompare: DepartmentCompare | null = null;

// 当前选中的科室
let selectedDepartment: string | null = null;

// 当前时间范围
let currentTimeRange: string = '12m';
let currentCustomStart: string = '';
let currentCustomEnd: string = '';

// 排行榜数据缓存
interface RankingData {
  department: string;
  score: number;
  category: string;
}

/**
 * 初始化所有组件
 */
function initializeComponents(): void {
  // 显示全局 Loading 遮罩（初始加载时）
  if (typeof window !== 'undefined' && window.showGlobalLoading) {
    window.showGlobalLoading();
  }

  // 初始化雷达图
  radarChart = new RadarChart('radarChart');
  radarChart.showLoading();

  // 初始化趋势图
  trendChart = new TrendChart('trendChart');
  trendChart.showLoading();

  // 设置时间范围变化回调
  trendChart.setOnTimeRangeChange((range: string, start?: string, end?: string) => {
    currentTimeRange = range;
    currentCustomStart = start || '';
    currentCustomEnd = end || '';
    // 重新加载趋势数据
    if (selectedDepartment) {
      loadTrendsForDepartment(selectedDepartment);
    }
  });

  // 初始化告警列表
  alertList = new AlertList('alertList');

  // 绑定告警列表点击事件 - 点击后钻取到科室详情
  alertList.setOnDepartmentClick((department: string) => {
    navigateToDepartment(department);
  });

  // 初始化科室对比组件
  departmentCompare = new DepartmentCompare('compareChart');
  departmentCompare.setOnDepartmentClick((department: string) => {
    navigateToDepartment(department);
  });

  // 加载数据
  loadAllData();
}

/**
 * 加载所有数据
 */
async function loadAllData(): Promise<void> {
  try {
    await Promise.all([
      loadDepartments(),
      loadAlerts(),
      loadRankings(),
      loadCompare()
    ]);
  } catch (error) {
    console.error('加载数据失败:', error);
  } finally {
    // 所有数据加载完成（包括失败），隐藏全局 Loading
    if (typeof window !== 'undefined' && window.hideGlobalLoading) {
      window.hideGlobalLoading();
    }
  }
}

/**
 * 加载科室数据并更新雷达图
 */
async function loadDepartments(): Promise<void> {
  try {
    const response = await fetch(`${API_BASE}/metrics/all`);
    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    const result = await response.json();
    if (result.success && result.data.departments) {
      radarChart?.setData(result.data.departments);
      radarChart?.hideLoading();

      // 如果有数据，默认选中第一个科室的趋势
      if (result.data.departments.length > 0) {
        selectedDepartment = result.data.departments[0].department;
        if (selectedDepartment) {
          loadTrendsForDepartment(selectedDepartment);
        }
      }
    }
  } catch (error) {
    console.error('加载科室数据失败:', error);
    radarChart?.hideLoading();
  }
}

/**
 * 加载指定科室的趋势数据
 */
async function loadTrendsForDepartment(department: string): Promise<void> {
  if (!trendChart) return;

  try {
    trendChart.showLoading();

    // 构建查询参数
    let url = `${API_BASE}/trends/${encodeURIComponent(department)}`;
    const params: string[] = [];

    if (currentTimeRange === 'custom' && currentCustomStart && currentCustomEnd) {
      params.push(`start=${currentCustomStart}`);
      params.push(`end=${currentCustomEnd}`);
    } else if (currentTimeRange !== 'all') {
      // 将 '3m', '6m', '12m' 转换为 months 参数
      const monthsMap: Record<string, string> = { '3m': '3', '6m': '6', '12m': '12' };
      if (monthsMap[currentTimeRange]) {
        params.push(`months=${monthsMap[currentTimeRange]}`);
      }
    }

    if (params.length > 0) {
      url += '?' + params.join('&');
    }

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    const result = await response.json();
    if (result.success && result.data) {
      trendChart.setData(result.data);
      trendChart.hideLoading();
    }
  } catch (error) {
    console.error('加载趋势数据失败:', error);
    trendChart?.hideLoading();
  }
}

/**
 * 加载异常告警
 */
async function loadAlerts(): Promise<void> {
  if (!alertList) return;

  try {
    await alertList.loadAlerts();
  } catch (error) {
    console.error('加载告警数据失败:', error);
  }
}

/**
 * 加载排行榜数据
 */
async function loadRankings(): Promise<void> {
  try {
    const response = await fetch(`${API_BASE}/metrics/all`);
    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    const result = await response.json();
    if (result.success && result.data.departments) {
      renderRankings(result.data.departments);
    }
  } catch (error) {
    console.error('加载排行榜数据失败:', error);
  }
}

/**
 * 加载科室对比数据
 */
async function loadCompare(): Promise<void> {
  try {
    if (departmentCompare) {
      await departmentCompare.loadData();
    }
  } catch (error) {
    console.error('加载科室对比数据失败:', error);
  }
}

/**
 * 渲染排行榜 - 三列展示：业务量TOP5、质控进步TOP5、满意度TOP5
 */
function renderRankings(departments: any[]): void {
  const container = document.getElementById('rankingChart');
  if (!container) return;

  if (departments.length === 0) {
    container.innerHTML = '<div class="loading">暂无数据</div>';
    return;
  }

  // 1. 业务量TOP5 - 按门诊人次+住院人次排序
  const businessTop5 = [...departments]
    .map(dept => ({
      department: dept.department,
      value: (dept.his?.outpatientVisits || 0) + (dept.his?.inpatientVisits || 0)
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 2. 质控进步TOP5 - 按病历质量分排序
  const qualityTop5 = [...departments]
    .map(dept => ({
      department: dept.department,
      value: dept.quality?.medicalRecordScore || 0
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 3. 满意度TOP5 - 按满意度评分排序
  const satisfactionTop5 = [...departments]
    .map(dept => ({
      department: dept.department,
      value: dept.satisfaction?.satisfactionScore || 0
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 生成单个排行榜 HTML
  function createRankingList(items: { department: string; value: number }[], unit: string = ''): string {
    return items.map((item, index) => {
      const rankClass = index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : 'normal';
      const displayValue = unit === '%'
        ? item.value.toFixed(1) + '%'
        : item.value.toLocaleString();
      return `
        <div class="ranking-item">
          <div class="ranking-rank ${rankClass}">${index + 1}</div>
          <div class="ranking-name">${item.department}</div>
          <div class="ranking-value">${displayValue}</div>
        </div>
      `;
    }).join('');
  }

  // 渲染三列排行榜
  container.innerHTML = `
    <div class="ranking-container">
      <div class="ranking-section">
        <h4>📈 业务量 TOP5</h4>
        ${createRankingList(businessTop5)}
      </div>
      <div class="ranking-section">
        <h4>🏥 质控进步 TOP5</h4>
        ${createRankingList(qualityTop5)}
      </div>
      <div class="ranking-section">
        <h4>⭐ 满意度 TOP5</h4>
        ${createRankingList(satisfactionTop5)}
      </div>
    </div>
  `;

  // 排行榜点击钻取到详情页
  container.querySelectorAll('.ranking-item').forEach(item => {
    item.addEventListener('click', () => {
      const deptName = item.querySelector('.ranking-name')?.textContent;
      if (deptName) {
        navigateToDepartment(deptName);
      }
    });
    (item as HTMLElement).style.cursor = 'pointer';
  });
}

/**
 * 导航到科室详情页
 */
function navigateToDepartment(department: string): void {
  window.location.href = `department.html?dept=${encodeURIComponent(department)}`;
}

/**
 * 设置模块间联动
 */
function setupModuleLinkage(): void {
  // 雷达图点击 -> 更新趋势图
  if (radarChart) {
    // RadarChart 组件已有 tooltip 联动
  }

  // 告警列表点击 -> 钻取详情 (已在 AlertList 内部处理)
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
  initializeComponents();
  setupModuleLinkage();
});