/**
 * 科室雷达图组件
 * 绘制多科室综合指标雷达图对比，支持切换显示不同科室数据
 * 异常指标使用红色高亮标记
 * 支持从API加载权重配置
 */

// ECharts 全局类型声明（CDN 引入）
declare const echarts: any;

// 科室综合指标数据类型（前端定义，与后端 CombinedDepartmentData 对齐）
export interface DepartmentMetrics {
  department: string;
  category: string;
  period: string;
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
  abnormalIndicators: AbnormalIndicator[];
}

export interface AbnormalIndicator {
  indicator: string;
  value: number;
  threshold: number;
  sigma: number;
  direction: 'high' | 'low';
}

interface RadarIndicatorConfig {
  name: string;
  max: number;
  weight: number;
  direction: 'normal' | 'inverse';
}

interface RadarSeriesDataPoint {
  department: string;
  values: number[];
  abnormalIndices: number[];
}

export class RadarChart {
  private chart: any;
  private container: HTMLElement;
  private departments: DepartmentMetrics[] = [];
  private selectedDepartments: string[] = [];
  private abnormalIndicators: Map<string, number[]> = new Map();
  private weightsLoaded: boolean = false;

  // 雷达图指标配置（归一化到 0-100）
  // direction: normal=越高越好, inverse=越低越好
  private indicatorConfig: RadarIndicatorConfig[] = [
    { name: '门诊人次', max: 100, weight: 1.0, direction: 'normal' },
    { name: '住院人次', max: 100, weight: 1.0, direction: 'normal' },
    { name: '均次费用', max: 100, weight: 1.0, direction: 'inverse' },
    { name: '平均住院日', max: 100, weight: 1.0, direction: 'inverse' },
    { name: '床位使用率', max: 100, weight: 1.0, direction: 'normal' },
    { name: '病历质量分', max: 100, weight: 1.0, direction: 'normal' },
    { name: '药占比', max: 100, weight: 1.0, direction: 'inverse' },
    { name: '耗占比', max: 100, weight: 1.0, direction: 'inverse' },
    { name: '院感发生率', max: 100, weight: 1.0, direction: 'inverse' },
    { name: '满意度评分', max: 100, weight: 1.0, direction: 'normal' }
  ];

  constructor(containerId: string) {
    const container = document.getElementById(containerId);
    if (!container) {
      throw new Error(`Container element '${containerId}' not found`);
    }
    this.container = container;
    this.chart = echarts.init(container);

    // 响应窗口大小变化
    window.addEventListener('resize', () => {
      this.chart.resize();
    });

    // 加载权重配置
    this.loadWeights();
  }

  /**
   * 从API加载权重配置
   */
  private async loadWeights(): Promise<void> {
    try {
      const response = await fetch('/api/config/radar-weights');
      const result = await response.json();

      if (result.success && result.data) {
        const weights = result.data as Record<string, number>;
        // 更新各指标的权重
        this.indicatorConfig.forEach(config => {
          if (weights[config.name] !== undefined) {
            config.weight = weights[config.name];
          }
        });
        this.weightsLoaded = true;
        console.log('[RadarChart] 权重配置已加载:', weights);

        // 如果已有数据，重新渲染图表
        if (this.departments.length > 0) {
          this.updateChart();
        }
      }
    } catch (err) {
      console.warn('[RadarChart] 权重配置加载失败，使用默认值:', err);
      this.weightsLoaded = true;
    }
  }

  /**
   * 手动设置指标权重（覆盖API加载的权重）
   */
  setWeights(weights: Record<string, number>): void {
    this.indicatorConfig.forEach(config => {
      if (weights[config.name] !== undefined) {
        config.weight = weights[config.name];
      }
    });
    this.weightsLoaded = true;
    if (this.departments.length > 0) {
      this.updateChart();
    }
  }

  /**
   * 获取当前权重配置
   */
  getWeights(): Record<string, number> {
    const weights: Record<string, number> = {};
    this.indicatorConfig.forEach(config => {
      weights[config.name] = config.weight;
    });
    return weights;
  }

  /**
   * 设置科室数据
   */
  setData(departments: DepartmentMetrics[]): void {
    this.departments = departments;
    this.buildAbnormalIndexMap();
    this.updateChart();
  }

  /**
   * 选择要显示的科室（支持多选）
   */
  setSelectedDepartments(departmentNames: string[]): void {
    this.selectedDepartments = departmentNames;
    this.updateChart();
  }

  /**
   * 切换单个科室的选中状态
   */
  toggleDepartment(departmentName: string): void {
    const index = this.selectedDepartments.indexOf(departmentName);
    if (index === -1) {
      this.selectedDepartments.push(departmentName);
    } else {
      this.selectedDepartments.splice(index, 1);
    }
    this.updateChart();
  }

  /**
   * 获取当前选中的科室
   */
  getSelectedDepartments(): string[] {
    return [...this.selectedDepartments];
  }

  /**
   * 构建异常指标索引映射
   */
  private buildAbnormalIndexMap(): void {
    this.abnormalIndicators.clear();

    for (const dept of this.departments) {
      const abnormalIndices: number[] = [];

      dept.abnormalIndicators.forEach(indicator => {
        const idx = this.indicatorConfig.findIndex(c => c.name === indicator.indicator);
        if (idx !== -1) {
          abnormalIndices.push(idx);
        }
      });

      this.abnormalIndicators.set(dept.department, abnormalIndices);
    }
  }

