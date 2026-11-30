"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { getProducts, getOrders, isPaidOrder, orderTotal } from "@/lib/strapi";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart,
  RadialBarChart,
  RadialBar,
} from "recharts";
import {
  TrendingUp,
  DollarSign,
  Package,
  Users,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
} from "lucide-react";

// Paleta de marca Velora: magenta, rosa, negro y gris
const COLORS = {
  magenta: "#be036c",
  pink: "#e0479a",
  black: "#171717",
  gray: "#737373",
  blush: "#f6b5d3",
  wine: "#7a0846",
  silver: "#a3a3a3",
};

const CHART_COLORS = [
  COLORS.magenta,
  COLORS.black,
  COLORS.pink,
  COLORS.gray,
  COLORS.wine,
  COLORS.blush,
  COLORS.silver,
];
const GRID = "#e5e5e5"; // neutral-200
const AXIS = "#737373"; // neutral-500

const tooltipStyle = {
  backgroundColor: "#ffffff",
  border: "1px solid #e5e5e5",
  borderRadius: "8px",
  color: "#171717",
  fontSize: "12px",
  boxShadow: "0 1px 3px rgba(0, 0, 0, 0.08)",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendiente",
  paid: "Pagado",
  shipped: "Enviado",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

const money = (value: number) => `$${Math.round(value).toLocaleString("es-CO")}`;

const card = "bg-white rounded-xl border border-neutral-200 shadow-sm p-6";
const cardTitle = "text-base font-semibold text-neutral-900 mb-4";
const emptyText = "text-neutral-500 text-center py-8 text-sm";

export default function ReportesPage() {
  const { token } = useAuth();
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!token) return;

    async function loadData() {
      setIsLoading(true);
      try {
        const [productsRes, ordersRes] = await Promise.all([
          getProducts(token!, { pageSize: 100 }),
          getOrders(token!),
        ]);
        setProducts(productsRes?.data || []);
        setOrders(ordersRes?.data || []);
      } catch (error) {
        console.error("Error cargando datos:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [token]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
      </div>
    );
  }

  // Calcular métricas
  // Ingresos = solo pedidos pagados (pago aprobado, o pagado / enviado / entregado)
  const paidOrders = orders.filter(isPaidOrder);
  const sumTotals = (list: any[]) => list.reduce((sum: number, order: any) => sum + orderTotal(order), 0);
  const totalRevenue = sumTotals(paidOrders);
  const totalOrders = orders.length;
  const totalProducts = products.length;
  const avgOrderValue = paidOrders.length > 0 ? totalRevenue / paidOrders.length : 0;

  // Cambio real: mes actual frente al mes anterior
  const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const now = new Date();
  const thisMonth = monthKey(now);
  const lastMonth = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const inMonth = (item: any, key: string) => !!item.createdAt && monthKey(new Date(item.createdAt)) === key;
  const percentChange = (current: number, previous: number) => {
    if (!previous) return { change: current > 0 ? "Nuevo" : "—", isPositive: true };
    const pct = ((current - previous) / previous) * 100;
    return { change: `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`, isPositive: pct >= 0 };
  };
  const paidNow = paidOrders.filter((o: any) => inMonth(o, thisMonth));
  const paidPrev = paidOrders.filter((o: any) => inMonth(o, lastMonth));
  const revenueChange = percentChange(sumTotals(paidNow), sumTotals(paidPrev));
  const ordersChange = percentChange(
    orders.filter((o: any) => inMonth(o, thisMonth)).length,
    orders.filter((o: any) => inMonth(o, lastMonth)).length
  );
  const productsChange = percentChange(
    products.filter((p: any) => inMonth(p, thisMonth)).length,
    products.filter((p: any) => inMonth(p, lastMonth)).length
  );
  const avgChange = percentChange(
    paidNow.length ? sumTotals(paidNow) / paidNow.length : 0,
    paidPrev.length ? sumTotals(paidPrev) / paidPrev.length : 0
  );

  // Ventas por mes (pedidos pagados), en orden cronológico y con el año
  const salesByMonth = paidOrders.reduce((acc: Record<string, number>, order: any) => {
    if (!order.createdAt) return acc;
    const key = monthKey(new Date(order.createdAt));
    acc[key] = (acc[key] || 0) + orderTotal(order);
    return acc;
  }, {});

  const salesData = Object.keys(salesByMonth)
    .sort()
    .map((key) => {
      const [y, m] = key.split("-").map(Number);
      return {
        month: new Date(y, m - 1, 1).toLocaleDateString("es-CO", { month: "short", year: "2-digit" }),
        total: salesByMonth[key],
      };
    });

  // Productos por categoría
  const productsByCategory = products.reduce((acc: any, product: any) => {
    const category = product.category?.name || "Sin categoría";
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {});

  const categoryData = Object.entries(productsByCategory).map(
    ([name, value]) => ({ name, value })
  );

  // Estado de pedidos (con el nombre en español)
  const ordersByStatus = orders.reduce((acc: any, order: any) => {
    const status = order.statusOrder || "pending";
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {});

  const statusData = Object.entries(ordersByStatus).map(([status, value]) => ({
    name: STATUS_LABELS[status] || status,
    value,
  }));

  // Indicadores de rendimiento basados en datos reales
  const deliveredOrders = ordersByStatus["delivered"] || 0;
  const deliveryRate = totalOrders > 0 ? Math.round((deliveredOrders / totalOrders) * 100) : 0;

  // Pedidos pagados (pagado, enviado o entregado) sobre el total
  const paymentRate = totalOrders > 0 ? Math.round((paidOrders.length / totalOrders) * 100) : 0;

  const lowStockProducts = products.filter((p) => (p.stock ?? 0) < 10).length;
  const stockHealthRate = totalProducts > 0 ? Math.round(((totalProducts - lowStockProducts) / totalProducts) * 100) : 100;

  const gaugeData = [
    { name: "Entregados", value: deliveryRate, fill: COLORS.magenta },
    { name: "Pagados", value: paymentRate, fill: COLORS.black },
    { name: "Stock OK", value: stockHealthRate, fill: COLORS.pink },
  ];

  // Top productos por ingresos (solo pedidos pagados)
  const productRevenue = paidOrders.reduce((acc: any, order: any) => {
    const items = typeof order.items === "string" ? JSON.parse(order.items) : order.items || [];
    items.forEach((item: any) => {
      acc[item.name] = (acc[item.name] || 0) + item.price * item.quantity;
    });
    return acc;
  }, {});

  const topProducts = Object.entries(productRevenue)
    .map(([name, revenue]) => ({ name, revenue: Number(revenue) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const statCards = [
    {
      label: "Ingresos totales",
      value: money(totalRevenue),
      ...revenueChange,
      icon: DollarSign,
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Pedidos",
      value: totalOrders.toString(),
      ...ordersChange,
      icon: Package,
      iconClass: "bg-neutral-100 text-neutral-900",
    },
    {
      label: "Productos",
      value: totalProducts.toString(),
      ...productsChange,
      icon: TrendingUp,
      iconClass: "bg-velora-50 text-velora-600",
    },
    {
      label: "Promedio por pedido",
      value: money(avgOrderValue),
      ...avgChange,
      icon: Users,
      iconClass: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div>
      {/* Encabezado */}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-neutral-900">Reportes</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Análisis y métricas de tu tienda · los porcentajes comparan este mes con el mes anterior
        </p>
      </div>

      {/* Métricas principales */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className={card}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-neutral-500">{stat.label}</p>
                  <p className="text-2xl font-semibold text-neutral-900 mt-1">{stat.value}</p>
                </div>
                <div className={`w-11 h-11 rounded-lg flex items-center justify-center ${stat.iconClass}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div
                className={`mt-3 inline-flex items-center gap-1 text-xs font-medium ${
                  stat.isPositive ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {stat.isPositive ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {stat.change}
                <span className="font-normal text-neutral-400">vs. mes anterior</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Gráficos principales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Ventas por mes */}
        <div className={card}>
          <h3 className={cardTitle}>Ventas por mes</h3>
          {salesData.length === 0 ? (
            <p className={emptyText}>No hay datos de ventas</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={salesData}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COLORS.magenta} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={COLORS.magenta} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
                <XAxis dataKey="month" stroke={AXIS} fontSize={11} tickLine={false} />
                <YAxis stroke={AXIS} fontSize={11} tickLine={false} tickFormatter={(v) => money(v)} width={80} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [money(Number(v)), "Ventas"]} />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke={COLORS.magenta}
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorTotal)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Productos por categoría */}
        <div className={card}>
          <h3 className={cardTitle}>Productos por categoría</h3>
          {categoryData.length === 0 ? (
            <p className={emptyText}>No hay datos de categorías</p>
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                  stroke="#ffffff"
                >
                  {categoryData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          )}
          <div className="flex flex-wrap gap-3 mt-2 justify-center">
            {categoryData.map((cat, index) => (
              <div key={cat.name} className="flex items-center gap-1.5">
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                />
                <span className="text-xs text-neutral-600">
                  {cat.name} ({String(cat.value)})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Segunda fila de gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Rendimiento */}
        <div className={card}>
          <h3 className={cardTitle}>Rendimiento</h3>
          <ResponsiveContainer width="100%" height={170}>
            <RadialBarChart
              cx="50%"
              cy="50%"
              innerRadius="30%"
              outerRadius="90%"
              data={gaugeData}
              startAngle={180}
              endAngle={0}
            >
              <RadialBar dataKey="value" cornerRadius={10} background={{ fill: "#f5f5f5" }} />
              <Tooltip contentStyle={tooltipStyle} />
            </RadialBarChart>
          </ResponsiveContainer>
          <div className="space-y-2 mt-2">
            {gaugeData.map((g) => (
              <div key={g.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: g.fill }} />
                  <span className="text-sm text-neutral-600">{g.name}</span>
                </div>
                <span className="text-sm font-medium text-neutral-900">{g.value}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Estado de pedidos */}
        <div className={card}>
          <h3 className={cardTitle}>Estado de pedidos</h3>
          {statusData.length === 0 ? (
            <p className={emptyText}>No hay datos de pedidos</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={statusData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={GRID} horizontal={false} />
                <XAxis type="number" stroke={AXIS} fontSize={11} tickLine={false} allowDecimals={false} />
                <YAxis dataKey="name" type="category" stroke={AXIS} fontSize={11} width={80} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#fafafa" }} formatter={(v) => [Number(v), "Pedidos"]} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {statusData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Top productos */}
        <div className={card}>
          <h3 className={cardTitle}>Top productos por ingresos</h3>
          {topProducts.length === 0 ? (
            <p className={emptyText}>No hay datos de productos</p>
          ) : (
            <div className="space-y-4">
              {topProducts.map((product, index) => (
                <div key={product.name} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold bg-neutral-100 text-neutral-700">
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-neutral-900 truncate">{product.name}</p>
                    <div className="w-full bg-neutral-100 rounded-full h-1.5 mt-1.5">
                      <div
                        className="h-1.5 rounded-full"
                        style={{
                          width: `${(product.revenue / topProducts[0].revenue) * 100}%`,
                          backgroundColor: COLORS.magenta,
                        }}
                      />
                    </div>
                  </div>
                  <span className="text-sm font-medium text-neutral-700">{money(product.revenue)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tendencia de ventas */}
      <div className={card}>
        <h3 className={cardTitle}>Tendencia de ventas</h3>
        {salesData.length === 0 ? (
          <p className={emptyText}>No hay datos de ventas</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={salesData}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
              <XAxis dataKey="month" stroke={AXIS} fontSize={11} tickLine={false} />
              <YAxis stroke={AXIS} fontSize={11} tickLine={false} tickFormatter={(v) => money(v)} width={80} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [money(Number(v)), "Ventas"]} />
              <Line
                type="monotone"
                dataKey="total"
                stroke={COLORS.black}
                strokeWidth={2}
                dot={{ fill: COLORS.black, strokeWidth: 0, r: 4 }}
                activeDot={{ r: 6, fill: COLORS.black }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
