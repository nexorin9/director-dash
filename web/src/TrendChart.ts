/**
 * 指标趋势折线图组件
 * 绘制各指标近12个月趋势折线图，支持多指标叠加和切换显示
 */

// ECharts 全局类型声明（CDN 引入）
declare const echarts: any;

// 历史趋势数据点
export interface TrendDataPoint {
  month: string;
  his: {
    outpatientVisits: number;
    inpatientVisits: number;
    avgCost: number;
    avgStayDays: number;
    bedOccupancyRate: number;
  };
  quality: {
    medicalRecordScore: number;
    drugRatio: number;
    materialRatio: number;
    infectionRate: number;
  };
  satisfaction: {
    satisfactionScore: number;
    complaintRate: number;
  };
}

// 科室趋势历史
export interface DepartmentTrend {
  department: string;
  periods: TrendDataPoint[];
}

// 指标系列配置
export interface TrendSeriesConfig {
  key: string;
  name: string;
  color: string;
  unit: string;
  direction: 'normal' | 'inverse'; // normal: 越高越好, inverse: 越低越好
}

// 趋势图指标配置
const TREND_SERIES: TrendSeriesConfig[] = [
  { key: 'outpatientVisits', name: '门诊人次', color: '#00d4ff', unit: '人次', direction: 'normal' },
  { key: 'inpatientVisits', name: '住院人次', color: '#7b2ff7', unit: '人次', direction: 'normal' },
  { key: 'avgCost', name: '均次费用', color: '#ffaa00', unit: '元', direction: 'inverse' },
  { key: 'avgStayDays', name: '平均住院日', color: '#ff6464', unit: '天', direction: 'inverse' },
  { key: 'bedOccupancyRate', name: '床位使用率', color: '#00ff88', unit: '%', direction: 'normal' },
  { key: 'medicalRecordScore', name: '病历质量分', color: '#00d4ff', unit: '分', direction: 'normal' },
  { key: 'drugRatio', name: '药占比', color: '#ff6464', unit: '%', direction: 'inverse' },
  { key: 'materialRatio', name: '耗占比', color: '#ffaa00', unit: '%', direction: 'inverse' },
  { key: 'infectionRate', name: '院感发生率', color: '#ff6464', unit: '%', direction: 'inverse' },
  { key: 'satisfactionScore', name: '满意度评分', color: '#00ff88', unit: '分', direction: 'normal' },
  { key: 'complaintRate', name: '投诉率', color: '#ff6464', unit: '%', direction: 'inverse' }
];

export class TrendChart {
  private chart: any;
  private container: HTMLElement;
  private departmentTrends: DepartmentTrend | null = null;
  private selectedMetrics: string[] = ['outpatientVisits', 'satisfactionScore'];
  private timeRange: '3m' | '6m' | '12m' | 'all' | 'custom' = '12m';
  private customStartMonth: string = '';
  private customEndMonth: string = '';
  private onTimeRangeChange: ((range: string, start?: string, end?: string) => void) | null = null;

  // 指标分组（用于分类切换）
  private metricGroups = {
    '业务量': ['outpatientVisits', 'inpatientVisits', 'bedOccupancyRate'],
    '费用效率': ['avgCost', 'avgStayDays'],
    '质量安全': ['medicalRecordScore', 'drugRatio', 'materialRatio', 'infectionRate'],
    '满意度': ['satisfactionScore', 'complaintRate']
  };

  constructor(containerId: string) {
    const container = document.getElementById(containerId);
    if (!container) {
      throw new Error(`Container element '${containerId}' not found`);
    }
    this.container = container;
    this.chart = echarts.init(container);

    // 创建时间范围选择器 UI
    this.createTimeRangeSelector();

    // 响应窗口大小变化
    window.addEventListener('resize', () => {
      this.chart.resize();
    });
  }

