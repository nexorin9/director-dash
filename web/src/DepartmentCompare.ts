/**
 * 科室横向对比组件
 * 支持选择多个科室进行横向指标对比柱状图
 */

import { getDepartments, getAllMetrics } from './api-client.js';

// ECharts 全局类型声明（CDN 引入）
declare const echarts: any;

export class DepartmentCompare {
  private containerId: string;
  private container: HTMLElement | null;
  private chart: any;
  private departments: string[] = [];
  private selectedDepartments: Set<string> = new Set();
  private metricsData: any[] = [];
  private onDepartmentClick: ((department: string) => void) | null = null;

  constructor(containerId: string) {
    this.containerId = containerId;
    this.container = document.getElementById(containerId);
    if (this.container) {
      this.initUI();
    }
  }

  /**
   * 初始化 UI 结构
   */
  private initUI(): void {
    if (!this.container) return;

    // 创建组件容器
    this.container.innerHTML = `
      <div class="compare-header">
        <div class="compare-title">多科室横向对比</div>
        <div class="compare-selector">
          <select id="deptSelect" multiple style="display:none;"></select>
          <div class="dept-chips" id="deptChips"></div>
          <button class="compare-btn" id="openCompareBtn">+ 添加对比</button>
        </div>
        <div class="compare-metrics">
          <label><input type="checkbox" value="outpatientVisits" checked> 门诊人次</label>
          <label><input type="checkbox" value="inpatientVisits" checked> 住院人次</label>
          <label><input type="checkbox" value="avgCost"> 均次费用</label>
          <label><input type="checkbox" value="avgStayDays"> 平均住院日</label>
          <label><input type="checkbox" value="bedOccupancyRate"> 床位使用率</label>
          <label><input type="checkbox" value="medicalRecordScore"> 病历质量分</label>
          <label><input type="checkbox" value="satisfactionScore"> 满意度</label>
        </div>
      </div>
      <div class="compare-chart" id="compareChart"></div>
      <div class="compare-dropdown" id="deptDropdown" style="display:none;">
        <div class="dropdown-search">
          <input type="text" id="deptSearch" placeholder="搜索科室..." />
        </div>
        <div class="dropdown-list" id="deptList"></div>
      </div>
    `;

    this.bindEvents();
  }

