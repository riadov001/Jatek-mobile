import { useState } from "react";
import {
  useListBackendAds,
  useCreateBackendAd,
  useUpdateBackendAd,
  useDeleteBackendAd,
  getListBackendAdsQueryKey,
  type Ad,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Pencil, Trash2, Tags, Ticket } from "lucide-react";
import { MediaUpload } from "@/components/MediaUpload";

// ─── Ads ─────────────────────────────────────────────────────────────────────

type AdType = "jatek_offer" | "vip_banner" | "promo_banner";

interface AdForm {
  type: AdType;
  title: string;
  subtitle: string;
  badge: string;
  bgColor: string;
  accentColor: string;
  icon: string;
  imageUrl: string;
  linkUrl: string;
  isActive: boolean;
  sortOrder: number;
}

const EMPTY_AD: AdForm = {
  type: "vip_banner",
  title: "",
  subtitle: "",
  badge: "",
  bgColor: "#E91E63",
  accentColor: "",
  icon: "star",
  imageUrl: "",
  linkUrl: "",
  isActive: true,
  sortOrder: 0,
};

const AD_TYPE_LABELS: Record<AdType, string> = {
  jatek_offer: "Offre Jatek",
  vip_banner: "Bannière VIP",
  promo_banner: "Bannière Promo",
};

// ─── Promo Codes ─────────────────────────────────────────────────────────────

type PromoType = "percentage" | "fixed" | "free_delivery";

