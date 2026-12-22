"use client";

import { useEffect, useState } from "react";
import { Eye, Inbox, LoaderCircle, Mail, Phone, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { WhatsAppIcon } from "@/components/layout/brand-icons";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { apiFetch } from "@/lib/http";
import { telLink, whatsappLink } from "@/lib/site";
import { formatDateTime } from "@/lib/utils";
import type { EnquiryDTO } from "@/types";

export function AdminEnquiriesManager() {
  const [items, setItems] = useState<EnquiryDTO[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<EnquiryDTO | null>(null);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<EnquiryDTO["status"]>("pending");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const sp = new URLSearchParams({ limit: "60" });
    if (search.trim()) sp.set("q", search.trim());
    if (statusFilter) sp.set("status", statusFilter);
    apiFetch<EnquiryDTO[]>(`/api/admin/enquiries?${sp.toString()}`).then((res) => {
      if (!active) return;
      if (res.success) setItems(res.data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [search, statusFilter]);

  function openDetail(item: EnquiryDTO) {
    setActive(item);
    setNotes(item.adminNotes ?? "");
    setStatus(item.status);
  }

  async function saveUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!active) return;
    setSaving(true);
    const res = await apiFetch<EnquiryDTO>(`/api/admin/enquiries/${active._id}`, {
      method: "PATCH",
      json: { status, adminNotes: notes },
    });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.map((i) => (i._id === active._id ? res.data : i)));
    setActive(null);
    toast.success("Enquiry updated");
  }

  async function quickStatus(id: string, next: EnquiryDTO["status"]) {
    const res = await apiFetch<EnquiryDTO>(`/api/admin/enquiries/${id}`, {
      method: "PATCH",
      json: { status: next },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.map((i) => (i._id === id ? res.data : i)));
    toast.success(`Marked as ${next}`);
  }

  async function deleteEnquiry(id: string) {
    const res = await apiFetch(`/api/admin/enquiries/${id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.filter((i) => i._id !== id));
    toast.success("Enquiry deleted");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Enquiry Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Follow up on contact and course enquiries, update status, and keep internal notes.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-12">
          <div className="relative sm:col-span-8">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone, email, or subject…"
              className="pl-10"
            />
          </div>
          <div className="sm:col-span-4">
            <NativeSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="contacted">Contacted</option>
              <option value="resolved">Resolved</option>
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center p-12 text-sm text-muted-foreground">
            <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading enquiries…
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Inbox />}
          title="No enquiries match"
          description="Enquiries submitted through the contact and course pages appear here."
        />
      ) : (
        <div className="grid gap-3">
          {items.map((item) => (
            <Card key={item._id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading text-base font-bold text-navy-900">{item.fullName}</h2>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.phone}
                    {item.email ? ` · ${item.email}` : ""}
                    {item.courseInterested ? ` · ${item.courseInterested}` : ""}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-700">{item.message}</p>
                  <p className="mt-1.5 text-xs text-slate-400">{formatDateTime(item.createdAt)}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-end lg:self-center">
                  {item.status !== "contacted" && (
                    <Button variant="outline" size="sm" onClick={() => quickStatus(item._id, "contacted")}>
                      Mark Contacted
                    </Button>
                  )}
                  {item.status !== "resolved" && (
                    <Button variant="outline" size="sm" onClick={() => quickStatus(item._id, "resolved")}>
                      Resolve
                    </Button>
                  )}
                  <Button variant="default" size="sm" onClick={() => openDetail(item)}>
                    <Eye /> View
                  </Button>
                  <ConfirmDialog
                    title="Delete enquiry?"
                    description={`Delete the enquiry from ${item.fullName}? This cannot be undone.`}
                    onConfirm={() => deleteEnquiry(item._id)}
                    trigger={
                      <Button variant="ghost" size="icon-sm" aria-label="Delete enquiry">
                        <Trash2 className="size-4 text-red-600" />
                      </Button>
                    }
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={active !== null} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{active?.fullName}</DialogTitle>
            <DialogDescription>
              Submitted {active ? formatDateTime(active.createdAt) : ""}
              {active?.courseInterested ? ` · ${active.courseInterested}` : ""}
            </DialogDescription>
          </DialogHeader>

          {active && (
            <form onSubmit={saveUpdate} className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <a href={telLink(active.phone)}>
                    <Phone /> {active.phone}
                  </a>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a
                    href={whatsappLink(
                      `91${active.phone}`,
                      `Hello ${active.fullName}, thank you for enquiring at OM SAI INSTITUTE OF IT & MANAGEMENT.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <WhatsAppIcon className="size-4 text-[#25D366]" /> WhatsApp
                  </a>
                </Button>
                {active.email && (
                  <Button asChild variant="outline" size="sm">
                    <a href={`mailto:${active.email}`}>
                      <Mail /> {active.email}
                    </a>
                  </Button>
                )}
              </div>

              <div className="rounded-xl border bg-surface p-4 text-sm">
                {active.subject && <p className="font-semibold text-navy-900">{active.subject}</p>}
                <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-700">{active.message}</p>
              </div>

              <Field label="Status" htmlFor="enq-status">
                <NativeSelect
                  id="enq-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EnquiryDTO["status"])}
                >
                  <option value="pending">Pending</option>
                  <option value="contacted">Contacted</option>
                  <option value="resolved">Resolved</option>
                </NativeSelect>
              </Field>

              <Field label="Internal Admin Notes" htmlFor="enq-notes">
                <Textarea
                  id="enq-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Record call follow-up details…"
                />
              </Field>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setActive(null)}>
                  Close
                </Button>
                <Button type="submit" variant="accent" disabled={saving}>
                  {saving && <LoaderCircle className="animate-spin" />}
                  Save Changes
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
