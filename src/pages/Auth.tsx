import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Fingerprint, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { PageMeta } from "@/components/PageMeta";
import {
  passkeysSupported,
  platformAuthenticatorAvailable,
  signInWithPasskey,
} from "@/lib/passkeys";
import { haptics } from "@/lib/haptics";
import { registerPushToken } from "@/lib/nativePush";
import {
  isNative,
  isBiometricAvailable,
  hasSavedBiometricCredentials,
  getBiometricCredentialsWithPrompt,
  saveBiometricCredentials,
  getBiometryLabel,
} from "@/lib/biometricAuth";
import MfaChallengeDialog from "@/components/MfaChallengeDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button as UIButton } from "@/components/ui/button";
import { isDeviceRemembered, rememberDevice } from "@/lib/mfaRemember";
import coachAthlete from "@/assets/coach-athlete.jpg";
import { useActiveClub } from "@/contexts/ActiveClubContext";

const GOLD = "hsl(var(--primary))";
const BG = "hsl(var(--background))";

export default function AuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [passkeyAvailable, setPasskeyAvailable] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioHasCreds, setBioHasCreds] = useState(false);
  const [bioLabel, setBioLabel] = useState("Face ID");
  const [bioLoading, setBioLoading] = useState(false);
  const [bioOfferOpen, setBioOfferOpen] = useState(false);
  const [mfaChallengeOpen, setMfaChallengeOpen] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useLanguage();
  const { reload: reloadActiveClub } = useActiveClub();

  const params = new URLSearchParams(window.location.search);
  const redirectTo = params.get("redirect");
  const inviteCode = params.get("invite");
  // `ic` is carried in the e-mail confirmation link so the invite survives
  // confirming the mail on a different device than the sign-up happened on.
  const carriedInviteCode = params.get("ic");
  const tab = params.get("tab");

  // Redirect legacy signup/invite entry points to the correct flows.
  // Athletes now only join via invitation link; coaches sign up on /signup/coach.
  useEffect(() => {
    if (carriedInviteCode) {
      try {
        sessionStorage.setItem("pending_invite_code", carriedInviteCode);
        localStorage.setItem("pending_invite_code", carriedInviteCode);
      } catch {}
    }
    if (inviteCode) {
      try { sessionStorage.setItem("pending_invite_code", inviteCode); } catch {}
      navigate(`/invite-signup?code=${encodeURIComponent(inviteCode)}`, { replace: true });
      return;
    }
    if (tab === "signup") {
      navigate("/signup/coach", { replace: true });
    }
  }, [inviteCode, carriedInviteCode, tab, navigate]);


  useEffect(() => {
    (async () => {
      if (!passkeysSupported()) return;
      const ok = await platformAuthenticatorAvailable();
      setPasskeyAvailable(ok);
    })();
  }, []);

  useEffect(() => {
    (async () => {
      if (!isNative()) return;
      const avail = await isBiometricAvailable();
      setBioAvailable(avail);
      if (avail) {
        setBioLabel(await getBiometryLabel());
        setBioHasCreds(await hasSavedBiometricCredentials());
      }
    })();
  }, []);

  const applyPendingInviteAndPush = async () => {
    const pendingInvite =
      sessionStorage.getItem("pending_invite_code") ||
      localStorage.getItem("pending_invite_code");
    if (pendingInvite) {
      // Always clear the stored code first: a stale/expired code must never be
      // able to block a successful sign-in on every retry.
      sessionStorage.removeItem("pending_invite_code");
      try { localStorage.removeItem("pending_invite_code"); } catch {}
      const { data, error } = await supabase.rpc("apply_invite_to_my_profile" as any, { _code: pendingInvite });
      const result = data as { ok?: boolean; error?: string } | null;
      if (error || !result?.ok) {
        console.error("apply invite failed", error ?? result?.error);
        // Surface the problem, but let the user into the app anyway.
        toast({
          title: t("error"),
          description: t("inviteErrInvalidDesc"),
          variant: "destructive",
        });
      } else {
        // The club was loaded when the session started, before the invite was
        // applied. Load it again so the first screen already knows the club
        // and its sport.
        await reloadActiveClub();
      }
    }
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) await registerPushToken(user.id);
    } catch { /* non-blocking */ }
  };


  const handleBiometricLogin = async () => {
    setBioLoading(true);
    haptics.tap();
    try {
      const creds = await getBiometricCredentialsWithPrompt(
        t("authBiometricLogin").replace("{label}", bioLabel)
      );
      if (!creds) throw new Error(t("authBiometricNoCreds"));
      const { error } = await supabase.auth.signInWithPassword({
        email: creds.email,
        password: creds.password,
      });
      if (error) throw error;
      await applyPendingInviteAndPush();
      navigate(redirectTo || "/dashboard");
    } catch (e: any) {
      toast({
        title: t("error"),
        description: e?.message || t("authBiometricFailed"),
        variant: "destructive",
      });
    } finally {
      setBioLoading(false);
    }
  };

  const handlePasskeyLogin = async () => {
    setPasskeyLoading(true);
    haptics.tap();
    try {
      await signInWithPasskey(email || undefined);
      await applyPendingInviteAndPush();
      navigate(redirectTo || "/dashboard");
    } catch (e: any) {
      toast({ title: t("passkeyLoginFailed"), description: e?.message, variant: "destructive" });
    } finally {
      setPasskeyLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      toast({ title: t("error"), description: t("email"), variant: "destructive" });
      return;
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast({ title: t("resetLinkSent"), description: t("resetLinkSentDesc") });
    } catch (err: any) {
      toast({ title: t("error"), description: err.message, variant: "destructive" });
    }
  };

  const completeLogin = async () => {
    await applyPendingInviteAndPush();
    // Offer to save credentials for biometric login — in-app card, never a
    // browser dialog, and a "not now" is remembered.
    if (bioAvailable && !bioHasCreds && localStorage.getItem("bio_offer_declined") !== "1") {
      setBioOfferOpen(true);
      return;
    }
    navigate(redirectTo || "/dashboard");
  };

  const acceptBiometricOffer = async () => {
    try {
      await saveBiometricCredentials(email, password);
      setBioHasCreds(true);
    } catch { /* ignore */ }
    setBioOfferOpen(false);
    navigate(redirectTo || "/dashboard");
  };

  const declineBiometricOffer = () => {
    localStorage.setItem("bio_offer_declined", "1");
    setBioOfferOpen(false);
    navigate(redirectTo || "/dashboard");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      // Check if MFA is required
      try {
        const { data, error: mfaErr } = await supabase.auth.mfa.listFactors();
        if (mfaErr) throw mfaErr;
        const verified = (data?.all || []).find((f: any) => f.status === "verified");
        if (verified) {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user || !isDeviceRemembered(user.id)) {
            setMfaFactorId(verified.id);
            setMfaChallengeOpen(true);
            return;
          }
        }
      } catch (mfaErr: any) {
        console.error("mfa check failed", mfaErr);
        // Continue login even if MFA check fails; backend will enforce if configured.
      }

      await completeLogin();
    } catch (err: any) {
      const msg = String(err?.message ?? "");
      const isPreviewProxyFailure =
        msg.toLowerCase().includes("load failed") || msg.toLowerCase().includes("failed to fetch");
      toast({
        title: t("error"),
        description: isPreviewProxyFailure
          ? t("authNetworkPreviewError")
          : msg,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    height: 46,
    padding: "0 14px",
    borderRadius: 8,
    background: "hsl(var(--background))",
    border: "1px solid hsl(var(--input))",
    color: "hsl(var(--foreground))",
    fontSize: 15,
    outline: "none",
  };
  const labelStyle: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 600,
    color: "hsl(var(--muted-foreground))",
    marginBottom: 6,
    display: "block",
  };

  return (
    <div className="theme-public-light" style={{ minHeight: "100vh", background: BG, color: "hsl(var(--foreground))" }}>
      <PageMeta
        title="Log ind – Sportstalent"
        description="Log ind på din Sportstalent-konto."
        noindex
      />

      <nav
        style={{
          padding: "0 32px",
          height: 60,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid hsl(var(--border))",
        }}
      >
        <div
          onClick={() => navigate("/")}
          style={{ fontSize: 20, fontWeight: 900, letterSpacing: 0, cursor: "pointer" }}
        >
          Sports<span style={{ color: GOLD }}>talent</span>
        </div>
        <LanguageSwitcher />
      </nav>

      <div style={{ maxWidth: 440, margin: "0 auto", padding: "48px 24px 80px" }}>
        <h1
          style={{
            fontSize: 32,
            fontWeight: 900,
            letterSpacing: 0,
            textAlign: "center",
            marginBottom: 32,
          }}
        >
          {t("signInToAccount")}
        </h1>

        {passkeyAvailable && (
          <>
            <UIButton
              type="button"
              onClick={handlePasskeyLogin}
              disabled={passkeyLoading}
              style={{
                width: "100%",
                height: 46,
                borderRadius: 8,
                background: "hsl(var(--primary) / 0.08)",
                border: "1px solid hsl(var(--primary) / 0.25)",
                color: GOLD,
                fontWeight: 700,
                fontSize: 14,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                marginBottom: 16,
              }}
            >
              {passkeyLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Fingerprint className="h-4 w-4" /> {t("continueWithFaceId")}
                </>
              )}
            </UIButton>
            <div style={{ textAlign: "center", fontSize: 11, color: "hsl(var(--muted-foreground))", marginBottom: 16, letterSpacing: "0.1em" }}>
              {t("usePasswordInstead")}
            </div>
          </>
        )}

        {bioAvailable && bioHasCreds && !passkeyAvailable && (
          <>
            <UIButton
              type="button"
              onClick={handleBiometricLogin}
              disabled={bioLoading}
              style={{
                width: "100%",
                height: 46,
                borderRadius: 8,
                background: "hsl(var(--primary) / 0.08)",
                border: "1px solid hsl(var(--primary) / 0.25)",
                color: GOLD,
                fontWeight: 700,
                fontSize: 14,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                marginBottom: 16,
              }}
            >
              {bioLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Fingerprint className="h-4 w-4" /> {t("authBiometricLogin").replace("{label}", bioLabel)}
                </>
              )}
            </UIButton>
            <div style={{ textAlign: "center", fontSize: 11, color: "hsl(var(--muted-foreground))", marginBottom: 16, letterSpacing: "0.1em" }}>
              {t("usePasswordInstead")}
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={labelStyle}>{t("email")}</label>
            <input
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              style={inputStyle}
            />
          </div>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>{t("password")}</label>
              <UIButton
                type="button"
                onClick={handleForgotPassword}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "hsl(var(--muted-foreground))",
                  fontSize: 12,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                {t("forgotPassword")}
              </UIButton>
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={6}
              autoComplete="current-password"
              style={inputStyle}
            />
          </div>

          <UIButton
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              height: 48,
              borderRadius: 8,
              border: "none",
              background: GOLD,
              color: "hsl(var(--primary-foreground))",
              fontWeight: 800,
              fontSize: 15,
              cursor: loading ? "not-allowed" : "pointer",
              marginTop: 8,
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? t("pleaseWait") : t("signIn")}
          </UIButton>
        </form>

        {/* Coach / club sign-up CTA */}
        <div
          style={{
            marginTop: 32,
            padding: "20px 20px 22px",
            borderRadius: 8,
            background: "hsl(var(--muted))",
            border: "1px solid hsl(var(--border))",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 6 }}>
            {t("authCoachCtaTitle" as any)}
          </div>
          <div style={{ fontSize: 13, color: "hsl(var(--muted-foreground))", marginBottom: 14, lineHeight: 1.5 }}>
            {t("authCoachCtaBody" as any)}
          </div>
          <UIButton
            type="button"
            onClick={() => navigate("/signup/coach")}
            style={{
              width: "100%",
              height: 44,
              borderRadius: 8,
              border: "none",
              background: GOLD,
              color: "hsl(var(--primary-foreground))",
              fontWeight: 800,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            {t("authCoachCtaButton" as any)}
          </UIButton>
        </div>

        <p style={{ textAlign: "center", fontSize: 12, color: "hsl(var(--muted-foreground))", marginTop: 20, lineHeight: 1.5 }}>
          {t("authAthleteHint" as any)}
        </p>

        <div
          style={{
            marginTop: 40,
            borderRadius: 8,
            overflow: "hidden",
            border: "1px solid hsl(var(--border))",
          }}
        >
          <img
            src={coachAthlete}
            alt={t("authLoginImageAlt")}
            style={{ width: "100%", display: "block" }}
          />
        </div>

        <Dialog open={bioOfferOpen} onOpenChange={(o) => { if (!o) declineBiometricOffer(); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("authEnableBiometricPrompt").replace("{label}", bioLabel)}</DialogTitle>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <UIButton variant="ghost" onClick={declineBiometricOffer}>{t("notNow")}</UIButton>
              <UIButton onClick={() => void acceptBiometricOffer()}>{t("save")}</UIButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {mfaFactorId && (


          <MfaChallengeDialog
            open={mfaChallengeOpen}
            factorId={mfaFactorId}
            onVerified={async (remember) => {
              if (remember) {
                try {
                  const { data: { user } } = await supabase.auth.getUser();
                  if (user) rememberDevice(user.id);
                } catch { /* ignore */ }
              }
              setMfaChallengeOpen(false);
              setMfaFactorId(null);
              try {
                await completeLogin();
              } catch (error) {
                toast({
                  title: t("error"),
                  description: error instanceof Error ? error.message : t("inviteErrInvalidDesc"),
                  variant: "destructive",
                });
              }
            }}
            onCancel={() => {
              setMfaChallengeOpen(false);
              setMfaFactorId(null);
              supabase.auth.signOut();
            }}
          />
        )}
      </div>
    </div>
  );
}
