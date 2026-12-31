import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle, XCircle, ArrowLeft, Download, Shield, Trash2, Users, CreditCard, CalendarIcon, FlaskConical, ChevronDown, KeyRound, Search, Pencil, UserCheck, UserX, Crown, Building, LayoutGrid, FileText, Copy, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { getSportProfile } from "@/config/sportProfiles";
import { formatGrade, gradeLabelFor, gradeOptions, gradeOptionLabel, isTkdBeltSystem } from "@/lib/sportGrade";
import { format } from "date-fns";
import { COUNTRIES } from "@/data/countries";
import { sendPasswordResetEmail } from "@/lib/adminUserActions";
import { PHONE_CODES } from "@/data/phoneCodes";
import { AnnouncementEditor } from "@/components/admin/AnnouncementEditor";
import { SuperadminToggle } from "@/components/admin/SuperadminToggle";
import { sessionsPerWeekLabel, startDateLabel } from "@/lib/sportTerms";
import { DisciplinePicker } from "@/components/DisciplinePicker";
import { disciplineFieldLabel, disciplineLabel, disciplineToSave, hasDisciplinePicker } from "@/lib/sportDiscipline";

const DELETED_USER_ID = "00000000-0000-0000-0000-0000deadbeef";

interface UserPlan {
  id: string;
  name: string;
  plan_data: any;
  created_at: string;
}

interface PendingUser {
  user_id: string;
  display_name: string;
  created_at: string;
  is_approved: boolean;
  age: number | null;
  weight_kg: number | null;
  belt_level: string;
  experience_years: number | null;
  goals: string[] | null;
  sessions_per_week: number;
  payment_status: string;
  payment_date: string | null;
  is_demo: boolean;
  demo_full_access?: boolean;
  demo_expires_at?: string | null;
  club_id?: string | null;
  club_name?: string | null;
  email?: string;
  plans?: UserPlan[];
  isCoach?: boolean;
  coachId?: string | null;
  coachName?: string;
  discipline?: string;
  country?: string | null;
  current_injury?: string | null;
  last_seen_at?: string | null;
  birth_date?: string | null;
  sport_start_date?: string | null;
  phone?: string | null;
  phone_country_code?: string | null;
  athlete_code?: string | null;
  sport?: string | null;
}