  /**
   * 绑定事件
   */
  private bindEvents(): void {
    // 打开下拉选择
    const openBtn = document.getElementById('openCompareBtn');
    const dropdown = document.getElementById('deptDropdown');
    openBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (dropdown) {
        dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
      }
    });

    // 点击其他地方关闭下拉
    document.addEventListener('click', () => {
      if (dropdown) {
        dropdown.style.display = 'none';
      }
    });

    // 搜索过滤
    const searchInput = document.getElementById('deptSearch');
    searchInput?.addEventListener('input', (e) => {
      const keyword = (e.target as HTMLInputElement).value.toLowerCase();
      this.filterDepartmentList(keyword);
    });

    // 指标选择变化
    const metricCheckboxes = this.container?.querySelectorAll('.compare-metrics input[type="checkbox"]');
    metricCheckboxes?.forEach(checkbox => {
      checkbox.addEventListener('change', () => {
        this.updateChart();
      });
    });
  }

  /**
   * 加载数据
   */
  async loadData(): Promise<void> {
    try {
      this.departments = await getDepartments();
      this.metricsData = await getAllMetrics();
      this.renderDepartmentList(this.departments);
    } catch (error) {
      console.error('加载对比数据失败:', error);
    }
  }

  /**
   * 渲染科室下拉列表
   */
  private renderDepartmentList(depts: string[]): void {
    const deptList = document.getElementById('deptList');
    if (!deptList) return;

    deptList.innerHTML = depts.map(dept => `
      <div class="dropdown-item ${this.selectedDepartments.has(dept) ? 'selected' : ''}" data-dept="${dept}">
        <input type="checkbox" ${this.selectedDepartments.has(dept) ? 'checked' : ''} />
        <span>${dept}</span>
      </div>
    `).join('');

    // 绑定点击事件
    deptList.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const dept = (item as HTMLElement).dataset.dept || '';
        this.toggleDepartment(dept);
      });
    });
  }

  /**
   * 过滤科室列表
   */
  private filterDepartmentList(keyword: string): void {
    const filtered = this.departments.filter(dept =>
      dept.toLowerCase().includes(keyword)
    );
    this.renderDepartmentList(filtered);
  }

  /**
   * 切换科室选中状态
   */
  private toggleDepartment(dept: string): void {
    if (this.selectedDepartments.has(dept)) {
      this.selectedDepartments.delete(dept);
    } else {
      this.selectedDepartments.add(dept);
    }
    this.renderDepartmentChips();
    this.renderDepartmentList(this.departments);
    this.updateChart();
  }

  /**
   * 渲染已选科室标签
   */
  private renderDepartmentChips(): void {
    const chipsContainer = document.getElementById('deptChips');
    if (!chipsContainer) return;

    chipsContainer.innerHTML = Array.from(this.selectedDepartments).map(dept => `
      <span class="chip">
        ${dept}
        <span class="chip-remove" data-dept="${dept}">&times;</span>
      </span>
    `).join('');

    // 绑定移除事件
    chipsContainer.querySelectorAll('.chip-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const dept = (btn as HTMLElement).dataset.dept || '';
        this.toggleDepartment(dept);
      });
    });
  }

  /**
   * 更新图表
   */
  private updateChart(): void {
    if (this.selectedDepartments.size === 0) {
      this.showEmptyState();
      return;
    }

    const chartContainer = document.getElementById('compareChart');
    if (!chartContainer) return;

    // 获取选中的指标
    const selectedMetrics: string[] = [];
    const metricCheckboxes = this.container?.querySelectorAll('.compare-metrics input[type="checkbox"]:checked');
    metricCheckboxes?.forEach(checkbox => {
      selectedMetrics.push((checkbox as HTMLInputElement).value);
    });

    if (selectedMetrics.length === 0) {
      this.showEmptyState('请至少选择一个指标');
      return;
    }

    // 准备图表数据
    const metricLabels: Record<string, string> = {
      outpatientVisits: '门诊人次',
      inpatientVisits: '住院人次',
      avgCost: '均次费用',
      avgStayDays: '平均住院日',
      bedOccupancyRate: '床位使用率',
      medicalRecordScore: '病历质量分',
      satisfactionScore: '满意度'
    };

    // 获取选中科室的数据
    const selectedDepts = Array.from(this.selectedDepartments);
    const seriesData: any[] = [];

    selectedMetrics.forEach(metric => {
      const series: any = {
        name: metricLabels[metric] || metric,
        type: 'bar',
        data: [] as number[]
      };

      selectedDepts.forEach(dept => {
        const deptData = this.metricsData.find((d: any) => d.department === dept);
        if (deptData) {
          // 根据指标路径获取值
          let value = 0;
          if (metric === 'outpatientVisits') value = deptData.his?.outpatientVisits || 0;
          else if (metric === 'inpatientVisits') value = deptData.his?.inpatientVisits || 0;
          else if (metric === 'avgCost') value = deptData.his?.avgCost || 0;
          else if (metric === 'avgStayDays') value = deptData.his?.avgStayDays || 0;
          else if (metric === 'bedOccupancyRate') value = deptData.his?.bedOccupancyRate || 0;
          else if (metric === 'medicalRecordScore') value = deptData.quality?.medicalRecordScore || 0;
          else if (metric === 'satisfactionScore') value = deptData.satisfaction?.satisfactionScore || 0;

          series.data.push(value);
        } else {
          series.data.push(0);
        }
      });

      seriesData.push(series);
    });

    // 初始化或更新图表
    if (!this.chart) {
      this.chart = echarts.init(chartContainer);
    }

    const option = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(30, 40, 80, 0.9)',
        borderColor: 'rgba(100, 130, 200, 0.3)',
        textStyle: { color: '#fff' }
      },
      legend: {
        data: selectedMetrics.map(m => metricLabels[m] || m),
        bottom: 0,
        textStyle: { color: '#8b9dc3' }
      },
      grid: {
        left: 100,
        right: 40,
        top: 20,
        bottom: 60
      },
      xAxis: {
        type: 'category',
        data: selectedDepts,
        axisLine: { lineStyle: { color: 'rgba(100, 130, 200, 0.3)' } },
        axisLabel: { color: '#8b9dc3', fontSize: 12 }
      },
      yAxis: {
        type: 'value',
        axisLine: { lineStyle: { color: 'rgba(100, 130, 200, 0.3)' } },
        axisLabel: { color: '#8b9dc3' },
        splitLine: { lineStyle: { color: 'rgba(100, 130, 200, 0.1)' } }
      },
      series: seriesData.map((s, idx) => ({
        ...s,
        barWidth: '25%',
        itemStyle: {
          color: ['#00d4ff', '#7b2ff7', '#00ff88', '#ffaa00', '#ff6464', '#ff9f43', '#ee5a24'][idx % 7],
          borderRadius: [0, 4, 4, 0]
        },
        label: {
          show: true,
          position: 'right',
          color: '#8b9dc3',
          fontSize: 10,
          formatter: (params: any) => {
            const val = params.value;
            if (val >= 10000) return (val / 10000).toFixed(1) + 'w';
            if (val >= 1000) return (val / 1000).toFixed(1) + 'k';
            return val.toFixed(1);
          }
        }
      }))
    };

    this.chart.setOption(option, true);

    // 响应窗口大小变化
    window.addEventListener('resize', () => {
      if (this.chart) {
        this.chart.resize();
      }
    });

    // 绑定点击事件跳转到科室详情
    this.chart.off('click');
    this.chart.on('click', (params: any) => {
      if (params.componentType === 'series') {
        const dept = params.name;
        if (dept && this.onDepartmentClick) {
          this.onDepartmentClick(dept);
        }
      }
    });
  }

  /**
   * 显示空状态
   */
  private showEmptyState(message: string = '请选择至少两个科室进行对比'): void {
    const chartContainer = document.getElementById('compareChart');
    if (!chartContainer) return;

    if (this.chart) {
      this.chart.dispose();
      this.chart = null;
    }

    chartContainer.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:#8b9dc3;">
        <div style="font-size:48px;margin-bottom:15px;">📊</div>
        <div>${message}</div>
      </div>
    `;
  }

  /**
   * 设置科室点击回调
   */
  setOnDepartmentClick(callback: (department: string) => void): void {
    this.onDepartmentClick = callback;
  }

  /**
   * 显示加载状态
   */
  showLoading(): void {
    const chartContainer = document.getElementById('compareChart');
    if (!chartContainer) return;

    chartContainer.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;height:100%;color:#8b9dc3;">
        <div class="loading-spinner"></div>
        <span style="margin-left:15px;">加载中...</span>
      </div>
    `;
  }
}