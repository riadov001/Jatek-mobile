import { useEffect, useRef, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Truck, RefreshCw, Circle, Wifi, WifiOff, Activity } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface DriverLocation {
  driverId: number;
  lat: number;
  lng: number;
  eta: number | null;
  isOnline: boolean;
  orderId?: number;
}

interface ActiveOrder {
  id: number;
  reference: string;
  status: string;
  driverId: number | null;
  userName: string;
  restaurantName: string;
  deliveryAddress: string;
  total: number;
}

const STATUS_COLOR: Record<string, string> = {
  pending: "#F59E0B",
  accepted: "#3B82F6",
  preparing: "#8B5CF6",
  ready: "#10B981",
  picked_up: "#00E5FF", // Cyan for en_route
  en_route: "#00E5FF",
  delivered: "#6B7280",
  cancelled: "#EF4444",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "En attente",
  accepted: "Acceptée",
  preparing: "En préparation",
  ready: "Prête",
  picked_up: "Récupérée",
  en_route: "En route",
  delivered: "Livrée",
  cancelled: "Annulée",
};

const OUJDA_CENTER = { lat: 34.686667, lng: -1.906389 };
const GOOGLE_KEY = (import.meta.env.VITE_GOOGLE_MAPS_KEY || "").trim();

function buildMapHtml(drivers: DriverLocation[], orders: ActiveOrder[]): string {
  const driverMarkers = drivers
    .filter((d) => d.isOnline)
    .map(
      (d) => `
      var d${d.driverId} = new google.maps.Marker({
        position:{lat:${d.lat},lng:${d.lng}},map:map,
        icon:{path:google.maps.SymbolPath.CIRCLE,scale:8,fillColor:"${d.isOnline ? "#00E5FF" : "#4B5563"}",fillOpacity:1,strokeColor:"#030712",strokeWeight:2},
        title:"Livreur #${d.driverId}${d.eta ? " — ETA " + d.eta + "min" : ""}",
      });
      driverMap[${d.driverId}] = d${d.driverId};
    `
    )
    .join("\n");

  if (GOOGLE_KEY) {
    return `<!DOCTYPE html><html><head>
<meta charset="utf-8"/>
<style>html,body,#m{height:100%;margin:0;background:#030712;font-family:monospace}</style>
</head><body>
<div id="m"></div>
<script>
var driverMap={};
function initMap(){
  var map=new google.maps.Map(document.getElementById('m'),{
    center:{lat:${OUJDA_CENTER.lat},lng:${OUJDA_CENTER.lng}},zoom:13,
    disableDefaultUI:true,gestureHandling:'greedy',clickableIcons:false,
    styles: [
      {elementType: 'geometry', stylers: [{color: '#0a0f1d'}]},
      {elementType: 'labels.text.stroke', stylers: [{color: '#0a0f1d'}]},
      {elementType: 'labels.text.fill', stylers: [{color: '#4a5568'}]},
      {featureType: 'water', elementType: 'geometry', stylers: [{color: '#030712'}]},
      {featureType: 'road', elementType: 'geometry', stylers: [{color: '#1a202c'}]},
      {featureType: 'poi', elementType: 'geometry', stylers: [{color: '#1a202c'}]}
    ]
  });
  ${driverMarkers}
  window.updateDriver=function(id,lat,lng){
    if(driverMap[id]) driverMap[id].setPosition({lat:lat,lng:lng});
    else {
      driverMap[id]=new google.maps.Marker({
        position:{lat:lat,lng:lng},map:map,
        icon:{path:google.maps.SymbolPath.CIRCLE,scale:8,fillColor:"#00E5FF",fillOpacity:1,strokeColor:"#030712",strokeWeight:2},
        title:"Livreur #"+id
      });
    }
  };
  window.removeDriver=function(id){
    if(driverMap[id]){driverMap[id].setMap(null);delete driverMap[id];}
  };
  function applyMsg(raw){try{var d=JSON.parse(raw);if(d.type==='driver_location')window.updateDriver(d.driverId,d.lat,d.lng);else if(d.type==='driver_offline')window.removeDriver(d.driverId);}catch(e){}}
  window.addEventListener('message',function(ev){applyMsg(ev.data);});
  document.addEventListener('message',function(ev){applyMsg(ev.data);});
}
window.initMap=initMap;
</script>
<script async defer src="https://maps.googleapis.com/maps/api/js?key=${GOOGLE_KEY}&callback=initMap&v=quarterly"></script>
</body></html>`;
  }

  // Leaflet fallback with dark theme map tiles
  const leafletMarkers = drivers
    .filter((d) => d.isOnline)
    .map(
      (d) =>
        `var m${d.driverId}=L.circleMarker([${d.lat},${d.lng}],{radius:8,fillColor:"#00E5FF",color:"#030712",weight:2,fillOpacity:1}).addTo(map).bindTooltip("Livreur #${d.driverId}");dMap[${d.driverId}]=m${d.driverId};`
    )
    .join("\n");

  return `<!DOCTYPE html><html><head>
<meta charset="utf-8"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>*{margin:0;padding:0}html,body,#map{width:100%;height:100%;background:#030712;font-family:monospace;}.leaflet-container { background: #030712 !important; }</style>
</head><body>
<div id="map"></div>
<script>
var dMap={};
var map=L.map('map',{zoomControl:false,attributionControl:false}).setView([${OUJDA_CENTER.lat},${OUJDA_CENTER.lng}],13);
// Dark mode tiles
L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',{maxZoom:19,subdomains:['a','b','c','d']}).addTo(map);
${leafletMarkers}
window.updateDriver=function(id,lat,lng){
  if(dMap[id])dMap[id].setLatLng([lat,lng]);
  else{dMap[id]=L.circleMarker([lat,lng],{radius:8,fillColor:"#00E5FF",color:"#030712",weight:2,fillOpacity:1}).addTo(map).bindTooltip("Livreur #"+id);}
};
window.removeDriver=function(id){if(dMap[id]){map.removeLayer(dMap[id]);delete dMap[id];}};
function applyMsg(raw){try{var d=JSON.parse(raw);if(d.type==='driver_location')window.updateDriver(d.driverId,d.lat,d.lng);else if(d.type==='driver_offline')window.removeDriver(d.driverId);}catch(e){}}
window.addEventListener('message',function(ev){applyMsg(ev.data);});
setTimeout(function(){map.invalidateSize();},200);
</script>
</body></html>`;
}

