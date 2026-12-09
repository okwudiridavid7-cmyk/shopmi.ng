"use client";

import { FormEvent, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { TeamMemberPublic } from "@vendors/shared-types";
import {
  Earth,
  Landmark,
  Mail,
  Phone,
  Settings,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState, QueryErrorState } from "@/components/empty-state";
import { SkeletonLines } from "@/components/skeleton";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { InputWithIcon } from "@/components/ui/input-with-icon";
import { Select } from "@/components/ui/select";
import { TextLink } from "@/components/ui/text-link";
import { CountryStateSelect } from "@/components/country-state-select";
import { apiFetch } from "@/lib/api";
import { useSellerShop, useSellerTeam } from "@/hooks/use-seller";
import { SellerDomainLink } from "@/components/domain/seller-domain-link";
import { useToast } from "@/components/ui/toast";
import { PayoutAccountCard } from "@/components/payout-account-card";
import { cn } from "@/lib/utils";

type SectionId = "shop" | "payouts" | "team" | "domain";

const SECTIONS: {
  id: SectionId;
  label: string;
  icon: LucideIcon;
  title: string;
  description: string;
}[] = [
  {
    id: "shop",
    label: "Shop details",
    icon: Store,
    title: "Shop details",
    description: "How your shop appears to buyers on your storefront and receipts.",
  },
  {
    id: "payouts",
    label: "Payouts",
    icon: Landmark,
    title: "Payouts",
    description: "The bank account your earnings are paid into.",
  },
  {
    id: "team",
    label: "Team",
    icon: Users,
    title: "Team",
    description: "Invite people to help run your shop and choose what they can do.",
  },
  {
    id: "domain",
    label: "Domain",
    icon: Earth,
    title: "Domain",
    description: "Use your own web address for your storefront.",
  },
];

function isSectionId(v: string): v is SectionId {
  return SECTIONS.some((s) => s.id === v);
}

function initials(label: string) {
  const parts = label.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** Sub-section of a settings panel: small heading over its fields. */
function FieldGroup({
  title,
  description,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-5", className)}>
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description ? (
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export default function SellerSettingsPage() {
  const shopQ = useSellerShop();
  const teamQ = useSellerTeam();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [address, setAddress] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [shopErr, setShopErr] = useState<string | null>(null);
  const [shopBusy, setShopBusy] = useState(false);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"manager" | "staff">("staff");
  const [teamErr, setTeamErr] = useState<string | null>(null);

  // Active section follows the URL hash so existing links (#shop, #payouts, #team) keep working.
  const [section, setSection] = useState<SectionId>("shop");
  useEffect(() => {
    const sync = () => {
      const h = window.location.hash.slice(1);
      if (isSectionId(h)) setSection(h);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  function openSection(id: SectionId) {
    setSection(id);
    window.history.replaceState(null, "", `#${id}`);
  }

  function resetShopForm() {
    const d = shopQ.data;
    if (!d) return;
    setName(d.name);
    setDescription(d.description ?? "");
    setLocation(d.location ?? "");
    setCountryCode(d.countryCode ?? "");
    setStateCode(d.stateCode ?? "");
    setAddress(d.address ?? "");
    setContactEmail(d.contactEmail ?? d.email ?? "");
    setContactPhone(d.contactPhone ?? d.phone ?? "");
    setShopErr(null);
  }

  useEffect(() => {
    resetShopForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopQ.data]);

  async function saveShop(e: FormEvent) {
    e.preventDefault();
    setShopBusy(true);
    setShopErr(null);
    try {
      await apiFetch("/api/seller/shop", {
        method: "PATCH",
        body: JSON.stringify({
          name,
          location: location || null,
          countryCode: countryCode || null,
          stateCode: stateCode || null,
          address: address || null,
          description: description || null,
          contactEmail: contactEmail || null,
          contactPhone: contactPhone || null,
          email: contactEmail || null,
          phone: contactPhone || null,
        }),
      });
      await qc.invalidateQueries({ queryKey: ["seller", "shop"] });
      toast({ title: "Shop details saved", tone: "success" });
    } catch (err) {
      setShopErr(err instanceof Error ? err.message : "Save failed");
    } finally {
      setShopBusy(false);
    }
  }

  async function invite(e: FormEvent) {
    e.preventDefault();
    setTeamErr(null);
    try {
      await apiFetch("/api/seller/team/invite", {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      toast({
        title: "Invite sent",
        description: `We emailed ${inviteEmail} a link to join your shop.`,
        tone: "success",
      });
      setInviteEmail("");
      await qc.invalidateQueries({ queryKey: ["seller", "team"] });
    } catch (err) {
      setTeamErr(err instanceof Error ? err.message : "Invite failed");
    }
  }

  async function cancelInvite(id: string) {
    try {
      await apiFetch(`/api/seller/team/invites/${id}`, { method: "DELETE" });
      await qc.invalidateQueries({ queryKey: ["seller", "team"] });
      toast({ title: "Invite cancelled", tone: "success" });
    } catch (err) {
      toast({
        title: "Couldn't cancel the invite",
        description: err instanceof Error ? err.message : undefined,
        tone: "danger",
      });
    }
  }

  async function removeMember(id: string) {
    try {
      await apiFetch(`/api/seller/team/${id}`, { method: "DELETE" });
      await qc.invalidateQueries({ queryKey: ["seller", "team"] });
      toast({ title: "Team member removed", tone: "success" });
    } catch (err) {
      toast({
        title: "Couldn't remove team member",
        description: err instanceof Error ? err.message : undefined,
        tone: "danger",
      });
    }
  }

  if (shopQ.isLoading && !shopQ.data) {
    return <SkeletonLines count={5} />;
  }

  if (shopQ.error && !shopQ.data) {
    return (
      <QueryErrorState
        error={shopQ.error}
        onRetry={() => {
          void shopQ.refetch();
        }}
      />
    );
  }

  const members: TeamMemberPublic[] = teamQ.data?.members ?? [];
  const invites = teamQ.data?.invites ?? [];
  const isOwner = shopQ.data?.viewerRole === "owner";

  async function changeRole(id: string, role: "manager" | "staff") {
    try {
      await apiFetch(`/api/seller/team/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      await qc.invalidateQueries({ queryKey: ["seller", "team"] });
      toast({ title: "Role updated", tone: "success" });
    } catch (err) {
      toast({
        title: "Couldn't update role",
        description: err instanceof Error ? err.message : undefined,
        tone: "danger",
      });
    }
  }

  const active = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your shop details, payouts, team and domain."
        icon={Settings}
        actions={
          section === "shop" ? (
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={resetShopForm}
                disabled={shopBusy}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="shop-form"
                variant="primary"
                size="lg"
                disabled={shopBusy}
              >
                {shopBusy ? "Saving…" : "Save changes"}
              </Button>
            </div>
          ) : null
        }
      />

      <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6 lg:flex-row">
        <nav
          aria-label="Settings sections"
          className="-mx-1 flex shrink-0 gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:w-52 lg:flex-col lg:overflow-visible lg:border-r lg:border-border lg:px-0 lg:pb-0 lg:pr-6"
        >
          {SECTIONS.map(({ id, label, icon: Icon }) => {
            const on = id === section;
            return (
              <a
                key={id}
                href={`#${id}`}
                aria-current={on ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  openSection(id);
                }}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition",
                  on
                    ? "bg-accent-soft font-semibold text-accent-strong dark:text-accent-on-dark"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </a>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1 space-y-6">
          <div className="border-b border-border pb-5">
            <h2 className="text-xl font-bold tracking-tight text-foreground">{active.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{active.description}</p>
          </div>

          {section === "shop" && (
            <form id="shop-form" onSubmit={saveShop} className="space-y-8">
              <FieldGroup title="Brand">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Label>
                    <span>Shop name</span>
                    <InputWithIcon
                      icon={<Store />}
                      required
                      placeholder="e.g. Lagos Loom"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </Label>
                  <Label>
                    <span>Contact email</span>
                    <InputWithIcon
                      icon={<Mail />}
                      type="email"
                      placeholder="orders@yourshop.com"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                    />
                  </Label>
                  <Label>
                    <span>Contact phone</span>
                    <InputWithIcon
                      icon={<Phone />}
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="+234 xxx xxx xxxx"
                    />
                  </Label>
                  <Label className="sm:col-span-2">
                    <span>Description</span>
                    <Textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="What you sell…"
                    />
                  </Label>
                </div>
                {shopQ.data && (
                  <p className="text-xs text-muted-foreground">
                    Shop link:{" "}
                    <TextLink href={`/shops/${shopQ.data.slug}`}>
                      /shops/{shopQ.data.slug}
                    </TextLink>
                  </p>
                )}
              </FieldGroup>

              <FieldGroup title="Address" className="border-t border-border pt-6">
                <CountryStateSelect
                  idPrefix="settings-geo"
                  countryCode={countryCode}
                  stateCode={stateCode}
                  className="grid gap-5 sm:grid-cols-2"
                  onChange={(v) => {
                    setCountryCode(v.countryCode);
                    setStateCode(v.stateCode);
                    setLocation(v.label);
                  }}
                />
                <Label>
                  <span>Street address</span>
                  <Textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, city…"
                  />
                </Label>
              </FieldGroup>

              {shopErr && (
                <p className="text-sm text-red-700 dark:text-red-400" role="alert">
                  {shopErr}
                </p>
              )}
            </form>
          )}

          {section === "payouts" &&
            (shopQ.data ? <PayoutAccountCard shop={shopQ.data} /> : null)}

          {section === "team" && (
            <div className="space-y-8">
              {isOwner ? (
                <FieldGroup
                  title="Invite admin"
                  description="They must sign up (or already have an account) with this exact email address to accept the invite."
                >
                  <form
                    onSubmit={invite}
                    className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem_auto] sm:items-end"
                  >
                    <Label>
                      <span>Email</span>
                      <InputWithIcon
                        icon={<Mail />}
                        type="email"
                        required
                        placeholder="teammate@example.com"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                      />
                    </Label>
                    <Label>
                      <span>Role</span>
                      <Select
                        icon={<Users />}
                        value={inviteRole}
                        onChange={(e) =>
                          setInviteRole(e.target.value as "manager" | "staff")
                        }
                      >
                        <option value="staff">Staff</option>
                        <option value="manager">Manager</option>
                      </Select>
                    </Label>
                    <Button type="submit" variant="primary" size="lg" className="h-12">
                      Send invite
                    </Button>
                  </form>
                  {teamErr && (
                    <p className="text-sm text-red-700 dark:text-red-400" role="alert">
                      {teamErr}
                    </p>
                  )}
                </FieldGroup>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Only the shop owner can invite teammates or change roles.
                </p>
              )}

              <FieldGroup
                title="Team admins"
                className={isOwner ? "border-t border-border pt-6" : ""}
              >
                {teamQ.isLoading ? (
                  <SkeletonLines count={2} />
                ) : members.length === 0 && invites.length === 0 ? (
                  <EmptyState kind="users" title="No team members" />
                ) : (
                  <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                    <li
                      aria-hidden
                      className="hidden grid-cols-[minmax(0,1fr)_9rem_6rem_7rem] gap-4 bg-muted/40 px-4 py-2.5 text-xs font-medium text-muted-foreground sm:grid"
                    >
                      <span>Name</span>
                      <span>Role</span>
                      <span>Status</span>
                      <span className="text-right">Action</span>
                    </li>
                    {members.map((m) => {
                      const display = m.user.name || m.user.email;
                      const canEdit = isOwner && m.role !== "owner";
                      return (
                        <li
                          key={m.id}
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_9rem_6rem_7rem]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-strong dark:text-accent-on-dark">
                              {initials(display)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-foreground">{display}</p>
                              {m.user.email !== display ? (
                                <p className="truncate text-xs text-muted-foreground">
                                  {m.user.email}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <div className="col-start-1 sm:col-start-auto">
                            {canEdit ? (
                              <Select
                                aria-label={`Role for ${display}`}
                                value={m.role}
                                className="h-10 py-2"
                                onChange={(e) =>
                                  void changeRole(
                                    m.id,
                                    e.target.value as "manager" | "staff"
                                  )
                                }
                              >
                                <option value="staff">Staff</option>
                                <option value="manager">Manager</option>
                              </Select>
                            ) : (
                              <span className="capitalize text-foreground">{m.role}</span>
                            )}
                          </div>
                          <span className="hidden sm:block">
                            <span className="inline-flex rounded-full bg-success-muted px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                              Active
                            </span>
                          </span>
                          <div className="col-start-2 row-start-1 text-right sm:col-start-auto sm:row-start-auto">
                            {canEdit ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-700 dark:text-red-400"
                                onClick={() => void removeMember(m.id)}
                              >
                                Remove
                              </Button>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                    {invites.map((i) => (
                      <li
                        key={i.id}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_9rem_6rem_7rem]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                            {initials(i.email)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">{i.email}</p>
                            <p className="text-xs text-muted-foreground">
                              Invite expires {new Date(i.expiresAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <span className="col-start-1 capitalize text-foreground sm:col-start-auto">
                          {i.role}
                        </span>
                        <span className="hidden sm:block">
                          <span className="inline-flex rounded-full bg-warning-muted px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                            Pending
                          </span>
                        </span>
                        <div className="col-start-2 row-start-1 text-right sm:col-start-auto sm:row-start-auto">
                          {isOwner ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void cancelInvite(i.id)}
                            >
                              Cancel invite
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </FieldGroup>
            </div>
          )}

          {section === "domain" && <SellerDomainLink />}
        </div>
      </div>
    </div>
  );
}
