import { useEffect, useRef, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Truck, RefreshCw, Circle, Wifi, WifiOff } from "lucide-react";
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
  picked_up: "#E91E8C",
  en_route: "#E91E8C",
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
        icon:{path:google.maps.SymbolPath.CIRCLE,scale:10,fillColor:"${d.isOnline ? "#00C2C7" : "#9CA3AF"}",fillOpacity:1,strokeColor:"#fff",strokeWeight:2},
        title:"Livreur #${d.driverId}${d.eta ? " — ETA " + d.eta + "min" : ""}",
      });
      driverMap[${d.driverId}] = d${d.driverId};
    `
    )
    .join("\n");

  if (GOOGLE_KEY) {
    return `<!DOCTYPE html><html><head>
<meta charset="utf-8"/>
<style>html,body,#m{height:100%;margin:0;background:#e8ecf0;font-family:sans-serif}</style>
</head><body>
<div id="m"></div>
<script>
var driverMap={};
function initMap(){
  var map=new google.maps.Map(document.getElementById('m'),{
    center:{lat:${OUJDA_CENTER.lat},lng:${OUJDA_CENTER.lng}},zoom:13,
    disableDefaultUI:true,gestureHandling:'greedy',clickableIcons:false,
  });
  ${driverMarkers}
  window.updateDriver=function(id,lat,lng){
    if(driverMap[id]) driverMap[id].setPosition({lat:lat,lng:lng});
    else {
      driverMap[id]=new google.maps.Marker({
        position:{lat:lat,lng:lng},map:map,
        icon:{path:google.maps.SymbolPath.CIRCLE,scale:10,fillColor:"#00C2C7",fillOpacity:1,strokeColor:"#fff",strokeWeight:2},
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

  // Leaflet fallback
  const leafletMarkers = drivers
    .filter((d) => d.isOnline)
    .map(
      (d) =>
        `var m${d.driverId}=L.circleMarker([${d.lat},${d.lng}],{radius:10,fillColor:"#00C2C7",color:"#fff",weight:2,fillOpacity:1}).addTo(map).bindTooltip("Livreur #${d.driverId}");dMap[${d.driverId}]=m${d.driverId};`
    )
    .join("\n");

  return `<!DOCTYPE html><html><head>
<meta charset="utf-8"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>*{margin:0;padding:0}html,body,#map{width:100%;height:100%}</style>
</head><body>
<div id="map"></div>
<script>
var dMap={};
var map=L.map('map',{zoomControl:true,attributionControl:false}).setView([${OUJDA_CENTER.lat},${OUJDA_CENTER.lng}],13);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,subdomains:['a','b','c']}).addTo(map);
${leafletMarkers}
window.updateDriver=function(id,lat,lng){
  if(dMap[id])dMap[id].setLatLng([lat,lng]);
  else{dMap[id]=L.circleMarker([lat,lng],{radius:10,fillColor:"#00C2C7",color:"#fff",weight:2,fillOpacity:1}).addTo(map).bindTooltip("Livreur #"+id);}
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
    <div className="space-y-4 animate-in fade-in duration-500">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Live Tracking</h1>
          <p className="text-muted-foreground text-sm mt-1">Suivi en temps réel des livreurs et commandes actives</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-sm">
            {connected ? (
              <><Wifi className="h-4 w-4 text-green-500" /><span className="text-green-600 font-medium">Connecté</span></>
            ) : (
              <><WifiOff className="h-4 w-4 text-red-400" /><span className="text-red-500 font-medium">Déconnecté</span></>
            )}
          </div>
          <Button size="sm" variant="outline" onClick={fetchOrders}>
            <RefreshCw className="h-4 w-4 mr-1" /> Actualiser
          </Button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <Truck className="h-8 w-8 text-cyan-500" />
              <div>
                <p className="text-2xl font-bold">{onlineCount}</p>
                <p className="text-xs text-muted-foreground">Livreurs en ligne</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <MapPin className="h-8 w-8 text-pink-500" />
              <div>
                <p className="text-2xl font-bold">{activeCount}</p>
                <p className="text-xs text-muted-foreground">Commandes actives</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <Circle className="h-8 w-8 text-yellow-500" />
              <div>
                <p className="text-2xl font-bold">{orders.filter((o) => o.status === "pending").length}</p>
                <p className="text-xs text-muted-foreground">En attente</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <Circle className="h-8 w-8 text-green-500" />
              <div>
                <p className="text-2xl font-bold">{orders.filter((o) => ["picked_up", "en_route"].includes(o.status)).length}</p>
                <p className="text-xs text-muted-foreground">En livraison</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Map */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Carte en direct</CardTitle>
              <Select value={selectedOrder} onValueChange={setSelectedOrder}>
                <SelectTrigger className="w-44 h-8 text-xs">
                  <SelectValue placeholder="Toutes les commandes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les commandes</SelectItem>
                  {orders.map((o) => (
                    <SelectItem key={o.id} value={String(o.id)}>
                      #{o.reference} — {o.restaurantName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <iframe
              ref={iframeRef}
              srcDoc={mapHtml}
              className="w-full rounded-b-lg"
              style={{ height: 480, border: 0 }}
              title="Live map"
              sandbox="allow-scripts allow-same-origin"
            />
          </CardContent>
        </Card>

        {/* Orders list */}
        <Card className="overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Commandes actives</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-y-auto" style={{ maxHeight: 520 }}>
              {filteredOrders.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Aucune commande active</p>
              ) : (
                filteredOrders.map((order) => {
                  const driver = order.driverId ? drivers.find((d) => d.driverId === order.driverId) : null;
                  return (
                    <div
                      key={order.id}
                      className="px-4 py-3 border-b last:border-0 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">#{order.reference}</p>
                          <p className="text-xs text-muted-foreground truncate">{order.restaurantName}</p>
                          <p className="text-xs text-muted-foreground truncate mt-0.5">{order.deliveryAddress}</p>
                        </div>
                        <Badge
                          className="shrink-0 text-xs"
                          style={{ backgroundColor: STATUS_COLOR[order.status] || "#6B7280", color: "#fff" }}
                        >
                          {STATUS_LABEL[order.status] || order.status}
                        </Badge>
                      </div>
                      {driver && (
                        <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: driver.isOnline ? "#00C2C7" : "#9CA3AF" }}
                          />
                          <span className="text-muted-foreground">
                            Livreur #{driver.driverId}
                            {driver.eta ? ` — ETA ${driver.eta} min` : ""}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Drivers table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Livreurs actifs ({onlineCount})</CardTitle>
        </CardHeader>
        <CardContent>
          {drivers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Aucun livreur en ligne</p>
          ) : (
            <div className="space-y-2">
              {drivers.map((d) => (
                <div key={d.driverId} className="flex items-center justify-between text-sm py-1.5 border-b last:border-0">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: d.isOnline ? "#00C2C7" : "#9CA3AF" }}
                    />
                    <span className="font-medium">Livreur #{d.driverId}</span>
                    {d.orderId && <span className="text-muted-foreground text-xs">— Cmd #{d.orderId}</span>}
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground text-xs">
                    {d.lat && d.lng && (
                      <span>
                        {d.lat.toFixed(4)}, {d.lng.toFixed(4)}
                      </span>
                    )}
                    {d.eta != null && (
                      <Badge variant="outline" className="text-xs">ETA {d.eta} min</Badge>
                    )}
                    <Badge
                      variant="outline"
                      className="text-xs"
                      style={{ borderColor: d.isOnline ? "#00C2C7" : "#9CA3AF", color: d.isOnline ? "#00C2C7" : "#9CA3AF" }}
                    >
                      {d.isOnline ? "En ligne" : "Hors ligne"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