  /**
   * 创建时间范围选择器 UI
   */
  private createTimeRangeSelector(): void {
    // 创建选择器容器
    const selector = document.createElement('div');
    selector.className = 'trend-time-selector';
    selector.style.cssText = `
      display: flex;
      gap: 8px;
      margin-bottom: 10px;
      align-items: center;
      flex-wrap: wrap;
    `;

    // 时间范围按钮配置
    const buttons: { label: string; value: string }[] = [
      { label: '近3月', value: '3m' },
      { label: '近6月', value: '6m' },
      { label: '近12月', value: '12m' },
      { label: '全部', value: 'all' }
    ];

    // 创建按钮
    buttons.forEach(btn => {
      const button = document.createElement('button');
      button.textContent = btn.label;
      button.dataset.value = btn.value;
      button.className = 'trend-time-btn';
      button.style.cssText = `
        padding: 4px 12px;
        border: 1px solid rgba(100, 130, 200, 0.3);
        background: rgba(30, 40, 80, 0.6);
        color: #8b9dc3;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        transition: all 0.2s;
      `;

      // 选中状态
      if (btn.value === this.timeRange) {
        button.style.background = 'rgba(0, 212, 255, 0.2)';
        button.style.borderColor = 'rgba(0, 212, 255, 0.5)';
        button.style.color = '#00d4ff';
      }

      button.addEventListener('click', () => {
        this.selectTimeRange(btn.value);
      });

      selector.appendChild(button);
    });

    // 创建自定义日期选择器
    const customDiv = document.createElement('div');
    customDiv.style.cssText = 'display: flex; align-items: center; gap: 6px;';

    const startInput = document.createElement('input');
    startInput.type = 'month';
    startInput.className = 'trend-custom-start';
    startInput.style.cssText = `
      padding: 4px 8px;
      border: 1px solid rgba(100, 130, 200, 0.3);
      background: rgba(20, 30, 60, 0.8);
      color: #fff;
      border-radius: 4px;
      font-size: 12px;
      width: 130px;
    `;

    const endInput = document.createElement('input');
    endInput.type = 'month';
    endInput.className = 'trend-custom-end';
    endInput.style.cssText = `
      padding: 4px 8px;
      border: 1px solid rgba(100, 130, 200, 0.3);
      background: rgba(20, 30, 60, 0.8);
      color: #fff;
      border-radius: 4px;
      font-size: 12px;
      width: 130px;
    `;

    const applyBtn = document.createElement('button');
    applyBtn.textContent = '应用';
    applyBtn.className = 'trend-custom-apply';
    applyBtn.style.cssText = `
      padding: 4px 12px;
      border: 1px solid rgba(0, 212, 255, 0.5);
      background: rgba(0, 212, 255, 0.2);
      color: #00d4ff;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
      transition: all 0.2s;
    `;

    customDiv.appendChild(document.createTextNode('自定义:'));
    customDiv.appendChild(startInput);
    customDiv.appendChild(document.createTextNode('至'));
    customDiv.appendChild(endInput);
    customDiv.appendChild(applyBtn);

    // 应用按钮点击事件
    applyBtn.addEventListener('click', () => {
      const start = startInput.value; // YYYY-MM format
      const end = endInput.value;
      if (start && end && start <= end) {
        this.setCustomDateRange(start, end);
        this.updateButtonStates(selector, 'custom');
      }
    });

    selector.appendChild(customDiv);

    // 将选择器插入到容器顶部
    this.container.insertBefore(selector, this.container.firstChild);
  }

  /**
   * 选择时间范围
   */
  private selectTimeRange(value: string): void {
    this.timeRange = value as '3m' | '6m' | '12m' | 'all';
    this.updateChart();

    // 通知回调
    if (this.onTimeRangeChange) {
      this.onTimeRangeChange(value);
    }

    // 更新按钮状态
    const selector = this.container.querySelector('.trend-time-selector');
    if (selector) {
      this.updateButtonStates(selector, value);
    }
  }

  /**
   * 更新按钮选中状态
   */
  private updateButtonStates(selector: Element, activeValue: string): void {
    const buttons = selector.querySelectorAll('.trend-time-btn');
    buttons.forEach(btn => {
      const btnValue = (btn as HTMLElement).dataset.value;
      if (btnValue === activeValue) {
        (btn as HTMLElement).style.background = 'rgba(0, 212, 255, 0.2)';
        (btn as HTMLElement).style.borderColor = 'rgba(0, 212, 255, 0.5)';
        (btn as HTMLElement).style.color = '#00d4ff';
      } else {
        (btn as HTMLElement).style.background = 'rgba(30, 40, 80, 0.6)';
        (btn as HTMLElement).style.borderColor = 'rgba(100, 130, 200, 0.3)';
        (btn as HTMLElement).style.color = '#8b9dc3';
      }
    });
  }

  /**
   * 设置科室趋势数据
   */
  setData(trend: DepartmentTrend): void {
    this.departmentTrends = trend;
    this.updateChart();
  }

  /**
   * 选择要显示的指标
   */
  setSelectedMetrics(metrics: string[]): void {
    this.selectedMetrics = metrics;
    this.updateChart();
  }

  /**
   * 添加一个指标到显示列表
   */
  addMetric(metric: string): void {
    if (!this.selectedMetrics.includes(metric)) {
      this.selectedMetrics.push(metric);
      this.updateChart();
    }
  }

