/**
 * 异常科室列表组件
 * 显示当前异常科室列表，点击可钻取到科室详情
 */

// 异常告警数据接口
export interface AlertData {
  department: string;
  indicators: {
    indicator: string;
    value: number;
    threshold: number;
    sigma: number;
    direction: 'high' | 'low';
  }[];
  alertLevel: 'warning' | 'critical';
}

export interface AlertsResponse {
  success: boolean;
  data: {
    alerts: AlertData[];
    total: number;
    criticalCount: number;
    warningCount: number;
  };
}

export class AlertList {
  private container: HTMLElement;
  private alerts: AlertData[] = [];
  private onDepartmentClick?: (department: string) => void;

  constructor(containerId: string) {
    const container = document.getElementById(containerId);
    if (!container) {
      throw new Error(`Container element '${containerId}' not found`);
    }
    this.container = container;
  }

  /**
   * 设置科室点击回调
   */
  setOnDepartmentClick(callback: (department: string) => void): void {
    this.onDepartmentClick = callback;
  }

  /**
   * 加载异常告警数据
   */
  async loadAlerts(): Promise<void> {
    try {
      this.showLoading();
      const response = await fetch('/api/alerts');

      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
      }

      const result: AlertsResponse = await response.json();

      if (result.success) {
        this.alerts = result.data.alerts;
        this.render();
      } else {
        this.showError('获取异常告警数据失败');
      }
    } catch (error) {
      console.error('加载异常告警失败:', error);
      this.showError('加载异常告警数据失败，请检查API服务');
    }
  }

  /**
   * 渲染异常告警列表
   */
  private render(): void {
    if (this.alerts.length === 0) {
      this.renderEmpty();
      return;
    }

    const criticalAlerts = this.alerts.filter(a => a.alertLevel === 'critical');
    const warningAlerts = this.alerts.filter(a => a.alertLevel === 'warning');

    let html = `
      <div class="alerts-header">
        <span class="critical-count">严重: ${criticalAlerts.length}</span>
        <span class="warning-count">警告: ${warningAlerts.length}</span>
      </div>
      <div class="alerts-list">
    `;

    // 先显示严重告警
    for (const alert of criticalAlerts) {
      html += this.renderAlertItem(alert, 'critical');
    }

    // 再显示警告告警
    for (const alert of warningAlerts) {
      html += this.renderAlertItem(alert, 'warning');
    }

    html += '</div>';
    this.container.innerHTML = html;

    // 绑定点击事件
    this.bindClickEvents();
  }

  /**
   * 渲染单个告警项
   */
  private renderAlertItem(alert: AlertData, level: 'critical' | 'warning'): string {
    const levelClass = level === 'critical' ? 'alert-critical' : 'alert-warning';
    const levelLabel = level === 'critical' ? '严重' : '警告';
    const borderColor = level === 'critical' ? '#ff6464' : '#ffaa00';

    // 指标描述
    const indicatorDescs = alert.indicators.map(ind => {
      const direction = ind.direction === 'high' ? '偏高' : '偏低';
      return `${ind.indicator}: ${ind.value.toFixed(1)} (${direction})`;
    }).join(', ');

    return `
      <div class="alert-item ${levelClass}" data-department="${alert.department}" style="border-left-color: ${borderColor}">
        <div class="alert-level">${levelLabel}</div>
        <div class="alert-dept">${alert.department}</div>
        <div class="alert-indicators">${indicatorDescs}</div>
        <div class="alert-arrow">›</div>
      </div>
    `;
  }

  /**
   * 渲染空状态
   */
  private renderEmpty(): void {
    this.container.innerHTML = `
      <div class="alerts-empty">
        <div class="empty-icon">✅</div>
        <div class="empty-text">暂无异常告警</div>
        <div class="empty-sub">所有科室指标正常</div>
      </div>
    `;
  }

  /**
   * 绑定点击事件
   */
  private bindClickEvents(): void {
    const items = this.container.querySelectorAll('.alert-item');
    items.forEach(item => {
      item.addEventListener('click', () => {
        const dept = item.getAttribute('data-department');
        if (dept) {
          if (this.onDepartmentClick) {
            this.onDepartmentClick(dept);
          } else {
            // 默认行为：跳转到科室详情页
            window.location.href = `department.html?dept=${encodeURIComponent(dept)}`;
          }
        }
      });
    });
  }

  /**
   * 显示加载状态
   */
  private showLoading(): void {
    this.container.innerHTML = `
      <div class="alerts-loading">
        <div class="loading-spinner"></div>
        <div class="loading-text">加载中...</div>
      </div>
    `;
  }

  /**
   * 显示错误状态
   */
  private showError(message: string): void {
    this.container.innerHTML = `
      <div class="alerts-error">
        <div class="error-icon">❌</div>
        <div class="error-text">${message}</div>
      </div>
    `;
  }

  /**
   * 获取当前告警数据
   */
  getAlerts(): AlertData[] {
    return [...this.alerts];
  }

  /**
   * 销毁组件
   */
  dispose(): void {
    this.alerts = [];
    this.container.innerHTML = '';
  }
}