  /**
   * 计算归一化值（0-100），应用权重影响
   * 权重越高，该指标的相对分值越容易偏高
   */
  private normalizeValue(value: number, indicator: RadarIndicatorConfig): number {
    // 基础归一化到0-100
    let normalized: number;
    if (indicator.direction === 'inverse') {
      // 对于反向指标（越低越好），取反向值
      normalized = Math.max(0, Math.min(100, 100 - value));
    } else {
      normalized = Math.max(0, Math.min(100, value));
    }

    // 应用权重：权重影响最终分值的放大程度
    // 权重范围通常是0.5-2.0，我们将其映射到0.7-1.3的系数
    const weightFactor = 0.7 + (indicator.weight - 0.5) * 0.4;
    return Math.max(0, Math.min(100, normalized * weightFactor));
  }

  /**
   * 从科室数据提取雷达图系列
   */
  private extractRadarSeriesData(dept: DepartmentMetrics): RadarSeriesDataPoint {
    const values = [
      this.normalizeValue(dept.his.outpatientVisits, this.indicatorConfig[0]),
      this.normalizeValue(dept.his.inpatientVisits, this.indicatorConfig[1]),
      this.normalizeValue(dept.his.avgCost, this.indicatorConfig[2]),
      this.normalizeValue(dept.his.avgStayDays, this.indicatorConfig[3]),
      this.normalizeValue(dept.his.bedOccupancyRate, this.indicatorConfig[4]),
      this.normalizeValue(dept.quality.medicalRecordScore, this.indicatorConfig[5]),
      this.normalizeValue(dept.quality.drugRatio, this.indicatorConfig[6]),
      this.normalizeValue(dept.quality.materialRatio, this.indicatorConfig[7]),
      this.normalizeValue(dept.quality.infectionRate, this.indicatorConfig[8]),
      this.normalizeValue(dept.satisfaction.satisfactionScore, this.indicatorConfig[9])
    ];

    return {
      department: dept.department,
      values,
      abnormalIndices: this.abnormalIndicators.get(dept.department) || []
    };
  }

  /**
   * 更新图表
   */
  private updateChart(): void {
    if (this.departments.length === 0) {
      this.chart.clear();
      return;
    }

    // 确定要显示的科室
    let deptsToShow = this.selectedDepartments.length > 0
      ? this.departments.filter(d => this.selectedDepartments.includes(d.department))
      : this.departments.slice(0, 5); // 默认显示前5个科室

    // 提取指标名称和配置
    const indicatorNames = this.indicatorConfig.map(c => c.name);

    // 构建雷达图指标（使用权重调整max值）
    const radarIndicator = this.indicatorConfig.map((config, idx) => ({
      name: config.name,
      max: 100 * (0.8 + config.weight * 0.2) // 权重影响显示范围
    }));

    // 构建系列数据
    const seriesData: any[] = deptsToShow.map((dept, deptIdx) => {
      const data = this.extractRadarSeriesData(dept);
      const colors = ['#00d4ff', '#7b2ff7', '#00ff88', '#ff6464', '#ffaa00'];
      const color = colors[deptIdx % colors.length];

      return {
        value: data.values,
        name: dept.department,
        lineStyle: {
          color: color,
          width: 2
        },
        areaStyle: {
          color: `${color}33` // 20% opacity
        },
        itemStyle: {
          color: color
        }
      };
    });

    // 检查哪些指标在任何选中科室中是异常的
    const globalAbnormalIndices = new Set<number>();
    for (const dept of deptsToShow) {
      const abnormalIndices = this.abnormalIndicators.get(dept.department) || [];
      abnormalIndices.forEach(idx => globalAbnormalIndices.add(idx));
    }

    // 为异常指标添加标记
    const markPoint: any = globalAbnormalIndices.size > 0 ? {
      data: Array.from(globalAbnormalIndices).map(idx => ({
        coord: [idx, 100 * (0.8 + this.indicatorConfig[idx].weight * 0.2)],
        symbol: 'circle',
        symbolSize: 12,
        itemStyle: {
          color: '#ff6464',
          borderColor: '#fff',
          borderWidth: 2
        }
      }))
    } : undefined;

    // 配置选项
    const option: any = {
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(30, 40, 80, 0.9)',
        borderColor: 'rgba(100, 130, 200, 0.3)',
        textStyle: {
          color: '#fff'
        },
        formatter: (params: any) => {
          const dept = params.name;
          const values = params.value;
          const idx = params.dataIndex;
          let html = `<div style="font-weight:600;margin-bottom:8px;">${dept}</div>`;

          indicatorNames.forEach((name, i) => {
            const abnormalIdx = this.abnormalIndicators.get(dept)?.indexOf(i);
            const isAbnormal = abnormalIdx !== undefined && abnormalIdx !== -1;
            const abnormalStyle = isAbnormal ? 'color:#ff6464;font-weight:600;' : '';
            const weightInfo = this.indicatorConfig[i].weight !== 1.0
              ? ` <span style="color:#888;font-size:10px;">(权重${this.indicatorConfig[i].weight.toFixed(1)})</span>`
              : '';
            html += `<div style="${abnormalStyle}">${name}: ${values[i].toFixed(1)}${weightInfo}</div>`;
          });

          return html;
        }
      },
      legend: {
        data: deptsToShow.map(d => d.department),
        bottom: 10,
        textStyle: {
          color: '#8b9dc3'
        }
      },
      radar: {
        indicator: radarIndicator,
        shape: 'polygon',
        splitNumber: 5,
        axisName: {
          color: '#8b9dc3',
          fontSize: 12
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(100, 130, 200, 0.2)'
          }
        },
        splitArea: {
          show: true,
          areaStyle: {
            color: ['rgba(100, 130, 200, 0.05)', 'rgba(100, 130, 200, 0.1)']
          }
        },
        axisLine: {
          lineStyle: {
            color: 'rgba(100, 130, 200, 0.3)'
          }
        }
      },
      series: [{
        type: 'radar',
        data: seriesData,
        markPoint: markPoint as any
      }]
    };

    this.chart.setOption(option);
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