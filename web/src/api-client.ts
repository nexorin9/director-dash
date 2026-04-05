/**
 * 院长管理驾驶舱 - API 客户端模块
 * 统一封装 fetch 调用 /api/* 接口
 */

// API 基础地址，默认开发环境
// Vite 环境变量类型声明
interface ViteEnv {
  VITE_API_BASE_URL?: string;
}
declare global {
  interface ImportMeta {
    env: ViteEnv;
  }
}
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

// localStorage 缓存键前缀
const CACHE_PREFIX = 'director_dash_cache_';
const CACHE_EXPIRE_KEY = 'director_dash_cache_expire_';

// Toast 通知类型
type ToastType = 'error' | 'warning' | 'success' | 'info';

// Toast 显示函数声明
declare global {
  interface Window {
    showToast: (message: string, type?: ToastType, duration?: number) => void;
  }
}

// API 响应类型定义
export interface DepartmentsResponse {
  departments: string[];
}

export interface MetricsResponse {
  success: boolean;
  data: any[];
  count: number;
}

export interface TrendsResponse {
  success: boolean;
  data: {
    department: string;
    periods: TrendDataPoint[];
  };
}

export interface DepartmentDetailResponse {
  department: string;
  category: string;
  period: string;
  metrics: {
    his: HISData;
    quality: QualityData;
    satisfaction: SatisfactionData;
    abnormalIndicators: AbnormalIndicator[];
  };
  history: {
    department: string;
    periods: TrendDataPoint[];
  };
}

export interface AlertsResponse {
  success: boolean;
  data: {
    alerts: Alert[];
    total: number;
    criticalCount: number;
    warningCount: number;
  };
}

export interface Alert {
  department: string;
  indicators: AbnormalIndicator[];
  alertLevel: 'warning' | 'critical';
}

export interface AbnormalIndicator {
  indicator: string;
  value: number;
  threshold: number;
  sigma: number;
  direction: 'high' | 'low';
}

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

export interface HISData {
  outpatientVisits: number;
  inpatientVisits: number;
  avgCost: number;
  avgStayDays: number;
  bedOccupancyRate: number;
}

export interface QualityData {
  medicalRecordScore: number;
  drugRatio: number;
  materialRatio: number;
  infectionRate: number;
}

export interface SatisfactionData {
  satisfactionScore: number;
  complaintRate: number;
}

// localStorage 缓存过期时间（默认 5 分钟）
const CACHE_TTL = 5 * 60 * 1000;

/**
 * 从 localStorage 获取缓存数据
 */
function getCache<T>(key: string): T | null {
  try {
    const cacheKey = CACHE_PREFIX + key;
    const expireKey = CACHE_EXPIRE_KEY + key;
    const expireTime = localStorage.getItem(expireKey);

    if (!expireTime) return null;

    const expire = parseInt(expireTime, 10);
    if (Date.now() > expire) {
      // 缓存已过期，删除
      localStorage.removeItem(cacheKey);
      localStorage.removeItem(expireKey);
      return null;
    }

    const cached = localStorage.getItem(cacheKey);
    if (!cached) return null;

    return JSON.parse(cached) as T;
  } catch {
    return null;
  }
}

/**
 * 设置 localStorage 缓存
 */
function setCache<T>(key: string, data: T): void {
  try {
    const cacheKey = CACHE_PREFIX + key;
    const expireKey = CACHE_EXPIRE_KEY + key;
    localStorage.setItem(cacheKey, JSON.stringify(data));
    localStorage.setItem(expireKey, String(Date.now() + CACHE_TTL));
  } catch {
    // localStorage 满或其他错误，忽略
  }
}

/**
 * 清除所有缓存
 */
export function clearCache(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith(CACHE_PREFIX) || key.startsWith(CACHE_EXPIRE_KEY))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  } catch {
    // ignore
  }
}

/**
 * 生成缓存键（基于 URL 和可选的查询参数）
 */