export default function Tracking() {
  const [drivers, setDrivers] = useState<DriverLocation[]>([]);
  const [orders, setOrders] = useState<ActiveOrder[]>([]);
  const [connected, setConnected] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<string>("all");
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      const data = await apiFetch<ActiveOrder[]>("/api/orders/active");
      setOrders(data ?? []);
    } catch (e) {
      console.warn("[tracking] fetch orders failed:", e);
    }
  }, []);

  const postToMap = useCallback((msg: object) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(JSON.stringify(msg), "*");
    } catch {}
  }, []);

  useEffect(() => {
    fetchOrders();
    const intervalId = setInterval(fetchOrders, 30_000);

    const token = localStorage.getItem("jatek_backend_token");
    const url = `/api/events?channels=admin_tracking`;
    const es = new EventSource(url + (token ? `&token=${encodeURIComponent(token)}` : ""));
    eventSourceRef.current = es;

    es.addEventListener("connected", () => setConnected(true));

    es.addEventListener("driver_location", (e) => {
      try {
        const d = JSON.parse((e as MessageEvent).data);
        setDrivers((prev) => {
          const next = prev.filter((x) => x.driverId !== d.driverId);
          next.push({
            driverId: d.driverId,
            lat: d.lat,
            lng: d.lng,
            eta: d.eta ?? null,
            isOnline: true,
            orderId: d.orderId,
          });
          return next;
        });
        postToMap({ type: "driver_location", driverId: d.driverId, lat: d.lat, lng: d.lng });
      } catch {}
    });

    es.addEventListener("driver_offline", (e) => {
      try {
        const d = JSON.parse((e as MessageEvent).data);
        setDrivers((prev) =>
          prev.map((x) => (x.driverId === d.driverId ? { ...x, isOnline: false } : x))
        );
        postToMap({ type: "driver_offline", driverId: d.driverId });
      } catch {}
    });

    es.addEventListener("order_status", (e) => {
      fetchOrders();
    });

    es.onerror = () => setConnected(false);

    return () => {
      clearInterval(intervalId);
      es.close();
    };
  }, [fetchOrders, postToMap]);

  const filteredOrders =
    selectedOrder === "all"
      ? orders
      : orders.filter((o) => o.id === parseInt(selectedOrder));

  const onlineCount = drivers.filter((d) => d.isOnline).length;
  const activeCount = orders.filter((o) =>
    ["pending", "accepted", "preparing", "ready", "picked_up", "en_route"].includes(o.status)
  ).length;

  const mapHtml = buildMapHtml(drivers, orders);

  return (
    <div className="space-y-4 animate-in fade-in duration-500 pb-8">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight uppercase font-mono text-primary flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Live Tracking Matrix
          </h1>
          <p className="text-muted-foreground text-[10px] mt-1 uppercase font-mono tracking-widest">Real-time driver and dispatch positioning</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-mono uppercase">
            {connected ? (
              <><span className="w-2 h-2 bg-primary rounded-full animate-pulse shadow-[0_0_8px_rgba(var(--primary))]"></span><span className="text-primary font-bold tracking-wider">Telemetry Online</span></>
            ) : (
              <><span className="w-2 h-2 bg-destructive rounded-full"></span><span className="text-destructive font-bold tracking-wider">Signal Lost</span></>
            )}
          </div>
          <Button size="sm" variant="outline" onClick={fetchOrders} className="font-mono text-xs uppercase tracking-wider border-primary/20 hover:bg-primary/10 hover:text-primary">
            <RefreshCw className="h-3 w-3 mr-2" /> Force Sync
          </Button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="bg-card/40 backdrop-blur-md border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-md">
                <Truck className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-mono font-bold text-foreground">{onlineCount}</p>
                <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-widest">Active Units</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/40 backdrop-blur-md border-border/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-pink-500/10 rounded-md">
                <MapPin className="h-5 w-5 text-pink-500" />
              </div>
              <div>
                <p className="text-2xl font-mono font-bold text-foreground">{activeCount}</p>
                <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-widest">Live Signals</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/40 backdrop-blur-md border-amber-500/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-500/10 rounded-md">
                <Circle className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-2xl font-mono font-bold text-amber-500">{orders.filter((o) => o.status === "pending").length}</p>
                <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-widest">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/40 backdrop-blur-md border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-md">
                <Activity className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-mono font-bold text-primary">{orders.filter((o) => ["picked_up", "en_route"].includes(o.status)).length}</p>
                <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-widest">In Transit</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Map */}
        <Card className="lg:col-span-2 bg-card/40 backdrop-blur-md border-border/50 overflow-hidden flex flex-col h-[600px]">
          <CardHeader className="pb-3 border-b border-border/50 shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold tracking-wider uppercase font-mono text-muted-foreground">Spatial View</CardTitle>
              <Select value={selectedOrder} onValueChange={setSelectedOrder}>
                <SelectTrigger className="w-56 h-8 text-[10px] font-mono uppercase bg-background/50 border-border/50">
                  <SelectValue placeholder="All Signals" />
                </SelectTrigger>
                <SelectContent className="font-mono text-xs">
                  <SelectItem value="all">ALL_SIGNALS</SelectItem>
                  {orders.map((o) => (
                    <SelectItem key={o.id} value={String(o.id)}>
                      #{o.reference} — {o.restaurantName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="p-0 flex-1 relative">
            <div className="absolute inset-0 border-[4px] border-card pointer-events-none z-10 rounded-b-lg"></div>
            <iframe
              ref={iframeRef}
              srcDoc={mapHtml}
              className="w-full h-full rounded-b-lg"
              style={{ border: 0 }}
              title="Live map"
              sandbox="allow-scripts allow-same-origin"
            />
          </CardContent>
        </Card>

        {/* Combined Orders and Drivers lists */}
        <div className="flex flex-col gap-4 h-[600px]">
          {/* Orders list */}
          <Card className="flex-1 flex flex-col bg-card/40 backdrop-blur-md border-border/50 overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/50 shrink-0">
              <CardTitle className="text-sm font-semibold tracking-wider uppercase font-mono text-muted-foreground flex justify-between">
                <span>Active Signals</span>
                <span className="text-primary">{filteredOrders.length}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 overflow-y-auto custom-scrollbar">
              {filteredOrders.length === 0 ? (
                <div className="h-full flex items-center justify-center">
                  <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">No active signals</p>
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {filteredOrders.map((order) => {
                    const driver = order.driverId ? drivers.find((d) => d.driverId === order.driverId) : null;
                    return (
                      <div
                        key={order.id}
                        className="px-4 py-3 hover:bg-muted/20 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-mono font-bold text-xs text-primary truncate">#{order.reference}</p>
                            <p className="text-[10px] font-mono text-foreground/80 truncate mt-1">{order.restaurantName}</p>
                            <p className="text-[9px] font-mono text-muted-foreground truncate uppercase tracking-wider">{order.deliveryAddress}</p>
                          </div>
                          <Badge
                            className="shrink-0 text-[9px] font-mono uppercase tracking-widest border"
                            style={{ 
                              backgroundColor: `${STATUS_COLOR[order.status]}15`, 
                              color: STATUS_COLOR[order.status],
                              borderColor: `${STATUS_COLOR[order.status]}30`
                            }}
                          >
                            {order.status}
                          </Badge>
                        </div>
                        {driver && (
                          <div className="mt-2 flex items-center gap-1.5 text-[10px] font-mono bg-muted/30 p-1.5 rounded border border-border/50">
                            <div
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: driver.isOnline ? "#00E5FF" : "#9CA3AF" }}
                            />
                            <span className="text-muted-foreground">
                              UNIT_{driver.driverId}
                              {driver.eta ? <span className="text-primary"> // ETA: {driver.eta}m</span> : ""}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Drivers table */}
          <Card className="flex-1 flex flex-col bg-card/40 backdrop-blur-md border-border/50 overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/50 shrink-0">
              <CardTitle className="text-sm font-semibold tracking-wider uppercase font-mono text-muted-foreground flex justify-between">
                <span>Fleet Units</span>
                <span className="text-primary">{onlineCount} ON</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 overflow-y-auto custom-scrollbar">
              {drivers.length === 0 ? (
                <div className="h-full flex items-center justify-center">
                  <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">No units online</p>
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {drivers.map((d) => (
                    <div key={d.driverId} className="px-4 py-2 hover:bg-muted/20 transition-colors flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-1.5 h-1.5 rounded-full ${d.isOnline ? 'animate-pulse' : ''}`}
                          style={{ 
                            backgroundColor: d.isOnline ? "#00E5FF" : "#4B5563",
                            boxShadow: d.isOnline ? '0 0 5px #00E5FF' : 'none'
                          }}
                        />
                        <span className="font-mono text-xs font-bold">UNIT_{d.driverId}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {d.orderId && (
                          <span className="text-[9px] font-mono text-muted-foreground uppercase tracking-widest">
                            SIG_{d.orderId}
                          </span>
                        )}
                        <Badge
                          variant="outline"
                          className="text-[9px] font-mono tracking-widest uppercase bg-transparent"
                          style={{ 
                            borderColor: d.isOnline ? "#00E5FF30" : "#4B556330", 
                            color: d.isOnline ? "#00E5FF" : "#9CA3AF" 
                          }}
                        >
                          {d.isOnline ? "ON" : "OFF"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