  /**
   * 从显示列表移除一个指标
   */
  removeMetric(metric: string): void {
    const idx = this.selectedMetrics.indexOf(metric);
    if (idx !== -1) {
      this.selectedMetrics.splice(idx, 1);
      this.updateChart();
    }
  }

  /**
   * 设置时间范围
   */
  setTimeRange(range: '3m' | '6m' | '12m' | 'all' | 'custom'): void {
    this.timeRange = range;
    this.updateChart();
  }

  /**
   * 设置自定义日期范围
   */
  setCustomDateRange(startMonth: string, endMonth: string): void {
    this.customStartMonth = startMonth;
    this.customEndMonth = endMonth;
    this.timeRange = 'custom';
    this.updateChart();
    if (this.onTimeRangeChange) {
      this.onTimeRangeChange('custom', startMonth, endMonth);
    }
  }

  /**
   * 获取当前时间范围
   */
  getTimeRange(): string {
    return this.timeRange;
  }

  /**
   * 获取自定义日期范围
   */
  getCustomDateRange(): { start: string; end: string } | null {
    if (this.timeRange === 'custom') {
      return { start: this.customStartMonth, end: this.customEndMonth };
    }
    return null;
  }

  /**
   * 设置时间范围变化回调
   */
  setOnTimeRangeChange(callback: (range: string, start?: string, end?: string) => void): void {
    this.onTimeRangeChange = callback;
  }

  /**
   * 获取当前选中指标
   */
  getSelectedMetrics(): string[] {
    return [...this.selectedMetrics];
  }

  /**
   * 获取指标分组
   */
  getMetricGroups(): Record<string, string[]> {
    return { ...this.metricGroups };
  }

  /**
   * 根据时间范围筛选数据
   */
  private filterDataByTimeRange(data: TrendDataPoint[]): TrendDataPoint[] {
    if (!data || data.length === 0) return [];

    let monthsToShow: number;
    switch (this.timeRange) {
      case '3m': monthsToShow = 3; break;
      case '6m': monthsToShow = 6; break;
      case '12m': monthsToShow = 12; break;
      case 'all': monthsToShow = data.length; break;
      default: monthsToShow = 12;
    }

    return data.slice(-monthsToShow);
  }

  /**
   * 从 TrendDataPoint 中提取指定指标的值
   */
  private extractMetricValue(point: TrendDataPoint, metric: string): number {
    if (metric in point.his) {
      return (point.his as any)[metric];
    } else if (metric in point.quality) {
      return (point.quality as any)[metric];
    } else if (metric in point.satisfaction) {
      return (point.satisfaction as any)[metric];
    }
    return 0;
  }

  /**
   * 获取指标配置
   */
  private getMetricConfig(metric: string): TrendSeriesConfig | undefined {
    return TREND_SERIES.find(s => s.key === metric);
  }

  /**
   * 获取指标的Y轴配置
   */
  private getYAxisConfig(metrics: string[]): any[] {
    // 双Y轴：左边业务量/满意度相关，右边比例/费用相关
    const leftMetrics = ['outpatientVisits', 'inpatientVisits', 'satisfactionScore', 'medicalRecordScore'];
    const rightMetrics = ['avgCost', 'avgStayDays', 'bedOccupancyRate', 'drugRatio', 'materialRatio', 'infectionRate', 'complaintRate'];

    const hasLeft = metrics.some(m => leftMetrics.includes(m));
    const hasRight = metrics.some(m => rightMetrics.includes(m));

    const axes: any[] = [];

    if (hasLeft && hasRight) {
      // 双Y轴
      axes.push({
        type: 'value',
        name: '量/分',
        position: 'left',
        axisLine: { show: true, lineStyle: { color: '#00d4ff' } },
        axisLabel: { color: '#8b9dc3' },
        splitLine: { lineStyle: { color: 'rgba(100, 130, 200, 0.1)' } }
      });
      axes.push({
        type: 'value',
        name: '比例/费用',
        position: 'right',
        axisLine: { show: true, lineStyle: { color: '#ffaa00' } },
        axisLabel: { color: '#8b9dc3' },
        splitLine: { show: false }
      });
    } else if (hasLeft) {
      // 单Y轴左边
      axes.push({
        type: 'value',
        name: '',
        position: 'left',
        axisLine: { show: false },
        axisLabel: { color: '#8b9dc3' },
        splitLine: { lineStyle: { color: 'rgba(100, 130, 200, 0.1)' } }
      });
    } else if (hasRight) {
      // 单Y轴右边
      axes.push({
        type: 'value',
        name: '',
        position: 'right',
        axisLine: { show: false },
        axisLabel: { color: '#8b9dc3' },
        splitLine: { lineStyle: { color: 'rgba(100, 130, 200, 0.1)' } }
      });
    } else {
      // 默认
      axes.push({
        type: 'value',
        position: 'left',
        axisLabel: { color: '#8b9dc3' },
        splitLine: { lineStyle: { color: 'rgba(100, 130, 200, 0.1)' } }
      });
    }

    return axes;
  }