function getCacheKey(url: string, params?: Record<string, string>): string {
  const base = url.replace(/\//g, '_').replace(/[^a-zA-Z0-9_]/g, '');
  if (!params) return base;
  const paramStr = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&');
  return `${base}_${paramStr}`;
}

// 通用请求封装
async function request<T>(url: string, options?: RequestInit, cacheKey?: string): Promise<T> {
  // 显示 Loading（通过 window 函数调用，避免模块加载顺序问题）
  if (typeof window !== 'undefined' && window.incrementLoading) {
    window.incrementLoading();
  }

  try {
    const response = await fetch(`${API_BASE_URL}${url}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: '请求失败' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    const data = response.json();

    // 缓存成功响应（如果有 cacheKey）
    if (cacheKey && url.startsWith('/api/')) {
      setCache(cacheKey, data);
    }

    return data;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : '网络请求失败';

    // 显示错误 Toast
    if (typeof window !== 'undefined' && window.showToast) {
      window.showToast(`请求失败: ${errorMessage}`, 'error');
    }

    // 尝试从缓存获取数据作为 fallback
    if (cacheKey && url.startsWith('/api/')) {
      const cached = getCache<T>(cacheKey);
      if (cached) {
        if (typeof window !== 'undefined' && window.showToast) {
          window.showToast('已加载缓存数据，请检查网络连接', 'warning', 4000);
        }
        return cached;
      }
    }

    throw err;
  } finally {
    // 隐藏 Loading
    if (typeof window !== 'undefined' && window.decrementLoading) {
      window.decrementLoading();
    }
  }
}

// 声明全局 Loading 控制函数
declare global {
  interface Window {
    showGlobalLoading: () => void;
    hideGlobalLoading: () => void;
    incrementLoading: () => void;
    decrementLoading: () => void;
  }
}

/**
 * 获取所有科室名称列表
 * GET /api/departments
 */
export async function getDepartments(): Promise<string[]> {
  const cacheKey = getCacheKey('/api/departments');
  const response = await request<DepartmentsResponse>('/api/departments', undefined, cacheKey);
  return response.departments;
}

/**
 * 获取所有科室综合指标（业务量+质控+满意度），包含异常标记
 * GET /api/metrics/all
 */
export async function getAllMetrics(): Promise<any[]> {
  const cacheKey = getCacheKey('/api/metrics/all');
  const response = await request<MetricsResponse>('/api/metrics/all', undefined, cacheKey);
  return response.data;
}

/**
 * 获取当前异常科室和异常指标列表
 * GET /api/alerts
 */
export async function getAlerts(): Promise<AlertsResponse['data']> {
  const cacheKey = getCacheKey('/api/alerts');
  const response = await request<AlertsResponse>('/api/alerts', undefined, cacheKey);
  return response.data;
}

/**
 * 获取指定科室各指标近12个月趋势数据
 * GET /api/metrics/trends/:department
 */
export async function getDepartmentTrends(department: string): Promise<TrendsResponse['data']> {
  const encodedDept = encodeURIComponent(department);
  const cacheKey = getCacheKey(`/api/metrics/trends/${encodedDept}`);
  const response = await request<TrendsResponse>(`/api/metrics/trends/${encodedDept}`, undefined, cacheKey);
  return response.data;
}

/**
 * 获取指定科室的详细指标（业务量、质控、满意度）和历史趋势
 * GET /api/departments/:name
 */
export async function getDepartmentDetail(department: string): Promise<DepartmentDetailResponse> {
  const encodedDept = encodeURIComponent(department);
  const cacheKey = getCacheKey(`/api/departments/${encodedDept}`);
  const response = await request<DepartmentDetailResponse>(`/api/departments/${encodedDept}`, undefined, cacheKey);
  return response;
}

/**
 * 导出所有数据为 CSV 格式
 * GET /api/metrics/export?format=csv
 */
export async function exportMetricsCsv(): Promise<Blob> {
  const response = await fetch(`${API_BASE_URL}/api/metrics/export?format=csv`);
  if (!response.ok) {
    throw new Error('导出失败');
  }
  return response.blob();
}

/**
 * 获取 API 服务健康状态
 * GET /api/health
 */
export async function getHealth(): Promise<{ status: string; timestamp: string }> {
  const cacheKey = getCacheKey('/api/health');
  return request<{ status: string; timestamp: string }>('/api/health', undefined, cacheKey);
}

// 导出默认 API 客户端实例
export default {
  getDepartments,
  getAllMetrics,
  getAlerts,
  getDepartmentTrends,
  getDepartmentDetail,
  exportMetricsCsv,
  getHealth,
  clearCache,
};