export default function AdminApproval() {
  const [users, setUsers] = useState<PendingUser[]>([]);
  const [coaches, setCoaches] = useState<{ user_id: string; display_name: string }[]>([]);
  const [clubs, setClubs] = useState<{ id: string; name: string; max_athletes: number; sport?: string; license_active?: boolean }[]>([]);
  const [licenseFilter, setLicenseFilter] = useState<"active" | "inactive" | "all">("all");
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [staleWarning, setStaleWarning] = useState(false);
  const [reassigning, setReassigning] = useState<string | null>(null);
  const [downloadingPlan, setDownloadingPlan] = useState<string | null>(null);
  const [deletingUser, setDeletingUser] = useState<string | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<string | null>(null);
  const [resettingPassword, setResettingPassword] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "approved" | "paid" | "demo" | "coach">("all");
  const [clubScope, setClubScope] = useState<string>(() => {
    if (typeof window === "undefined") return "all";
    return localStorage.getItem("admin.approval.clubScope") || "all";
  });
  const [expandedClubs, setExpandedClubs] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try {
      return JSON.parse(localStorage.getItem("admin.approval.expandedClubs") || "{}");
    } catch {
      return {};
    }
  });

  const toggleClubExpanded = (clubName: string, open: boolean) => {
    setExpandedClubs(prev => {
      const next = { ...prev, [clubName]: open };
      if (typeof window !== "undefined") {
        localStorage.setItem("admin.approval.expandedClubs", JSON.stringify(next));
      }
      return next;
    });
  };
  
  const [editingUser, setEditingUser] = useState<PendingUser | null>(null);
  const [editForm, setEditForm] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, locale } = useLanguage();

  useEffect(() => {
    checkAdminAndLoad();
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("admin.approval.clubScope", clubScope);
    }
  }, [clubScope]);

  const checkAdminAndLoad = async () => {
    setLoadError(null);
    // Always refresh before privileged reads. A cached session can still exist
    // while its access token is no longer suitable for a protected query.
    const { error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) {
      setLoadError(refreshError.message);
      setLoading(false);
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { navigate("/auth"); return; }
    const { data: adminCheck } = await supabase.rpc("is_admin", { _user_id: user.id });
    if (!adminCheck) { navigate("/dashboard"); return; }
    setIsAdmin(true);
    await loadUsers();
  };

  const loadUsers = async () => {
    setLoadError(null);
    setStaleWarning(false);
    const [profilesRes, emailsRes, plansRes, rolesRes, coachAthletesRes, clubsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("user_id, display_name, created_at, is_approved, age, weight_kg, belt_level, experience_years, goals, sessions_per_week, payment_status, payment_date, is_demo, demo_full_access, demo_expires_at, club_id, discipline, country, current_injury, last_seen_at, birth_date, sport_start_date, phone, phone_country_code, athlete_code, pending_coach_id")
        .or("is_parent.is.null,is_parent.eq.false")
        .order("created_at", { ascending: false }),
      supabase.functions.invoke("get-admin-users"),
      supabase
        .from("training_plans")
        .select("id, name, plan_data, created_at, user_id, is_active")
        .order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("coach_athletes").select("coach_id, athlete_id"),
      supabase.from("clubs" as any).select("id, name, max_athletes, sport, license_active").order("name"),
    ]);

    if (emailsRes.error) {
      setLoadError(emailsRes.error.message);
      setLoading(false);
      return;
    }

    // The protected function is the canonical admin source. Keep the direct
    // query as a compatibility fallback while older deployed functions update.
    const functionProfiles = Array.isArray(emailsRes.data?.profiles)
      ? emailsRes.data.profiles as PendingUser[]
      : null;
    if (!functionProfiles && profilesRes.error) {
      setLoadError(profilesRes.error.message);
      setLoading(false);
      return;
    }
    // Old deployed function (no `profiles` payload) + zero rows from the
    // RLS-scoped fallback = we cannot distinguish "empty" from "denied".
    // Surface it instead of silently rendering zeros.
    if (!functionProfiles && (profilesRes.data?.length ?? 0) === 0) {
      setStaleWarning(true);
    }
    const profiles = ((functionProfiles ?? profilesRes.data ?? []) as PendingUser[])
      .filter((p) => p.user_id !== DELETED_USER_ID);
    const emailMap: Record<string, string> = emailsRes.data?.emailMap || {};

    const plans = (plansRes.data || []) as (UserPlan & { user_id: string })[];
    const roles = (rolesRes.data || []) as { user_id: string; role: string }[];
    const coachAthleteLinks = (coachAthletesRes.data || []) as { coach_id: string; athlete_id: string }[];
    const clubsList = ((clubsRes.data as unknown as { id: string; name: string; max_athletes: number; sport?: string; license_active?: boolean }[] | null) ?? []);
    setClubs(clubsList);
    const clubMap = new Map<string, string>(clubsList.map((club) => [club.id, club.name]));
    const clubSportMap = new Map<string, string>(clubsList.map((club) => [club.id, club.sport || "taekwondo"]));

    const coachSet = new Set(roles.filter(r => r.role === "coach").map(r => r.user_id));

    const athleteCoachMap: Record<string, string> = {};
    for (const link of coachAthleteLinks) {
      athleteCoachMap[link.athlete_id] = link.coach_id;
    }

    // Athletes who signed up via an invite link but are not approved yet have
    // no coach_athletes row. Fall back to the inviting coach on the profile so
    // the responsible coach is pre-selected in admin.
    const pendingCoachMap: Record<string, string> = {};
    for (const p of ((profilesRes.data ?? []) as any[])) {
      if (p?.pending_coach_id) pendingCoachMap[p.user_id] = p.pending_coach_id;
    }
    for (const p of (profiles as any[])) {
      if (p?.pending_coach_id) pendingCoachMap[p.user_id] = p.pending_coach_id;
    }

    const coachProfiles = profiles.filter(p => coachSet.has(p.user_id));
    setCoaches(coachProfiles.map(p => ({ user_id: p.user_id, display_name: p.display_name })));

    const plansByUser: Record<string, UserPlan[]> = {};
    for (const p of plans) {
      if (!plansByUser[p.user_id]) plansByUser[p.user_id] = [];
      plansByUser[p.user_id].push(p);
    }

    const profileNameMap: Record<string, string> = {};
    for (const p of profiles) profileNameMap[p.user_id] = p.display_name;

    setUsers(profiles.map(p => ({
      ...p,
      club_name: p.club_id ? clubMap.get(p.club_id) || "" : "",
      sport: p.club_id ? clubSportMap.get(p.club_id) || "taekwondo" : "taekwondo",
      email: emailMap[p.user_id] || "",
      plans: plansByUser[p.user_id] || [],
      isCoach: coachSet.has(p.user_id),
      coachId: athleteCoachMap[p.user_id] || pendingCoachMap[p.user_id] || null,
      coachName: (athleteCoachMap[p.user_id] || pendingCoachMap[p.user_id])
        ? (profileNameMap[athleteCoachMap[p.user_id] || pendingCoachMap[p.user_id]] || "")
        : undefined,
    })).sort((a, b) => (a.display_name || "").localeCompare(b.display_name || "")));
    setLoading(false);
  };

  const handleDownloadPlan = async (plan: UserPlan) => {
    setDownloadingPlan(plan.id);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const schedule = plan.plan_data?.weeklySchedule || [];
      const margin = 15;
      const pageW = 210 - margin * 2;
      let y = margin;
      const addPage = () => { doc.addPage(); y = margin; };
      const checkSpace = (needed: number) => { if (y + needed > 280) addPage(); };

      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.text(plan.name, margin, y);
      y += 8;
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(120);
      doc.text(`Generated ${new Date(plan.created_at).toLocaleDateString()}`, margin, y);
      y += 12;
      doc.setTextColor(0);

      for (const day of schedule) {
        checkSpace(30);
        doc.setFillColor(30, 35, 50);
        doc.roundedRect(margin, y, pageW, 10, 2, 2, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(255);
        doc.text(`${day.dayOfWeek} — ${day.label}`, margin + 4, y + 7);
        doc.setTextColor(0);
        y += 14;

        if (day.exercises?.length > 0) {
          for (let j = 0; j < day.exercises.length; j++) {
            const ex = day.exercises[j];
            checkSpace(20);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9);
            doc.text(`${j + 1}. ${ex.name || ""}`, margin + 2, y);
            doc.setFont("helvetica", "normal");
            doc.text(`${ex.sets}×${ex.reps}  Rest: ${ex.rest || "—"}`, margin + 90, y);
            y += 5;
            if (ex.coachingCue) {
              doc.setFontSize(8);
              doc.setTextColor(80);
              const lines = doc.splitTextToSize(`Coaching: ${ex.coachingCue}`, pageW - 12);
              doc.text(lines, margin + 6, y);
              y += lines.length * 3.5;
              doc.setTextColor(0);
            }
            y += 2;
          }
        }
        y += 4;
      }

      doc.save(`${plan.name.replace(/\s+/g, "_")}.pdf`);
      toast({ title: "PDF downloaded!" });
    } catch {
      toast({ title: "PDF export failed", variant: "destructive" });
    } finally {
      setDownloadingPlan(null);
    }
  };

  const approveUser = async (userId: string) => {
    const { data, error } = await supabase.rpc("admin_approve_with_invite" as any, { _athlete_id: userId });
    if (error || !(data as any)?.ok) {
      toast({ title: t("error"), description: error?.message || (data as any)?.error, variant: "destructive" });
    } else {
      toast({ title: t("userApproved") });
      loadUsers();
    }
  };

  const revokeUser = async (userId: string) => {
    const { error } = await supabase
      .from("profiles")
      .update({ is_approved: false } as any)
      .eq("user_id", userId);
    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: t("accessRevoked") });
      loadUsers();
    }
  };

  const toggleCoachRole = async (userId: string, isCurrentlyCoach: boolean) => {
    const { error } = await supabase.rpc("admin_set_coach_role" as any, {
      _user_id: userId,
      _enable: !isCurrentlyCoach,
    } as any);
    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: isCurrentlyCoach ? t("coachRoleRevoked") : t("coachRoleGranted") });
    }
    loadUsers();
  };


  const deleteUser = async (userId: string, displayName: string) => {
    if (userId === DELETED_USER_ID) return;
    if (!confirm(`Are you sure you want to permanently delete "${displayName || "this user"}"? This cannot be undone.`)) return;
    setDeletingUser(userId);
    try {
      const { data, error } = await supabase.functions.invoke("delete-user", {
        body: { user_id: userId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: "User deleted" });
      loadUsers();
    } catch (err: any) {
      toast({ title: t("error"), description: err.message, variant: "destructive" });
    } finally {
      setDeletingUser(null);
    }
  };

  const reassignAthlete = async (athleteId: string, newCoachId: string | null) => {
    setReassigning(athleteId);
    try {
      await supabase.from("coach_athletes").delete().eq("athlete_id", athleteId);
      if (newCoachId) {
        // club_id is required (NOT NULL). Use the athlete's primary club.
        const { data: athleteProfile } = await supabase
          .from("profiles")
          .select("club_id")
          .eq("user_id", athleteId)
          .maybeSingle();
        const clubId = (athleteProfile as any)?.club_id as string | null;
        if (!clubId) {
          throw new Error("Athlete has no club — set a primary club first.");
        }
        const { error } = await supabase.from("coach_athletes").insert({
          coach_id: newCoachId,
          athlete_id: athleteId,
          club_id: clubId,
        });
        if (error) throw error;
      }
      toast({ title: t("athleteReassigned") });
      await loadUsers();
    } catch (err: any) {
      toast({ title: t("error"), description: err.message, variant: "destructive" });
    } finally {
      setReassigning(null);
    }
  };

  const togglePayment = async (userId: string, currentStatus: string) => {
    const newStatus = currentStatus === "paid" ? "unpaid" : "paid";
    const updateData: any = { payment_status: newStatus };
    if (newStatus === "paid" && !users.find(u => u.user_id === userId)?.payment_date) {
      updateData.payment_date = new Date().toISOString().split("T")[0];
    }
    if (newStatus === "unpaid") {
      updateData.payment_date = null;
    }
    await supabase.from("profiles").update(updateData).eq("user_id", userId);
    toast({ title: newStatus === "paid" ? t("markedAsPaid") : t("markedAsUnpaid") });
    loadUsers();
  };

  const setPaymentDate = async (userId: string, date: Date | undefined) => {
    if (!date) return;
    await supabase.from("profiles").update({ payment_date: format(date, "yyyy-MM-dd"), payment_status: "paid" } as any).eq("user_id", userId);
    toast({ title: t("paymentDateUpdated") });
    loadUsers();
  };

  const toggleDemo = async (userId: string, currentlyDemo: boolean) => {
    await supabase.from("profiles").update({ is_demo: !currentlyDemo } as any).eq("user_id", userId);
    toast({ title: !currentlyDemo ? t("markedAsDemo") : t("demoRemoved") });
    loadUsers();
  };

  const toggleDemoFullAccess = async (userId: string, currentValue: boolean) => {
    await supabase.from("profiles").update({ demo_full_access: !currentValue } as any).eq("user_id", userId);
    toast({ title: !currentValue ? "Fuld demo-adgang aktiveret" : "Fuld demo-adgang deaktiveret" });
    loadUsers();
  };

  const setDemoExpiryDate = async (userId: string, date: Date | undefined) => {
    const value = date ? format(date, "yyyy-MM-dd") : null;
    const { error } = await supabase.from("profiles").update({ demo_expires_at: value } as any).eq("user_id", userId);
    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: value ? (t("demoExpiryUpdated") || "Demo expiry updated") : (t("demoExpiryCleared") || "Demo expiry cleared") });
      loadUsers();
    }
  };

  const calcAge = (birthDate: string): number | null => {
    if (!birthDate) return null;
    const today = new Date();
    const bd = new Date(birthDate);
    let age = today.getFullYear() - bd.getFullYear();
    const m = today.getMonth() - bd.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) age--;
    return age > 0 ? age : null;
  };

  const calcExperience = (startDate: string): number | null => {
    if (!startDate) return null;
    const today = new Date();
    const start = new Date(startDate);
    let years = today.getFullYear() - start.getFullYear();
    const m = today.getMonth() - start.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < start.getDate())) years--;
    return years >= 0 ? years : 0;
  };

  const openEditDialog = (u: PendingUser) => {
    setEditForm({
      display_name: u.display_name || "",
      age: u.age ?? "",
      weight_kg: u.weight_kg ?? "",
      belt_level: u.belt_level || (isTkdBeltSystem(u.sport) ? "white" : (getSportProfile(u.sport).grades[0] || "")),
      experience_years: u.experience_years ?? "",
      sessions_per_week: u.sessions_per_week || 3,
      discipline: u.discipline || "sparring",
      country: u.country || "",
      current_injury: u.current_injury || "",
      club_id: u.club_id || "",
      birth_date: u.birth_date || "",
      sport_start_date: u.sport_start_date || "",
      phone: u.phone || "",
      phone_country_code: u.phone_country_code || "+45",
    });
    setEditingUser(u);
  };

  const saveEditUser = async () => {
    if (!editingUser) return;
    setSaving(true);
    try {
      const adminDiscipline = disciplineToSave(editingUser.sport, editForm.discipline, editingUser.discipline, { includeLegacy: true });
      const updateData: any = {
        display_name: editForm.display_name,
        belt_level: editForm.belt_level,
        ...(adminDiscipline !== undefined ? { discipline: adminDiscipline } : {}),
        sessions_per_week: Number(editForm.sessions_per_week) || 3,
        age: editForm.birth_date ? calcAge(editForm.birth_date) : (editForm.age ? Number(editForm.age) : null),
        weight_kg: editForm.weight_kg ? Number(editForm.weight_kg) : null,
        experience_years: editForm.sport_start_date ? calcExperience(editForm.sport_start_date) : (editForm.experience_years ? Number(editForm.experience_years) : null),
        birth_date: editForm.birth_date || null,
        sport_start_date: editForm.sport_start_date || null,
        country: editForm.country || null,
        current_injury: editForm.current_injury || null,
        club_id: editForm.club_id || null,
        phone: editForm.phone?.trim() || null,
        phone_country_code: editForm.phone_country_code || "+45",
      };
      const { error } = await supabase.from("profiles").update(updateData).eq("user_id", editingUser.user_id);
      if (error) throw error;
      toast({ title: "User updated" });
      setEditingUser(null);
      loadUsers();
    } catch (err: any) {
      toast({ title: t("error"), description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) return null;

  // Stats
  const totalUsers = users.length;
  const pendingCount = users.filter(u => !u.is_approved).length;
  const paidCount = users.filter(u => u.payment_status === "paid").length;
  const demoCount = users.filter(u => u.is_demo).length;
  const coachCount = users.filter(u => u.isCoach).length;

  // Licence lookup — unlicensed clubs stay findable, they are the sales pipeline.
  const licenseByClub = new Map(clubs.map((c) => [c.id, c.license_active === true]));
  const matchesLicense = (clubId: string | null | undefined, mode: "active" | "inactive" | "all") => {
    if (mode === "all") return true;
    if (!clubId) return mode === "active";
    return licenseByClub.get(clubId) === (mode === "active");
  };
  const licensedUserCount = users.filter(u => matchesLicense(u.club_id, "active")).length;
  const unlicensedUserCount = users.filter(u => matchesLicense(u.club_id, "inactive")).length;

  // Filter & search
  const filteredUsers = users.filter(u => {
    if (!matchesLicense(u.club_id, licenseFilter)) return false;
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q || 
      (u.display_name || "").toLowerCase().includes(q) || 
      (u.email || "").toLowerCase().includes(q) ||
      (u.club_name || "").toLowerCase().includes(q);
    
    if (!matchesSearch) return false;

    // Club scope filter
    if (clubScope !== "all") {
      if (clubScope === "__none__") {
        if (u.club_id) return false;
      } else if (u.club_id !== clubScope) {
        return false;
      }
    }

    switch (filterStatus) {
      case "pending": return !u.is_approved;
      case "approved": return u.is_approved;
      case "paid": return u.payment_status === "paid";
      case "demo": return u.is_demo;
      case "coach": return u.isCoach;
      default: return true;
    }
  });

  const pending = filteredUsers.filter(u => !u.is_approved);
  const approved = filteredUsers.filter(u => u.is_approved);

  // Group by club for club sort mode
  const groupByClub = (list: PendingUser[]) => {
    const groups: { clubName: string; users: PendingUser[] }[] = [];
    const map = new Map<string, PendingUser[]>();
    for (const u of list) {
      const key = u.club_name || "No club";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(u);
    }
    for (const [clubName, users] of map) {
      groups.push({ clubName, users });
    }
    return groups.sort((a, b) => {
      if (a.clubName === "No club") return 1;
      if (b.clubName === "No club") return -1;
      return a.clubName.localeCompare(b.clubName);
    });
  };

  const UserCard = ({ u, actions, showRevoke }: { u: PendingUser; actions: React.ReactNode; showRevoke?: boolean }) => (
    <Collapsible>
      <div className="rounded-lg border border-border bg-card p-4 space-y-2">
        <div className="flex items-center justify-between">
          <CollapsibleTrigger className="flex items-center gap-2 cursor-pointer group flex-1 min-w-0">
            <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {(() => {
                  const isOnline = u.last_seen_at && (Date.now() - new Date(u.last_seen_at).getTime()) < 5 * 60 * 1000;
                  return (
                    <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${isOnline ? 'bg-green-500 shadow-[0_0_4px_rgba(34,197,94,0.6)]' : 'bg-muted-foreground/30'}`} title={isOnline ? 'Online' : u.last_seen_at ? `Last seen ${new Date(u.last_seen_at).toLocaleString()}` : 'Never'} />
                  );
                })()}
                <p className={`font-medium text-sm ${u.is_approved ? 'text-card-foreground' : 'text-yellow-400'}`}>{u.display_name || t("noName")}</p>
                {u.payment_status === "paid" && (
                  <Badge variant="default" className="text-[10px] h-5">
                    <CreditCard className="h-2.5 w-2.5 mr-0.5" /> {t("paid")}
                  </Badge>
                )}
                {u.is_demo && (
                  <Badge variant="secondary" className="text-[10px] h-5">
                    <FlaskConical className="h-2.5 w-2.5 mr-0.5" /> {t("demo")}
                  </Badge>
                )}
                {u.isCoach && (
                  <Badge variant="outline" className="text-[10px] h-5">
                    <Shield className="h-2.5 w-2.5 mr-0.5" /> {t("coach")}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                {u.email && <p className="text-xs text-muted-foreground text-left">{u.email}</p>}
                {u.club_name && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded-full">
                    <Building className="h-2.5 w-2.5" />
                    {u.club_name}
                  </span>
                )}
                {u.belt_level && <span className="text-[10px] text-muted-foreground">• {formatGrade(u.sport, u.belt_level, t)}</span>}
                {u.age && <span className="text-[10px] text-muted-foreground">• {u.age}y</span>}
                {(() => {
                  if (!u.last_seen_at) {
                    return <span className="text-[10px] text-muted-foreground">• Aldrig logget ind</span>;
                  }
                  const diffMs = Date.now() - new Date(u.last_seen_at).getTime();
                  const diffMin = Math.floor(diffMs / 60000);
                  if (diffMin < 5) return <span className="text-[10px] text-green-500">• Online nu</span>;
                  let label: string;
                  if (diffMin < 60) label = `${diffMin} min siden`;
                  else if (diffMin < 60 * 24) label = `${Math.floor(diffMin / 60)} t siden`;
                  else label = new Date(u.last_seen_at).toLocaleString("da-DK", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
                  return <span className="text-[10px] text-muted-foreground">• Sidst set: {label}</span>;
                })()}
              </div>

            </div>
          </CollapsibleTrigger>
          <div className="flex items-center gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(u)} aria-label={t("iconHintEdit")} title={t("iconHintEdit")}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            {actions}
          </div>
        </div>

        <CollapsibleContent className="space-y-2">
          <div className="flex flex-wrap gap-1.5 pt-1">
            {u.club_name && (
              <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                {t("club")}: {u.club_name}
              </span>
            )}
            {u.belt_level && (
              <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                {formatGrade(u.sport, u.belt_level, t)}
              </span>
            )}
            {u.age && (
              <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                {u.age}y
              </span>
            )}
            {u.weight_kg && (
              <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                {u.weight_kg}kg
              </span>
            )}
            {u.experience_years != null && u.experience_years > 0 && (
              <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                {u.experience_years}yr exp
              </span>
            )}
            <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
              {u.sessions_per_week}x {sessionsPerWeekLabel(u.sport, t, locale)}
            </span>
            {disciplineLabel(u.sport, u.discipline, t) && (
              <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                {disciplineLabel(u.sport, u.discipline, t)}
              </span>
            )}
            {u.country && (
              <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                {u.country}
              </span>
            )}
            {u.current_injury && (
              <span className="text-[10px] bg-destructive/10 text-destructive px-2 py-0.5 rounded-full">
                Injury: {u.current_injury}
              </span>
            )}
            {u.athlete_code && u.user_id !== DELETED_USER_ID && (
              <span
                className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full inline-flex items-center gap-1 cursor-pointer hover:bg-muted/80 font-mono"
                onClick={() => {
                  navigator.clipboard.writeText(u.athlete_code!);
                  toast({ title: t("athleteId") || "Athlete ID", description: u.athlete_code! });
                }}
                title={u.athlete_code}
              >
                {u.athlete_code}
                <Copy className="h-2.5 w-2.5" />
              </span>
            )}
          </div>
          {u.goals && u.goals.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {u.goals.map((g) => (
                <span key={g} className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                  {t(g) || g}
                </span>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {u.email ? (
              <span className="text-[11px] inline-flex items-center gap-1 bg-muted/60 text-card-foreground px-2 py-0.5 rounded-full">
                <a href={`mailto:${u.email}`} className="hover:underline">{u.email}</a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(u.email!);
                    toast({ title: "Email", description: u.email });
                  }}
                  className="opacity-70 hover:opacity-100"
                  aria-label="Copy email"
                >
                  <Copy className="h-2.5 w-2.5" />
                </button>
              </span>
            ) : (
              <span className="text-[10px] text-muted-foreground italic">Ingen email registreret</span>
            )}
            <p className="text-[10px] text-muted-foreground">
              Joined: {new Date(u.created_at).toLocaleDateString()}
            </p>
          </div>

          {/* Payment & Demo controls */}
          <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-border mt-2">
            <div className="flex items-center gap-2">
              <CreditCard className="h-3 w-3 text-muted-foreground" />
              <span className="text-[10px] text-muted-foreground">{t("paid")}</span>
              <Switch
                checked={u.payment_status === "paid"}
                onCheckedChange={() => togglePayment(u.user_id, u.payment_status)}
                className="scale-75"
              />
            </div>
            {u.payment_status === "paid" && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="h-6 text-[10px] gap-1">
                    <CalendarIcon className="h-3 w-3" />
                    {u.payment_date ? format(new Date(u.payment_date), "dd/MM/yyyy") : t("setDate")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={u.payment_date ? new Date(u.payment_date) : undefined}
                    onSelect={(date) => setPaymentDate(u.user_id, date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            )}
            <div className="flex items-center gap-2">
              <FlaskConical className="h-3 w-3 text-muted-foreground" />
              <span className="text-[10px] text-muted-foreground">{t("demo")}</span>
              <Switch
                checked={u.is_demo}
                onCheckedChange={() => toggleDemo(u.user_id, u.is_demo)}
                className="scale-75"
              />
            </div>
            {u.is_demo && (
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground">Fuld adgang</span>
                <Switch
                  checked={!!u.demo_full_access}
                  onCheckedChange={() => toggleDemoFullAccess(u.user_id, !!u.demo_full_access)}
                  className="scale-75"
                />
              </div>
            )}
            {u.is_demo && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="h-6 text-[10px] gap-1">
                    <CalendarIcon className="h-3 w-3" />
                    {u.demo_expires_at ? format(new Date(u.demo_expires_at), "dd/MM/yyyy") : (t("setDemoExpiry") || "Set expiry")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={u.demo_expires_at ? new Date(u.demo_expires_at) : undefined}
                    onSelect={(date) => setDemoExpiryDate(u.user_id, date)}
                    initialFocus
                    className="p-3 pointer-events-auto"
                  />
                  {u.demo_expires_at && (
                    <div className="p-2 border-t border-border">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full h-7 text-[10px] text-destructive"
                        onClick={() => setDemoExpiryDate(u.user_id, undefined)}
                      >
                        {t("clearDate") || "Clear date"}
                      </Button>
                    </div>
                  )}
                </PopoverContent>
              </Popover>
            )}
            {u.is_demo && !u.demo_full_access && (
              <span className="text-[10px] text-amber-500 font-medium">
                Kun træningsplanlægning
              </span>
            )}
            {u.is_demo && u.payment_status !== "paid" && !u.demo_expires_at && (
              <span className="text-[10px] text-destructive font-medium">
                {t("demoExpires14Days")}
              </span>
            )}
          </div>

          {u.plans && u.plans.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-border mt-2">
              <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">Plans ({u.plans.length})</p>
              <div className="flex flex-wrap gap-1.5">
                {u.plans.map((plan) => (
                  <div key={plan.id} className="flex items-center gap-0.5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={downloadingPlan === plan.id}
                      onClick={() => handleDownloadPlan(plan)}
                    >
                      {downloadingPlan === plan.id ? (
                        <Loader2 className="h-3 w-3 animate-spin mr-1" />
                      ) : (
                        <Download className="h-3 w-3 mr-1" />
                      )}
                      {plan.name}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                      disabled={deletingPlan === plan.id}
                      onClick={async () => {
                        if (!confirm(`Delete plan "${plan.name}"?`)) return;
                        setDeletingPlan(plan.id);
                        try {
                          await supabase.from("training_plans").delete().eq("id", plan.id);
                          toast({ title: "Plan deleted" });
                          loadUsers();
                        } catch {
                          toast({ title: "Failed to delete", variant: "destructive" });
                        } finally {
                          setDeletingPlan(null);
                        }
                      }}
                    >
                      {deletingPlan === plan.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* Coach assignment */}
          {!u.isCoach && (
            <div className="flex items-center gap-2 pt-1 border-t border-border mt-2 flex-wrap">
              <Users className="h-3 w-3 text-muted-foreground" />
              {u.coachName && (
                <span className="text-[10px] text-muted-foreground">
                  <span className="font-medium">{t("currentCoach") || "Træner"}:</span> {u.coachName}
                </span>
              )}
              <span className="text-[10px] text-muted-foreground">{t("assignToCoach")}:</span>
              <Select
                value={u.coachId || "none"}
                onValueChange={(val) => reassignAthlete(u.user_id, val === "none" ? null : val)}
                disabled={reassigning === u.user_id}
              >
                <SelectTrigger className="h-7 text-xs flex-1">
                  <SelectValue placeholder={t("selectCoach")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("noCoach")}</SelectItem>
                  {coaches.map((c) => (
                    <SelectItem key={c.user_id} value={c.user_id}>{c.display_name || t("noName")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {reassigning === u.user_id && <Loader2 className="h-3 w-3 animate-spin" />}
            </div>
          )}
          {/* Coach role toggle, reset password & delete */}
          <div className="flex items-center gap-2 pt-1 border-t border-border mt-2 flex-wrap">
            <Button
              variant={u.isCoach ? "destructive" : "outline"}
              size="sm"
              className="h-7 text-xs"
              onClick={() => toggleCoachRole(u.user_id, !!u.isCoach)}
            >
              <Shield className="h-3 w-3 mr-1" />
              {u.isCoach ? t("removeCoach") : t("makeCoach")}
            </Button>
            {u.email && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={resettingPassword === u.user_id}
                onClick={async () => {
                  setResettingPassword(u.user_id);
                  try {
                    await sendPasswordResetEmail(u.email!);
                    toast({ title: t("resetPasswordSent") || "Password reset email sent", description: u.email });
                  } catch (err: any) {
                    toast({ title: t("error"), description: err.message, variant: "destructive" });
                  } finally {
                    setResettingPassword(null);
                  }
                }}
              >
                {resettingPassword === u.user_id ? (
                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <KeyRound className="h-3 w-3 mr-1" />
                )}
                {t("resetPassword") || "Reset Password"}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={async () => {
                const current = u.email || "";
                const name = u.display_name || "brugeren";
                const message =
                  `Skift login-email for ${name}\n\n` +
                  `Nuværende email: ${current || "(ingen registreret)"}\n\n` +
                  `Skriv den nye email nedenfor og tryk OK.\n` +
                  `Brugeren skal herefter logge ind med den nye email.`;
                const next = window.prompt(message, current);
                if (!next) return;
                const trimmed = next.trim().toLowerCase();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
                  toast({ title: t("error"), description: "Ugyldig email", variant: "destructive" });
                  return;
                }
                if (trimmed === current.toLowerCase()) return;
                if (!window.confirm(`Bekræft skift af login-email for ${name}:\n\nFra: ${current || "(ingen)"}\nTil: ${trimmed}`)) return;
                try {
                  const { data, error } = await supabase.functions.invoke("admin-update-user-email", {
                    body: { user_id: u.user_id, new_email: trimmed },
                  });
                  if (error || (data as any)?.error) throw new Error(error?.message || (data as any)?.error);
                  toast({ title: "Email opdateret", description: `${current || "(ingen)"} → ${trimmed}` });
                  setUsers((prev) => prev.map((x) => x.user_id === u.user_id ? { ...x, email: trimmed } : x));
                } catch (err: any) {
                  toast({ title: t("error"), description: err.message, variant: "destructive" });
                }
              }}
            >
              <Pencil className="h-3 w-3 mr-1" /> Skift email

            </Button>
            {showRevoke && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-destructive"
                onClick={() => revokeUser(u.user_id)}
              >
                <XCircle className="h-3 w-3 mr-1" /> {t("revoke")}
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-destructive ml-auto"
              disabled={deletingUser === u.user_id}
              onClick={() => deleteUser(u.user_id, u.display_name)}
            >
              {deletingUser === u.user_id ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <><Trash2 className="h-3 w-3 mr-1" /> Delete</>
              )}
            </Button>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Top nav */}
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4 mr-1" /> {t("backToDashboard")}
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate("/coach")}>
            <Shield className="h-4 w-4 mr-1" /> {t("coachDashboard")}
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate("/admin/payments")}>
            <CreditCard className="h-4 w-4 mr-1" /> {t("adminPayments") || "Payments"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate("/admin/clubs")}>
            <Building className="h-4 w-4 mr-1" /> {t("clubManagement")}
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate("/admin/modules")}>
            <LayoutGrid className="h-4 w-4 mr-1" /> Module Access
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate("/admin/blog")}>
            <FileText className="h-4 w-4 mr-1" /> Blog
          </Button>
        </div>

        <SuperadminToggle />

        <h1 className="text-xl font-extrabold text-foreground">{t("userApproval")}</h1>

        {loadError && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive flex items-center justify-between gap-3">
            <span>Kunne ikke hente brugere: {loadError}</span>
            <Button size="sm" variant="outline" onClick={() => { setLoading(true); checkAdminAndLoad(); }}>
              Prøv igen
            </Button>
          </div>
        )}

        {!loadError && staleWarning && (
          <div className="rounded-xl border border-[#F5C84B]/50 bg-[#F5C84B]/10 p-3 text-sm text-[#F5C84B] flex items-center justify-between gap-3">
            <span>
              Kunne ikke bekræfte admin-adgang — appen er muligvis forældet.
              Opdatér appen til nyeste version, eller prøv igen.
            </span>
            <Button size="sm" variant="outline" onClick={() => { setLoading(true); checkAdminAndLoad(); }}>
              Prøv igen
            </Button>
          </div>
        )}

        {/* Landing announcement editor */}
        <AnnouncementEditor />

        {/* Stats overview */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Total", value: totalUsers, icon: Users, color: "text-[#F5C84B]" },
            { label: "Pending", value: pendingCount, icon: UserX, color: "text-[#F5C84B]" },
            { label: "Paid", value: paidCount, icon: CreditCard, color: "text-[#F5C84B]" },
            { label: "Demo", value: demoCount, icon: FlaskConical, color: "text-[#F5C84B]" },
            { label: "Coaches", value: coachCount, icon: Crown, color: "text-[#F5C84B]" },
          ].map(stat => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="rounded-xl border border-[#F5C84B]/30 bg-[#0a0a0a] p-3 text-center space-y-1 shadow-md">
                <Icon className={`h-4 w-4 mx-auto ${stat.color}`} />
                <p className="text-2xl font-bold text-[#F5C84B]">{stat.value}</p>
                <p className="text-[10px] text-[#F5C84B]/70 uppercase tracking-wider font-semibold">{stat.label}</p>
              </div>
            );
          })}
        </div>

        {/* Search & filter */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, or club..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={clubScope} onValueChange={setClubScope}>
            <SelectTrigger className="w-full sm:w-48">
              <Building className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
              <SelectValue placeholder={t("filterByClub")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("allClubs")}</SelectItem>
              <SelectItem value="__none__">— {t("noClub") || "No club"} —</SelectItem>
              {clubs.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={licenseFilter} onValueChange={(v) => setLicenseFilter(v as any)}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">{t("licenseFilterActive")} ({licensedUserCount})</SelectItem>
              <SelectItem value="inactive">{t("licenseFilterInactive")} ({unlicensedUserCount})</SelectItem>
              <SelectItem value="all">{t("licenseFilterAll")} ({users.length})</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as any)}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Users</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="demo">Demo</SelectItem>
              <SelectItem value="coach">Coaches</SelectItem>
            </SelectContent>
          </Select>
        </div>




        {/* Pending users */}
        {pending.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              {t("pendingUsers")} ({pending.length})
            </h2>
            <div className="space-y-3">
              {pending.map(u => (
                <UserCard key={u.user_id} u={u} actions={
                  <Button size="sm" onClick={() => approveUser(u.user_id)}>
                    <CheckCircle className="h-4 w-4 mr-1" /> {t("approve")}
                  </Button>
                } />
              ))}
            </div>
          </div>
        )}

        {pending.length === 0 && filterStatus !== "approved" && (
          <p className="text-sm text-muted-foreground">{t("noPendingUsers")}</p>
        )}

        {/* Approved users */}
        {approved.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              {t("approvedUsers")} ({approved.length})
            </h2>
            <div className="space-y-4">
              {groupByClub(approved).map(group => {
                const club = clubs.find(c => c.name === group.clubName);
                const isNoClub = group.clubName === "No club";
                const atCapacity = club ? group.users.length >= club.max_athletes : false;
                return (
                  <Collapsible
                    key={group.clubName}
                    open={expandedClubs[group.clubName] === true}
                    onOpenChange={(open) => toggleClubExpanded(group.clubName, open)}
                  >
                    <div className={`rounded-lg border p-4 ${isNoClub ? 'border-yellow-500/30 bg-yellow-500/5' : 'border-primary/20 bg-primary/5'}`}>
                      <CollapsibleTrigger className={`group flex items-center justify-between w-full mb-3 pb-2 border-b ${isNoClub ? 'border-yellow-500/20' : 'border-primary/10'}`}>
                        <h3 className={`text-sm font-bold flex items-center gap-2 ${isNoClub ? 'text-yellow-500' : 'text-primary'}`}>
                          <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200 group-data-[state=closed]:-rotate-90" />
                          <Building className="h-4 w-4" />
                          {group.clubName}
                        </h3>
                        <Badge variant={isNoClub ? "outline" : atCapacity ? "destructive" : "secondary"} className="text-[10px]">
                          {group.users.length}{club ? ` / ${club.max_athletes}` : ""} {t("athletes") || "athletes"}
                        </Badge>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <div className="space-y-3">
                          {group.users.map(u => (
                            <UserCard key={u.user_id} u={u} showRevoke actions={null} />
                          ))}
                        </div>
                      </CollapsibleContent>
                    </div>
                  </Collapsible>
                );
              })}
            </div>
          </div>
        )}

        {filteredUsers.length === 0 && (
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground">No users match your search.</p>
          </div>
        )}
      </div>

      {/* Edit User Dialog */}
      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-4 w-4" /> Edit User: {editingUser?.display_name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Display Name</Label>
              <Input value={editForm.display_name || ""} onChange={(e) => setEditForm(f => ({ ...f, display_name: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>{t("phoneNumber") || "Phone number"}</Label>
              <div className="flex gap-2">
                <select
                  aria-label={t("phoneCountryCode") || "Country code"}
                  value={editForm.phone_country_code || "+45"}
                  onChange={(e) => setEditForm(f => ({ ...f, phone_country_code: e.target.value }))}
                  className="h-10 w-28 flex-shrink-0 rounded-md border border-input bg-background px-2 text-sm"
                >
                  {PHONE_CODES.map(({ code, flag, country }) => (
                    <option key={code + country} value={code}>{flag} {code}</option>
                  ))}
                </select>
                <Input
                  type="tel"
                  inputMode="tel"
                  value={editForm.phone || ""}
                  onChange={(e) => setEditForm(f => ({ ...f, phone: e.target.value.replace(/[^0-9\s\-\+\(\)]/g, "") }))}
                  placeholder="12 34 56 78"
                  className="flex-1"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 items-start gap-3">
              <div className="space-y-2">
                <Label>{t("birthDate") || "Date of birth"}</Label>
                <Input
                  type="date"
                  value={editForm.birth_date || ""}
                  onChange={(e) => setEditForm(f => ({ ...f, birth_date: e.target.value }))}
                  max={new Date().toISOString().split("T")[0]}
                />
                <p className="text-xs text-muted-foreground">{t("birthDateHint") || "Used to calculate age automatically"}</p>
                {editForm.birth_date && calcAge(editForm.birth_date) !== null && (
                  <p className="text-xs text-muted-foreground">
                    {t("profileAge") || "Age"}: <span className="font-semibold text-foreground">{calcAge(editForm.birth_date)} {t("years") || "years"}</span>
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>{t("weightKg") || "Weight (kg)"}</Label>
                <Input type="number" inputMode="decimal" value={editForm.weight_kg || ""} onChange={(e) => setEditForm(f => ({ ...f, weight_kg: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 items-start gap-3">
              <div className="space-y-2">
                <Label>{gradeLabelFor(editingUser?.sport, t, locale) || t("beltLevel")}</Label>
                <Select value={editForm.belt_level || (isTkdBeltSystem(editingUser?.sport) ? "white" : "")} onValueChange={(v) => setEditForm(f => ({ ...f, belt_level: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {gradeOptions(editingUser?.sport).map(b => (
                      <SelectItem key={b} value={b}>{gradeOptionLabel(editingUser?.sport, b, t)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{startDateLabel(editingUser?.sport, t, locale)}</Label>
                <Input
                  type="date"
                  value={editForm.sport_start_date || ""}
                  onChange={(e) => setEditForm(f => ({ ...f, sport_start_date: e.target.value }))}
                  max={new Date().toISOString().split("T")[0]}
                />
                <p className="text-xs text-muted-foreground">{t("tkdStartDateHint") || "Used to calculate experience automatically"}</p>
                {editForm.sport_start_date && calcExperience(editForm.sport_start_date) !== null && (
                  <p className="text-xs text-muted-foreground">
                    {t("profileExperience") || "Experience"}: <span className="font-semibold text-foreground">{calcExperience(editForm.sport_start_date)} {t("years") || "years"}</span>
                  </p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Sessions/week</Label>
                <Input type="number" inputMode="numeric" value={editForm.sessions_per_week || 3} onChange={(e) => setEditForm(f => ({ ...f, sessions_per_week: e.target.value }))} />
              </div>
              {hasDisciplinePicker(editingUser?.sport) && (
                <div className="space-y-2">
                  <Label>{disciplineFieldLabel(editingUser?.sport, t)}</Label>
                  <DisciplinePicker
                    sport={editingUser?.sport}
                    value={editForm.discipline}
                    onChange={(v) => setEditForm(f => ({ ...f, discipline: v }))}
                    includeLegacy
                    ariaLabel={disciplineFieldLabel(editingUser?.sport, t)}
                  />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label>Country</Label>
              <Select value={editForm.country || "none"} onValueChange={(v) => setEditForm(f => ({ ...f, country: v === "none" ? "" : v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No country</SelectItem>
                  {COUNTRIES.map(c => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Current Injury</Label>
              <Input value={editForm.current_injury || ""} onChange={(e) => setEditForm(f => ({ ...f, current_injury: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Club</Label>
              <Select value={editForm.club_id || "none"} onValueChange={(v) => setEditForm(f => ({ ...f, club_id: v === "none" ? "" : v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No club</SelectItem>
                  {clubs.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingUser(null)}>Cancel</Button>
            <Button onClick={saveEditUser} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
