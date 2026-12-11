import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import {
    AlertTriangle,
    ArrowRight,
    Armchair,
    ChefHat,
    DollarSign,
    Package,
    Plus,
    ReceiptText,
    Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { dashboardSummarySchema, productsSchema } from "./api";
import { DatabaseAccessNotice } from "./database-access";
import { money, orderTotal } from "./data";
import { ProductImage } from "./product-image";
import { useERP } from "./store";

export function Status({ status }) {
    const variant = status === "Preparando"
        ? "warning"
        : status === "Pendiente"
            ? "brand"
            : status === "Lista"
                ? "success"
                : "neutral";
    return (
        <span className={`badge badge-${variant}`}>
            <span className="status-dot"/>
            {status}
        </span>
    );
}

export function Dashboard() {
    const {
        user,
        orders,
        ordersLoading,
        ordersError,
        products,
        productsLoading,
        productsError,
        dashboard,
        dashboardLoading,
        dashboardError,
        refreshOperationalData,
    } = useERP();
    const [tab, setTab] = useState("Ventas");

    if (user === null) {
        return <DatabaseAccessNotice module="el Dashboard"/>;
    }

    if (ordersLoading || productsLoading || dashboardLoading) {
        return (
            <section className="panel p-8" role="status">
                <h1 className="page-title">Dashboard</h1>
                <p className="page-subtitle">Cargando datos desde la base de datos...</p>
            </section>
        );
    }

    /** @type {unknown} */
    const loadError = dashboardError ?? productsError ?? ordersError;
    if (loadError !== null) {
        return (
            <section className="panel max-w-2xl p-8" role="alert">
                <h1 className="page-title">No se pudieron cargar los datos</h1>
                <p className="page-subtitle mb-5">
                    {loadError instanceof Error ? loadError.message : "Revisa la conexión con el backend y PostgreSQL."}
                </p>
                <Button onClick={refreshOperationalData}>Reintentar</Button>
            </section>
        );
    }

    if (dashboard === null) {
        return (
            <section className="panel p-8" role="alert">
                <h1 className="page-title">No hay resumen disponible</h1>
                <p className="page-subtitle">Actualiza el Dashboard para volver a consultar la base de datos.</p>
                <Button className="mt-5" onClick={refreshOperationalData}>Actualizar</Button>
            </section>
        );
    }

    /** @type {unknown} */
    const dashboardPayload = dashboard;
    const dashboardData = dashboardSummarySchema.parse(dashboardPayload);
    /** @type {unknown} */
    const productsPayload = products;
    const productData = productsSchema.parse(productsPayload);

    const metrics = [
        {
            label: "Ventas cobradas hoy",
            value: money(dashboardData.paid_sales_today),
            icon: DollarSign,
            tone: "brand",
        },
        {
            label: "Comandas de hoy",
            value: dashboardData.orders_today,
            icon: ReceiptText,
            tone: "info",
        },
        {
            label: "Ticket promedio",
            value: money(dashboardData.average_ticket_today),
            icon: Wallet,
            tone: "success",
        },
        {
            label: "Productos con stock bajo",
            value: dashboardData.low_stock_count,
            icon: AlertTriangle,
            tone: "warning",
        },
    ];
    const chartKey = tab === "Ventas" ? "sales" : "orders";

    return (
        <>
            <div className="flex items-start justify-between gap-3 mb-6">
                <div>
                    <div className="flex items-center gap-2 mb-2 text-[11px] text-muted-foreground">
                        <span>Principal</span>
                        <span>/</span>
                        <span className="text-foreground">Dashboard</span>
                    </div>
                    <h1 className="page-title">Tu restaurante, en un vistazo</h1>
                    <p className="page-subtitle">Indicadores calculados con los registros de tu base de datos.</p>
                </div>
                <Button asChild className="text-xs">
                    <Link to="/pos">
                        <Plus />
                        Nueva venta
                    </Link>
                </Button>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                {metrics.map((metric) => (
                    <div key={metric.label} className="panel kpi">
                        <div className="flex items-center justify-between">
                            <span className="kpi-label">{metric.label}</span>
                            <span className={`metric-icon badge-${metric.tone}`}>
                                <metric.icon />
                            </span>
                        </div>
                        <div className="kpi-value">{metric.value}</div>
                        <div className="text-[10px] text-muted-foreground">Desde PostgreSQL · hoy</div>
                    </div>
                ))}
            </div>

            <div className="dashboard-columns mb-6">
                <section className="panel">
                    <div className="panel-heading">
                        <div>
                            <h2 className="panel-title">Actividad de hoy</h2>
                            <p className="text-[11px] text-muted-foreground mt-1">
                                Pagos registrados y comandas por hora
                            </p>
                        </div>
                        <div className="flex gap-1 bg-muted p-1 rounded-md">
                            {["Ventas", "Órdenes"].map((value) => (
                                <Button
                                    key={value}
                                    size="sm"
                                    variant={tab === value ? "outline" : "ghost"}
                                    className="h-7 text-[10px] px-3"
                                    onClick={() => {
                                        setTab(value);
                                    }}
                                >
                                    {value}
                                </Button>
                            ))}
                        </div>
                    </div>
                    <div className="px-6 pt-5 flex justify-between items-end">
                        <strong className="text-2xl font-bold">
                            {tab === "Ventas" ? money(dashboardData.paid_sales_today) : dashboardData.orders_today}
                        </strong>
                        <span className="text-[10px] text-muted-foreground">Datos del día actual</span>
                    </div>
                    <div className="chart-shell">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={dashboardData.hourly_activity} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.18}/>
                                        <stop offset="100%" stopColor="var(--primary)" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5"/>
                                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} interval={3} dy={8}/>
                                <YAxis
                                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                                    axisLine={false}
                                    tickLine={false}
                                    tickFormatter={(value) => tab === "Ventas" ? `$${Number(value) / 1000}k` : String(value)}
                                    width={48}
                                />
                                <Tooltip
                                    formatter={(value) => tab === "Ventas" ? money(Number(value)) : Number(value)}
                                    labelStyle={{ color: "var(--foreground)" }}
                                />
                                <Area
                                    isAnimationActive={false}
                                    type="monotone"
                                    dataKey={chartKey}
                                    stroke="var(--primary)"
                                    strokeWidth={2.5}
                                    fill="url(#salesFill)"
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="px-6 py-4 flex items-center justify-between border-t mt-4 text-[11px]">
                        <span className="text-muted-foreground">Los cambios se actualizan automáticamente.</span>
                        <Link to="/reportes" className="text-primary flex items-center gap-1 font-semibold">
                            Ver reportes
                            <ArrowRight size={13}/>
                        </Link>
                    </div>
                </section>

                <section className="panel">
                    <div className="panel-heading">
                        <h2 className="panel-title">Operación en vivo</h2>
                        <span className="badge badge-success">
                            <span className="status-dot"/>
                            Base de datos
                        </span>
                    </div>
                    <div className="px-6 pt-5">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-md bg-brand-soft p-4">
                                <ChefHat size={19} className="text-primary mb-3"/>
                                <strong className="block text-2xl">{dashboardData.active_orders}</strong>
                                <span className="text-muted-foreground text-[10px]">Comandas activas</span>
                            </div>
                            <div className="rounded-md bg-info-soft p-4">
                                <Package size={19} className="text-info mb-3"/>
                                <strong className="block text-2xl">{dashboardData.active_products}</strong>
                                <span className="text-muted-foreground text-[10px]">Productos activos</span>
                            </div>
                        </div>
                        <div className="mt-5 space-y-4 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground flex gap-2">
                                    <ReceiptText size={15}/>
                                    Comandas entregadas hoy
                                </span>
                                <strong>{dashboardData.delivered_orders_today}</strong>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground flex gap-2">
                                    <Wallet size={15}/>
                                    Comandas pagadas hoy
                                </span>
                                <strong>{dashboardData.paid_orders_today}</strong>
                            </div>
                        </div>
                        <Button asChild variant="outline" className="w-full mt-5 mb-5 text-xs">
                            <Link to="/comandas">
                                Ver comandas
                                <ArrowRight />
                            </Link>
                        </Button>
                    </div>
                </section>
            </div>

            <div className="dashboard-lower mb-6">
                <section className="panel overflow-hidden">
                    <div className="panel-heading pb-5">
                        <div className="flex items-center gap-2">
                            <h2 className="panel-title">Últimas comandas</h2>
                            <span className="badge badge-neutral">{orders.length}</span>
                        </div>
                        <Link to="/comandas" className="text-primary flex gap-1 text-[11px] font-semibold">
                            Ver todas
                            <ArrowRight size={13}/>
                        </Link>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Comanda</th>
                                    <th>Mesa / Tipo</th>
                                    <th>Estado</th>
                                    <th>Total</th>
                                    <th>Hora</th>
                                </tr>
                            </thead>
                            <tbody>
                                {orders.slice(0, 5).map((order) => (
                                    <tr key={order.id}>
                                        <td className="font-semibold">#{order.id}</td>
                                        <td>{order.table}</td>
                                        <td><Status status={order.status}/></td>
                                        <td className="font-semibold">{money(orderTotal(order.items))}</td>
                                        <td className="text-muted-foreground">{order.time}</td>
                                    </tr>
                                ))}
                                {orders.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="text-center text-muted-foreground">
                                            Aún no hay comandas registradas.
                                        </td>
                                    </tr>
                                ) : null}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className="panel">
                    <div className="panel-heading">
                        <h2 className="panel-title">Más vendidos hoy</h2>
                        <span className="text-muted-foreground text-[10px]">Comandas pagadas</span>
                    </div>
                    <div className="px-5 pt-4 pb-2">
                        {dashboardData.top_products.map((item) => {
                            const product = productData.find((entry) => entry.id === item.product_id);
                            return (
                                <div key={item.product_id} className="flex gap-3 items-center py-2.5">
                                    <ProductImage
                                        className="product-photo"
                                        product={{
                                            ...product,
                                            name: item.name,
                                        }}
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[11px] font-semibold truncate">{item.name}</p>
                                        <p className="text-[10px] text-muted-foreground mt-1">
                                            {item.quantity} vendidos
                                        </p>
                                    </div>
                                    <span className="text-[11px] font-semibold">{money(item.revenue)}</span>
                                </div>
                            );
                        })}
                        {dashboardData.top_products.length === 0 ? (
                            <p className="py-6 text-center text-xs text-muted-foreground">
                                No hay ventas pagadas de hoy.
                            </p>
                        ) : null}
                    </div>
                    <div className="border-t px-6 py-3 mt-1">
                        <Link to="/menu" className="flex items-center justify-center gap-1 text-primary text-[11px] font-semibold">
                            Ver menú digital
                            <ArrowRight size={13}/>
                        </Link>
                    </div>
                </section>
            </div>

            <div className="dashboard-lower">
                <section className="panel">
                    <div className="panel-heading pb-4">
                        <div className="flex items-center gap-2">
                            <AlertTriangle size={16} className="text-warning"/>
                            <h2 className="panel-title">Alertas de inventario</h2>
                            <span className="badge badge-warning">{dashboardData.low_stock_count}</span>
                        </div>
                        <Link to="/inventario" className="text-primary text-[11px]">
                            Ver inventario
                            <ArrowRight size={12} className="inline ml-1"/>
                        </Link>
                    </div>
                    <div className="grid sm:grid-cols-3 px-5 pb-5 gap-3">
                        {dashboardData.low_stock_products.map((product) => (
                            <div key={product.id} className="border rounded-md p-3">
                                <div className="flex gap-2 items-center">
                                    <Package size={14} className="text-muted-foreground"/>
                                    <span className="text-[11px] font-semibold">{product.name}</span>
                                </div>
                                <div className="mt-3 flex justify-between text-[10px]">
                                    <span className="text-muted-foreground">
                                        {product.stock} / {product.min_stock} unidades mínimas
                                    </span>
                                    <span className="text-warning">
                                        {product.stock === 0 ? "Agotado" : "Stock bajo"}
                                    </span>
                                </div>
                            </div>
                        ))}
                        {dashboardData.low_stock_products.length === 0 ? (
                            <p className="col-span-full py-4 text-center text-xs text-muted-foreground">
                                No hay productos por debajo del stock mínimo.
                            </p>
                        ) : null}
                    </div>
                </section>

                <section className="panel quick-panel">
                    <div className="panel-heading pb-4">
                        <h2 className="panel-title">Accesos rápidos</h2>
                    </div>
                    <div className="grid grid-cols-3 gap-2 px-5 pb-5">
                        <Link to="/pos" className="quick-action">
                            <Plus />
                            Nueva venta
                        </Link>
                        <Link to="/comedor" className="quick-action">
                            <Armchair />
                            Abrir mesa
                        </Link>
                        <Link to="/inventario" className="quick-action">
                            <Package />
                            Inventario
                        </Link>
                    </div>
                </section>
            </div>
        </>
    );
}