  /**
   * 获取指标使用的Y轴索引
   */
  private getYAxisIndex(metric: string): number {
    const rightMetrics = ['avgCost', 'avgStayDays', 'bedOccupancyRate', 'drugRatio', 'materialRatio', 'infectionRate', 'complaintRate'];
    return rightMetrics.includes(metric) ? 1 : 0;
  }

  /**
   * 更新图表
   */
  private updateChart(): void {
    if (!this.departmentTrends || this.departmentTrends.periods.length === 0) {
      this.chart.clear();
      return;
    }

    // 筛选时间范围内的数据
    const filteredData = this.filterDataByTimeRange(this.departmentTrends.periods);

    if (filteredData.length === 0) {
      this.chart.clear();
      return;
    }

    // 提取月份标签
    const months = filteredData.map(p => p.month);

    // 构建系列数据
    const seriesData = this.selectedMetrics.map(metric => {
      const config = this.getMetricConfig(metric);
      if (!config) return null;

      const values = filteredData.map(p => this.extractMetricValue(p, metric));

      return {
        name: config.name,
        type: 'line',
        yAxisIndex: this.getYAxisIndex(metric),
        data: values,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: {
          color: config.color,
          width: 2
        },
        itemStyle: {
          color: config.color
        },
        areaStyle: config.direction === 'inverse' ? {
          color: `${config.color}15`
        } : {
          color: `${config.color}08`
        }
      };
    }).filter(s => s !== null);

    // 获取Y轴配置
    const yAxisConfig = this.getYAxisConfig(this.selectedMetrics);

    // 配置选项
    const option: any = {
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(30, 40, 80, 0.9)',
        borderColor: 'rgba(100, 130, 200, 0.3)',
        textStyle: { color: '#fff' },
        axisPointer: {
          type: 'cross',
          lineStyle: { color: 'rgba(100, 130, 200, 0.3)' },
          crossStyle: { color: 'rgba(100, 130, 200, 0.3)' }
        },
        formatter: (params: any) => {
          if (!params || params.length === 0) return '';
          const month = params[0].axisValue;
          let html = `<div style="font-weight:600;margin-bottom:8px;">${month}</div>`;

          params.forEach((p: any) => {
            const config = this.getMetricConfig(p.seriesName);
            const unit = config?.unit || '';
            const direction = config?.direction || 'normal';

            // 异常检测：如果值超出范围，显示红色
            let style = '';
            if (direction === 'inverse' && p.value > 100) {
              style = 'color:#ff6464;font-weight:600;';
            }

            html += `<div style="${style}">${p.marker} ${p.seriesName}: ${p.value}${unit}</div>`;
          });

          return html;
        }
      },
      legend: {
        data: this.selectedMetrics.map(m => this.getMetricConfig(m)?.name || m),
        bottom: 10,
        textStyle: { color: '#8b9dc3' },
        type: 'scroll',
        pageTextStyle: { color: '#8b9dc3' }
      },
      grid: {
        left: 60,
        right: 60,
        top: 40,
        bottom: 60
      },
      xAxis: {
        type: 'category',
        data: months,
        boundaryGap: false,
        axisLine: { lineStyle: { color: 'rgba(100, 130, 200, 0.3)' } },
        axisLabel: { color: '#8b9dc3', fontSize: 11 },
        axisTick: { show: false }
      },
      yAxis: yAxisConfig,
      series: seriesData,
      // 数据缩放（如果数据点太多）
      dataZoom: months.length > 12 ? [
        {
          type: 'inside',
          start: 0,
          end: 100
        },
        {
          type: 'slider',
          show: months.length > 12,
          bottom: 25,
          height: 20,
          borderColor: 'rgba(100, 130, 200, 0.3)',
          fillerColor: 'rgba(0, 212, 255, 0.1)',
          textStyle: { color: '#8b9dc3' }
        }
      ] : undefined
    };

    this.chart.setOption(option, true);
  }

  /**
   * 销毁图表
   */
  dispose(): void {
    this.chart.dispose();
  }

  /**
   * 显示加载状态
   */
  showLoading(): void {
    this.chart.showLoading({
      text: '加载中...',
      color: '#00d4ff',
      textColor: '#8b9dc3',
      maskColor: 'rgba(30, 40, 80, 0.8)'
    });
  }

  /**
   * 隐藏加载状态
   */
  hideLoading(): void {
    this.chart.hideLoading();
  }
}