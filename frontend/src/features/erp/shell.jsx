import { Link, useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { Flame, LayoutDashboard, Armchair, ReceiptText, ChefHat, Wine, Wallet, Package, Utensils, Users, ChartNoAxesCombined, Settings, ChevronDown, Bell, Menu, HelpCircle, ChevronRight, Building2, LogOut, } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useERP } from "./store";
const groups = [
    {
        label: "PRINCIPAL",
        items: [
            { label: "Dashboard", path: "/", icon: LayoutDashboard },
            { label: "Comedor", path: "/comedor", icon: Armchair },
            { label: "Comandas", path: "/comandas", icon: ReceiptText },
            { label: "Cocina", path: "/cocina", icon: ChefHat },
            { label: "Bar", path: "/bar", icon: Wine },
            { label: "Caja", path: "/caja", icon: Wallet },
        ],
    },
    {
        label: "ADMINISTRACIÓN",
        items: [
            { label: "Inventario", path: "/inventario", icon: Package },
            { label: "Menú digital", path: "/menu", icon: Utensils },
            { label: "Clientes", path: "/clientes", icon: Users },
            { label: "Reportes", path: "/reportes", icon: ChartNoAxesCombined },
            { label: "Configuración", path: "/configuracion", icon: Settings },
        ],
    },
];
export function Shell({ children }) {
    const { user, dashboard, dashboardLoading, signOut } = useERP();
    const [open, setOpen] = useState(false);
    const [branch, setBranch] = useState("Sucursal Centro");
    const [notifications, setNotifications] = useState(false);
    const location = useLocation();
    return (<>
      <aside className={`app-sidebar ${open ? "open" : ""}`}>
        <Link to="/" className="brand" onClick={() => {
            setOpen(false);
        }}>
          <div className="brand-mark">
            <Flame size={24}/>
          </div>
          <div>
            <div className="brand-name">
              brasa<span>.</span>
            </div>
            <div className="brand-caption">RESTAURANT ERP</div>
          </div>
        </Link>
        {groups.map((group) => (<nav className="nav-group" key={group.label}>
            <div className="nav-label">{group.label}</div>
            {group.items.map((item) => (<Link key={item.path} to={item.path} className={`nav-item ${location.pathname === item.path ? "active" : ""}`} onClick={() => {
                    setOpen(false);
                }}>
                <item.icon />
                {item.label}
                {item.label === "Comandas" && user !== null && dashboard !== null
                    ? <span className="nav-count">{dashboard.active_orders}</span>
                    : null}
              </Link>))}
          </nav>))}
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <Link to="/configuracion" className="flex items-center gap-3 text-muted-foreground text-xs">
              <HelpCircle size={18}/>
              Centro de ayuda
              <ChevronRight className="ml-auto" size={14}/>
            </Link>
          </div>
          <Link to="/auth" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-primary font-semibold text-xs">
              AG
            </span>
            <span>
              <span className="block text-xs font-semibold">{user?.display_name ?? "Acceso al equipo"}</span>
              <span className="text-muted-foreground text-[10px]">
                {user === null ? "Modo demostración" : "Sesión activa"}
              </span>
            </span>
            <ChevronDown size={14} className="ml-auto text-muted-foreground"/>
          </Link>
          {user !== null ? (
            <Link
              to="/auth"
              className="mt-3 flex items-center gap-3 text-muted-foreground text-xs"
              onClick={() => {
                signOut();
                setOpen(false);
              }}
            >
              <LogOut size={18}/>
              Cerrar sesión
            </Link>
          ) : null}
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="flex items-center gap-3">
            <Button className="mobile-menu" variant="ghost" size="icon" aria-label="Abrir navegación" onClick={() => {
            setOpen(!open);
        }}>
              <Menu />
            </Button>
            <Building2 size={17} className="text-muted-foreground"/>
            {user === null ? (
              <select aria-label="Sucursal de demostración" value={branch} onChange={(event) => {
                setBranch(event.target.value);
            }} className="bg-transparent text-xs font-semibold outline-none max-w-40">
                <option>Sucursal Centro</option>
                <option>Sucursal Norte</option>
              </select>
            ) : (
              <span className="text-xs font-semibold">Mi sucursal</span>
            )}
            <span className="hidden sm:inline text-muted-foreground text-[11px] border-l pl-4">
              Monterrey, NL
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline-flex badge badge-success">
              <span className="status-dot"/>
            {user === null ? "Modo demostración" : "Sesión iniciada"}
            </span>
            <div className="relative">
              <Button variant="ghost" size="icon" aria-label="Notificaciones" onClick={() => {
            setNotifications(!notifications);
        }}>
                <Bell />
              </Button>
              {notifications ? (<div className="absolute top-12 right-0 z-40 panel w-64 p-4">
                  <p className="font-semibold mb-3">Notificaciones</p>
                  {user === null ? (
                    <p className="text-xs text-muted-foreground">Inicia sesión para consultar alertas reales.</p>
                  ) : dashboardLoading || dashboard === null ? (
                    <p className="text-xs text-muted-foreground">Cargando alertas...</p>
                  ) : (
                    <>
                      <p className="text-xs text-muted-foreground">
                        {dashboard.low_stock_count} productos con stock bajo.
                      </p>
                      <p className="text-xs text-muted-foreground mt-3">
                        {dashboard.active_orders} comandas activas.
                      </p>
                    </>
                  )}
                </div>) : null}
            </div>
            <span className="h-7 border-l"/>
            <Link to="/auth" className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-primary-foreground text-[10px] font-bold">
              AG
            </Link>
          </div>
        </header>
        <main className="workspace">
          {user === null && branch === "Sucursal Norte" ? (<div className="badge badge-info mb-4">Vista de demostración · Sucursal Norte</div>) : null}
          {children}
          <footer className="page-footer">
            <span>© 2026 Brasa ERP. Todos los derechos reservados.</span>
            <span className="flex items-center gap-2">
              <span className="text-success status-dot"/>
              {user === null ? "Datos de demostración" : "Sesión activa · datos del restaurante"}
              <span className="ml-3">v1.0.0</span>
            </span>
          </footer>
        </main>
      </div>
    </>);
}