interface PromoCode {
  id: number;
  code: string;
  description: string | null;
  type: PromoType;
  value: number;
  minOrderAmount: number;
  maxUses: number | null;
  usedCount: number;
  maxUsesPerUser: number;
  firstOrderOnly: boolean;
  restaurantId: number | null;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

interface PromoForm {
  code: string;
  description: string;
  type: PromoType;
  value: string;
  minOrderAmount: string;
  maxUses: string;
  maxUsesPerUser: string;
  firstOrderOnly: boolean;
  isActive: boolean;
  expiresAt: string;
}

const EMPTY_PROMO: PromoForm = {
  code: "",
  description: "",
  type: "percentage",
  value: "10",
  minOrderAmount: "0",
  maxUses: "",
  maxUsesPerUser: "1",
  firstOrderOnly: false,
  isActive: true,
  expiresAt: "",
};

const PROMO_TYPE_LABELS: Record<PromoType, string> = {
  percentage: "Pourcentage (%)",
  fixed: "Montant fixe (MAD)",
  free_delivery: "Livraison gratuite",
};

const PROMO_QK = ["promo-codes"];

// ─── Sub-component: Ads section ───────────────────────────────────────────────

function AdsSection() {
  const { data: ads, isLoading } = useListBackendAds({});
  const createAd = useCreateBackendAd();
  const updateAd = useUpdateBackendAd();
  const deleteAd = useDeleteBackendAd();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<AdForm>(EMPTY_AD);
  const [saving, setSaving] = useState(false);

  const invalidate = () => qc.invalidateQueries({ queryKey: getListBackendAdsQueryKey() });

  const openCreate = () => { setEditingId(null); setForm(EMPTY_AD); setDialogOpen(true); };
  const openEdit = (ad: any) => {
    setEditingId(ad.id);
    setForm({ type: ad.type ?? "vip_banner", title: ad.title ?? "", subtitle: ad.subtitle ?? "", badge: ad.badge ?? "", bgColor: ad.bgColor ?? "#E91E63", accentColor: ad.accentColor ?? "", icon: ad.icon ?? "star", imageUrl: ad.imageUrl ?? "", linkUrl: ad.linkUrl ?? "", isActive: ad.isActive ?? true, sortOrder: ad.sortOrder ?? 0 });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) { toast({ title: "Titre requis", variant: "destructive" }); return; }
    setSaving(true);
    const payload = { type: form.type, title: form.title.trim(), subtitle: form.subtitle.trim() || undefined, badge: form.badge.trim() || undefined, bgColor: form.bgColor, accentColor: form.accentColor.trim() || undefined, icon: form.icon.trim() || "star", imageUrl: form.imageUrl.trim() || undefined, linkUrl: form.linkUrl.trim() || undefined, isActive: form.isActive, sortOrder: Number(form.sortOrder) };
    try {
      if (editingId) { await updateAd.mutateAsync({ id: editingId, data: payload }); toast({ title: "Publicité mise à jour" }); }
      else { await createAd.mutateAsync({ data: payload }); toast({ title: "Publicité créée" }); }
      invalidate(); setDialogOpen(false);
    } catch (e: any) { toast({ title: "Erreur", description: e?.message, variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const handleDelete = (id: number) => {
    if (!confirm("Supprimer cette publicité ?")) return;
    deleteAd.mutate({ id }, { onSuccess: () => { invalidate(); toast({ title: "Supprimée" }); }, onError: (e: any) => toast({ title: "Erreur", description: e?.message, variant: "destructive" }) });
  };

  const field = (k: keyof AdForm) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, [k]: e.target.value }));

  return (
    <>
      <div className="flex justify-end mb-4">
        <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Nouvelle publicité</Button>
      </div>
      <Card>
        <CardHeader><CardTitle>Publicités ({ads?.length ?? 0})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Titre</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Badge</TableHead>
                <TableHead>Couleur</TableHead>
                <TableHead>Ordre</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading
                ? Array.from({ length: 3 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>)}</TableRow>)
                : ads?.length === 0
                  ? <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">Aucune publicité.</TableCell></TableRow>
                  : ads?.map((ad: Ad) => (
                    <TableRow key={ad.id}>
                      <TableCell className="font-medium max-w-[180px] truncate">{ad.title}</TableCell>
                      <TableCell><Badge variant="outline">{AD_TYPE_LABELS[ad.type as AdType] ?? ad.type}</Badge></TableCell>
                      <TableCell className="text-muted-foreground text-sm">{ad.badge || "—"}</TableCell>
                      <TableCell><div className="flex items-center gap-2"><div className="h-5 w-5 rounded-full border" style={{ background: ad.bgColor ?? "#ccc" }} /><span className="text-xs text-muted-foreground">{ad.bgColor}</span></div></TableCell>
                      <TableCell className="text-sm">{ad.sortOrder}</TableCell>
                      <TableCell><Badge variant={ad.isActive ? "default" : "secondary"}>{ad.isActive ? "Actif" : "Inactif"}</Badge></TableCell>
                      <TableCell className="text-right"><div className="flex items-center justify-end gap-1"><Button variant="ghost" size="icon" onClick={() => openEdit(ad)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(ad.id)}><Trash2 className="h-4 w-4" /></Button></div></TableCell>
                    </TableRow>
                  ))
              }
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingId ? "Modifier la publicité" : "Nouvelle publicité"}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Type *</Label>
              <Select value={form.type} onValueChange={(v) => setForm((p) => ({ ...p, type: v as AdType }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(AD_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="grid gap-1.5"><Label>Titre *</Label><Input value={form.title} onChange={field("title")} placeholder="Ex: Livraison gratuite" /></div>
            <div className="grid gap-1.5"><Label>Sous-titre</Label><Input value={form.subtitle} onChange={field("subtitle")} placeholder="Ex: Sur votre première commande" /></div>
            <div className="grid gap-1.5"><Label>Badge</Label><Input value={form.badge} onChange={field("badge")} placeholder="Ex: NEW, -20%" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>Couleur de fond</Label><div className="flex gap-2 items-center"><input type="color" value={form.bgColor} onChange={(e) => setForm((p) => ({ ...p, bgColor: e.target.value }))} className="h-9 w-10 rounded border cursor-pointer" /><Input value={form.bgColor} onChange={field("bgColor")} className="flex-1" /></div></div>
              <div className="grid gap-1.5"><Label>Couleur accent</Label><Input value={form.accentColor} onChange={field("accentColor")} placeholder="#ffffff" /></div>
            </div>
            <div className="grid gap-1.5"><Label>Icône</Label><Input value={form.icon} onChange={field("icon")} placeholder="Ex: star, zap, gift" /></div>
            <div className="grid gap-1.5"><Label>Image</Label><MediaUpload value={form.imageUrl} onChange={(v) => setForm((p) => ({ ...p, imageUrl: v }))} accept="image" previewHeight="h-28" /></div>
            <div className="grid gap-1.5"><Label>URL lien</Label><Input value={form.linkUrl} onChange={field("linkUrl")} placeholder="/restaurant/42" /></div>
            <div className="grid gap-1.5"><Label>Ordre d'affichage</Label><Input type="number" value={form.sortOrder} onChange={field("sortOrder")} /></div>
            <div className="flex items-center gap-3"><Switch checked={form.isActive} onCheckedChange={(v) => setForm((p) => ({ ...p, isActive: v }))} /><Label>Actif</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Annuler</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── Sub-component: Promo Codes section ──────────────────────────────────────

function PromoCodesSection() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: promos, isLoading } = useQuery<PromoCode[]>({
    queryKey: PROMO_QK,
    queryFn: () => apiFetch<PromoCode[]>("/api/promo-codes"),
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PromoForm>(EMPTY_PROMO);
  const [saving, setSaving] = useState(false);

  const invalidate = () => qc.invalidateQueries({ queryKey: PROMO_QK });

  const openCreate = () => { setEditingId(null); setForm(EMPTY_PROMO); setDialogOpen(true); };
  const openEdit = (p: PromoCode) => {
    setEditingId(p.id);
    setForm({
      code: p.code, description: p.description ?? "", type: p.type,
      value: String(p.value), minOrderAmount: String(p.minOrderAmount),
      maxUses: p.maxUses != null ? String(p.maxUses) : "",
      maxUsesPerUser: String(p.maxUsesPerUser),
      firstOrderOnly: p.firstOrderOnly, isActive: p.isActive,
      expiresAt: p.expiresAt ? p.expiresAt.slice(0, 10) : "",
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.code.trim()) { toast({ title: "Code requis", variant: "destructive" }); return; }
    if (form.type !== "free_delivery" && (isNaN(Number(form.value)) || Number(form.value) < 0)) {
      toast({ title: "Valeur invalide", variant: "destructive" }); return;
    }
    setSaving(true);
    const payload: Record<string, unknown> = {
      code: form.code.toUpperCase().trim(),
      description: form.description.trim() || null,
      type: form.type,
      value: form.type === "free_delivery" ? 0 : Number(form.value),
      minOrderAmount: Number(form.minOrderAmount) || 0,
      maxUses: form.maxUses ? Number(form.maxUses) : null,
      maxUsesPerUser: Number(form.maxUsesPerUser) || 1,
      firstOrderOnly: form.firstOrderOnly,
      isActive: form.isActive,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
    };
    try {
      if (editingId) {
        await apiFetch(`/api/promo-codes/${editingId}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast({ title: "Code promo mis à jour" });
      } else {
        await apiFetch("/api/promo-codes", { method: "POST", body: JSON.stringify(payload) });
        toast({ title: "Code promo créé" });
      }
      invalidate(); setDialogOpen(false);
    } catch (e: any) { toast({ title: "Erreur", description: e?.message, variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number, code: string) => {
    if (!confirm(`Supprimer le code "${code}" ?`)) return;
    try {
      await apiFetch(`/api/promo-codes/${id}`, { method: "DELETE" });
      invalidate(); toast({ title: "Code supprimé" });
    } catch (e: any) { toast({ title: "Erreur", description: e?.message, variant: "destructive" }); }
  };

  const field = (k: keyof PromoForm) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const formatValue = (p: PromoCode) => {
    if (p.type === "percentage") return `${p.value}%`;
    if (p.type === "fixed") return `${p.value} MAD`;
    return "Gratuit";
  };

  return (
    <>
      <div className="flex justify-end mb-4">
        <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Nouveau code promo</Button>
      </div>
      <Card>
        <CardHeader><CardTitle>Codes promo ({promos?.length ?? 0})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Valeur</TableHead>
                <TableHead>Utilisations</TableHead>
                <TableHead>Expiration</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading
                ? Array.from({ length: 3 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>)}</TableRow>)
                : promos?.length === 0
                  ? <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">Aucun code promo. Créez-en un ci-dessus.</TableCell></TableRow>
                  : promos?.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell><code className="font-mono font-bold text-sm bg-muted px-2 py-0.5 rounded">{p.code}</code></TableCell>
                      <TableCell><Badge variant="outline">{PROMO_TYPE_LABELS[p.type]}</Badge></TableCell>
                      <TableCell className="font-medium">{formatValue(p)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {p.usedCount}{p.maxUses != null ? `/${p.maxUses}` : ""}
                        {p.firstOrderOnly && <Badge variant="secondary" className="ml-1 text-xs">1ère cmd</Badge>}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {p.expiresAt ? new Date(p.expiresAt).toLocaleDateString("fr-FR") : "—"}
                      </TableCell>
                      <TableCell><Badge variant={p.isActive ? "default" : "secondary"}>{p.isActive ? "Actif" : "Inactif"}</Badge></TableCell>
                      <TableCell className="text-right"><div className="flex items-center justify-end gap-1"><Button variant="ghost" size="icon" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(p.id, p.code)}><Trash2 className="h-4 w-4" /></Button></div></TableCell>
                    </TableRow>
                  ))
              }
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingId ? "Modifier le code promo" : "Nouveau code promo"}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Code *</Label>
              <Input value={form.code} onChange={field("code")} placeholder="Ex: WELCOME10" className="font-mono uppercase" disabled={!!editingId} />
              {!editingId && <p className="text-xs text-muted-foreground">Sera automatiquement mis en majuscules</p>}
            </div>
            <div className="grid gap-1.5"><Label>Description</Label><Input value={form.description} onChange={field("description")} placeholder="Ex: -10% sur votre première commande" /></div>
            <div className="grid gap-1.5">
              <Label>Type de réduction *</Label>
              <Select value={form.type} onValueChange={(v) => setForm((p) => ({ ...p, type: v as PromoType }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(PROMO_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent></Select>
            </div>
            {form.type !== "free_delivery" && (
              <div className="grid gap-1.5">
                <Label>{form.type === "percentage" ? "Pourcentage (0-100)" : "Montant (MAD)"} *</Label>
                <Input type="number" min="0" max={form.type === "percentage" ? "100" : undefined} value={form.value} onChange={field("value")} />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>Commande min. (MAD)</Label><Input type="number" min="0" value={form.minOrderAmount} onChange={field("minOrderAmount")} /></div>
              <div className="grid gap-1.5"><Label>Max utilisations / user</Label><Input type="number" min="1" value={form.maxUsesPerUser} onChange={field("maxUsesPerUser")} /></div>
            </div>
            <div className="grid gap-1.5"><Label>Utilisations totales max (vide = illimité)</Label><Input type="number" min="1" value={form.maxUses} onChange={field("maxUses")} placeholder="Illimité" /></div>
            <div className="grid gap-1.5"><Label>Date d'expiration (vide = aucune)</Label><Input type="date" value={form.expiresAt} onChange={field("expiresAt")} /></div>
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3"><Switch checked={form.firstOrderOnly} onCheckedChange={(v) => setForm((p) => ({ ...p, firstOrderOnly: v }))} /><Label>Réservé à la 1ère commande</Label></div>
              <div className="flex items-center gap-3"><Switch checked={form.isActive} onCheckedChange={(v) => setForm((p) => ({ ...p, isActive: v }))} /><Label>Actif</Label></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Annuler</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function Promotions() {
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <Tags className="h-7 w-7 text-primary" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Promotions</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Publicités et codes promo visibles dans l'application</p>
        </div>
      </div>

      <Tabs defaultValue="codes">
        <TabsList>
          <TabsTrigger value="codes" className="flex items-center gap-2">
            <Ticket className="h-4 w-4" />Codes Promo
          </TabsTrigger>
          <TabsTrigger value="ads" className="flex items-center gap-2">
            <Tags className="h-4 w-4" />Publicités
          </TabsTrigger>
        </TabsList>

        <TabsContent value="codes" className="mt-4">
          <PromoCodesSection />
        </TabsContent>

        <TabsContent value="ads" className="mt-4">
          <AdsSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}
