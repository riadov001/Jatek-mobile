import { useEffect, useState } from "react";
import { Link } from "wouter";
import { 
  useGetBackendDashboard, 
  useListBackendTodos, 
  useCreateBackendTodo, 
  useToggleBackendTodo, 
  useDeleteBackendTodo,
  useListBackendOrders,
  getListBackendTodosQueryKey,
  useBackendMe,
  GetBackendDashboardRange
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  ShoppingCart, 
  XCircle, 
  CheckCircle, 
  AlertTriangle, 
  Package, 
  Star, 
  DollarSign, 
  Truck, 
  Receipt, 
  Percent,
  Plus,
  Trash2,
  MapPin,
  Wifi,
  WifiOff,
  ArrowRight,
  Activity
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from "recharts";
import { format } from "date-fns";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";

function KpiCard({ title, value, icon: Icon, description, highlight }: { title: string, value: string | number, icon: React.ElementType, description?: string, highlight?: boolean }) {
  return (
    <Card className={`relative overflow-hidden border-t-2 ${highlight ? 'border-t-primary' : 'border-t-border'} bg-card/50 backdrop-blur-sm`}>
      {highlight && <div className="absolute top-[-50px] right-[-50px] w-[100px] h-[100px] bg-primary/20 rounded-full blur-2xl pointer-events-none" />}
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</CardTitle>
        <Icon className={`h-4 w-4 ${highlight ? 'text-primary' : 'text-muted-foreground'}`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-mono font-bold tracking-tight text-foreground">{value}</div>
        {description && <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wider">{description}</p>}
      </CardContent>
    </Card>
  );
}

function TodosWidget() {
  const { data: todos, isLoading } = useListBackendTodos();
  const createTodo = useCreateBackendTodo();
  const toggleTodo = useToggleBackendTodo();
  const deleteTodo = useDeleteBackendTodo();
  const queryClient = useQueryClient();
  const [newTodo, setNewTodo] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodo.trim()) return;
    createTodo.mutate(
      { data: { text: newTodo } },
      {
        onSuccess: () => {
          setNewTodo("");
          queryClient.invalidateQueries({ queryKey: getListBackendTodosQueryKey() });
        }
      }
    );
  };

  return (
    <Card className="h-full flex flex-col border-border bg-card/40 backdrop-blur-md">
      <CardHeader className="pb-3 border-b border-border/50">
        <CardTitle className="text-sm font-semibold tracking-wider uppercase flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          Ops Log
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col p-4 pt-4">
        <form onSubmit={handleAdd} className="flex space-x-2 mb-4">
          <Input 
            placeholder="Add a task..." 
            value={newTodo} 
            onChange={(e) => setNewTodo(e.target.value)}
            disabled={createTodo.isPending}
            className="bg-background/50 border-border/50 font-mono text-sm"
          />
          <Button type="submit" size="icon" disabled={createTodo.isPending || !newTodo.trim()} className="shrink-0">
            <Plus className="h-4 w-4" />
          </Button>
        </form>
        <div className="space-y-2 flex-1 overflow-y-auto min-h-[150px] pr-2 custom-scrollbar">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8 w-full bg-muted/50" />)
          ) : todos?.length === 0 ? (
            <div className="text-center text-muted-foreground text-xs py-4 font-mono">No active tasks.</div>
          ) : (
            todos?.map((todo) => (
              <div key={todo.id} className="flex items-center justify-between group rounded p-1.5 hover:bg-primary/5 transition-colors border border-transparent hover:border-primary/20">
                <div className="flex items-center space-x-3">
                  <Checkbox 
                    checked={todo.done} 
                    onCheckedChange={(checked) => {
                      toggleTodo.mutate(
                        { id: todo.id, data: { done: !!checked } },
                        { onSuccess: () => queryClient.invalidateQueries({ queryKey: getListBackendTodosQueryKey() }) }
                      );
                    }}
                    className="data-[state=checked]:bg-primary"
                  />
                  <span className={`text-sm font-mono ${todo.done ? 'line-through text-muted-foreground opacity-50' : 'text-foreground/90'}`}>
                    {todo.text}
                  </span>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="opacity-0 group-hover:opacity-100 h-6 w-6 text-destructive hover:bg-destructive/20 hover:text-destructive"
                  onClick={() => {
                    deleteTodo.mutate(
                      { id: todo.id },
                      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getListBackendTodosQueryKey() }) }
                    );
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface ActiveOrderSummary {
  id: number;
  status: string;
  driverId: number | null;
}

function LiveOpsWidget() {
  const [orders, setOrders] = useState<ActiveOrderSummary[] | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const fetchOrders = () => {
      apiFetch<ActiveOrderSummary[]>("/api/orders/active")
        .then((data) => { if (!cancelled) setOrders(data ?? []); })
        .catch(() => { if (!cancelled) setOrders([]); });
    };
    fetchOrders();
    const interval = setInterval(fetchOrders, 15_000);

    const token = localStorage.getItem("jatek_backend_token");
    const es = new EventSource(`/api/events?channels=admin_tracking${token ? `&token=${encodeURIComponent(token)}` : ""}`);
    es.addEventListener("connected", () => setConnected(true));
    es.addEventListener("order_status", fetchOrders);
    es.onerror = () => setConnected(false);

    return () => {
      cancelled = true;
      clearInterval(interval);
      es.close();
    };
  }, []);

  const inDelivery = (orders ?? []).filter((o) => ["picked_up", "en_route"].includes(o.status)).length;
  const awaitingPickup = (orders ?? []).filter((o) => o.status === "ready").length;
  const onlineDrivers = new Set((orders ?? []).filter((o) => o.driverId != null).map((o) => o.driverId)).size;

  return (
    <Card className="h-full border-primary/30 bg-card/40 backdrop-blur-md relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-bl-full pointer-events-none blur-3xl"></div>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 border-b border-border/50">
        <CardTitle className="text-sm font-semibold tracking-wider uppercase flex items-center gap-2">
          <MapPin className="h-4 w-4 text-primary" />
          Live Telemetry
        </CardTitle>
        {connected ? (
          <Badge variant="outline" className="gap-1.5 text-primary border-primary/30 bg-primary/5 uppercase text-[9px] font-mono tracking-widest px-2 py-0.5 animate-pulse">
            <Wifi className="h-3 w-3" /> SYS_ONLINE
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1.5 text-muted-foreground border-border/50 uppercase text-[9px] font-mono tracking-widest px-2 py-0.5">
            <WifiOff className="h-3 w-3" /> NO_SIGNAL
          </Badge>
        )}
      </CardHeader>
      <CardContent className="flex-1 flex flex-col gap-4 p-4 pt-4">
        {orders === null ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full bg-muted/30" />
            <Skeleton className="h-12 w-full bg-muted/30" />
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded border border-primary/20 bg-primary/5 py-4 relative overflow-hidden group">
              <div className="absolute inset-0 bg-primary/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
              <p className="text-3xl font-mono font-bold text-primary relative z-10">{inDelivery}</p>
              <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wider relative z-10">En route</p>
            </div>
            <div className="rounded border border-amber-500/20 bg-amber-500/5 py-4 relative overflow-hidden group">
              <div className="absolute inset-0 bg-amber-500/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
              <p className="text-3xl font-mono font-bold text-amber-500 relative z-10">{awaitingPickup}</p>
              <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wider relative z-10">Ready</p>
            </div>
            <div className="rounded border border-border/50 bg-background/50 py-4 relative overflow-hidden group">
              <div className="absolute inset-0 bg-foreground/5 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
              <p className="text-3xl font-mono font-bold text-foreground relative z-10">{onlineDrivers}</p>
              <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wider relative z-10">Drivers</p>
            </div>
          </div>
        )}
        <Link href="/tracking" className="mt-auto block">
          <Button className="w-full justify-between font-mono text-xs tracking-wider uppercase" variant="default">
            Open Map View
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}

function RecentOrders() {
  const { data: orders, isLoading } = useListBackendOrders({ limit: 5 });

  return (
    <Card className="bg-card/40 backdrop-blur-md">
      <CardHeader className="border-b border-border/50 pb-3">
        <CardTitle className="text-sm font-semibold tracking-wider uppercase">Recent Transmissions</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-4 space-y-4">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full bg-muted/50" />)}
          </div>
        ) : !orders?.length ? (
           <div className="text-center text-muted-foreground text-sm py-8 font-mono">No recent orders.</div>
        ) : (
          <div className="divide-y divide-border/50">
            {orders.map(order => (
              <div key={order.id} className="flex items-center justify-between p-3 hover:bg-muted/20 transition-colors">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-mono font-bold text-primary">#{order.id}</p>
                    <span className="text-xs text-foreground/80">{order.restaurantName}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">{order.userName}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-mono font-bold">{order.total} DH</p>
                  <span className={`inline-flex items-center px-1.5 py-0.5 text-[9px] font-mono tracking-widest border rounded-sm uppercase mt-1
                    ${order.status === 'delivered' ? 'bg-muted text-muted-foreground border-border' : 
                      order.status === 'cancelled' ? 'bg-destructive/10 text-destructive border-destructive/20' :
                      order.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' :
                      'bg-primary/10 text-primary border-primary/20'}`}>
                    {order.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { data: me } = useBackendMe();
  const [range, setRange] = useState<GetBackendDashboardRange>("week");
  const { data: dashboard, isLoading, isError } = useGetBackendDashboard({ range });

  const isEmployee = me?.user.role === "employee";

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight uppercase font-mono text-primary">System Overview</h1>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full bg-card" />)}
        </div>
      </div>
    );
  }

  if (isError || !dashboard) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight uppercase font-mono text-destructive">System Error</h1>
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-muted-foreground">
          <AlertTriangle className="h-12 w-12 text-destructive opacity-50" />
          <p className="text-lg font-mono">Failed to connect to telemetry server.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-primary uppercase font-mono flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_rgba(var(--primary))]"></span>
          Command Center
        </h1>
        <Tabs value={range} onValueChange={(v) => setRange(v as GetBackendDashboardRange)} className="w-[300px]">
          <TabsList className="grid w-full grid-cols-3 bg-card border border-border">
            <TabsTrigger value="week" className="font-mono text-xs uppercase data-[state=active]:bg-primary/20 data-[state=active]:text-primary">7D</TabsTrigger>
            <TabsTrigger value="month" className="font-mono text-xs uppercase data-[state=active]:bg-primary/20 data-[state=active]:text-primary">30D</TabsTrigger>
            <TabsTrigger value="year" className="font-mono text-xs uppercase data-[state=active]:bg-primary/20 data-[state=active]:text-primary">1Y</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Active Signals" value={dashboard.inProgressOrders} icon={ShoppingCart} highlight />
        <KpiCard title="Success Rate" value={dashboard.deliveredOrders} icon={CheckCircle} />
        <KpiCard title="Lost Signals" value={dashboard.cancelledOrders} icon={XCircle} />
        <KpiCard title="Inventory Warnings" value={dashboard.outOfStockProducts} icon={AlertTriangle} />
        
        <KpiCard title="Catalog Size" value={dashboard.totalProducts} icon={Package} />
        <KpiCard title="Feedback Node" value={dashboard.orderReviews} icon={Star} />
        
        {!isEmployee && (
          <>
            <KpiCard title="Gross Volume" value={`${dashboard.totalEarned} DH`} icon={DollarSign} />
            <KpiCard title="Delivery Volume" value={`${dashboard.deliveryEarning} DH`} icon={Truck} />
            {/* <KpiCard title="Tax Liability" value={`${dashboard.totalOrderTax} DH`} icon={Receipt} /> */}
            {/* <KpiCard title="Net Yield" value={`${dashboard.totalCommission} DH`} icon={Percent} /> */}
          </>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 bg-card/40 backdrop-blur-md">
          <CardHeader className="border-b border-border/50 pb-3">
            <CardTitle className="text-sm font-semibold tracking-wider uppercase text-muted-foreground">Signal Frequency</CardTitle>
          </CardHeader>
          <CardContent className="pl-0 pt-4">
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboard.ordersChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.4} />
                  <XAxis 
                    dataKey="label" 
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    fontFamily="monospace"
                  />
                  <YAxis
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => `${value}`}
                    fontFamily="monospace"
                  />
                  <Tooltip 
                    cursor={{ fill: 'hsl(var(--primary)/0.1)' }}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: 'var(--radius)',
                      fontFamily: 'monospace',
                      fontSize: '12px'
                    }}
                    itemStyle={{ color: 'hsl(var(--primary))' }}
                  />
                  <Bar 
                    dataKey="value" 
                    fill="hsl(var(--primary))" 
                    radius={[2, 2, 0, 0]} 
                    maxBarSize={40}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        
        <div className="col-span-3 space-y-4 flex flex-col">
          <LiveOpsWidget />
        </div>
      </div>
      
      <div className="grid gap-4 md:grid-cols-3">
        <div className="col-span-1">
          <TodosWidget />
        </div>
        <div className="col-span-2">
          <RecentOrders />
        </div>
      </div>
    </div>
  );
}