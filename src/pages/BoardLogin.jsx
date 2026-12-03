import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Gavel, Mail, Lock, Loader2, ShieldAlert } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import RegistrationVerification from "@/components/auth/RegistrationVerification";
import MfaFlow from "@/components/MfaFlow";
import { MfaScreen } from "@/components/MfaParts";
import { loginWithMfa } from "@/lib/authMfa";
import { BOARD_HOME, markBoardPortalTab } from "@/lib/boardPortal";
import { signInWithProvider } from "@/lib/authMfaFlow";
import BoardProviderSignIn from "@/components/board/BoardProviderSignIn";
import BoardSignInCompletion from "@/components/board/BoardSignInCompletion";

// /board-login — the board portal's own door.
// With a first-time link (?token=…) the member creates and confirms a password.
// Without one, board members sign in with the email on their board member card.
export default function BoardLogin() {
  const params = new URLSearchParams(window.location.search);
  const inviteToken = params.get("token") || "";
  const completing = params.get("complete") === "1";
  const completionPath = `/board-login?complete=1${inviteToken ? `&token=${encodeURIComponent(inviteToken)}` : ""}`;
  const [checking, setChecking] = useState(Boolean(inviteToken));
  const [member, setMember] = useState(null);
  const [invalidReason, setInvalidReason] = useState("");
  const [mode, setMode] = useState(inviteToken ? "setup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [showOtp, setShowOtp] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState(null);

  useEffect(() => {
    if (!inviteToken || completing) return;
    base44.functions
      .invoke("boardPortalAccess", { action: "checkToken", token: inviteToken })
      .then((res) => {
        const data = res.data || {};
        if (data.valid) {
          setMember(data);
          setEmail(data.email || "");
          if (data.account_exists || data.activated) setMode("signin");
          if (data.email_verified) {
            setNotice("Your email is already verified. Sign in with the password you created; another signup code will not be sent.");
          } else if (data.account_exists) {
            setNotice("An account already exists for this address. Sign in with the password you created — or use one of the sign-in buttons above if you set it up with Apple, Google or Microsoft.");
          }
        } else {
          setInvalidReason(
            data.reason === "expired"
              ? "This link has expired. Ask your board contact for a new one."
              : "This link is no longer valid. Ask your board contact for a new one."
          );
        }
      })
      .catch(() => setInvalidReason("We could not check this link. Please try again."))
      .finally(() => setChecking(false));
  }, []);

  // Every successful sign-in, including provider sign-in and MFA, must finish
  // server-side board authorization before the portal opens.
  const finishSetup = async () => {
    const res = await base44.functions.invoke("boardPortalAccess", { action: "completeSetup", token: inviteToken });
    if (!res.data?.success) throw new Error(res.data?.error || "We could not open the board portal.");
    markBoardPortalTab();
    window.location.assign(BOARD_HOME);
  };

  const handleProvider = async (provider) => {
    setError("");
    setLoading(true);
    try {
      await signInWithProvider(provider, completionPath);
    } catch (err) {
      setError(err.message || "We could not start secure sign-in. Please try again.");
      setLoading(false);
    }
  };

  const handleSetup = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    if (password !== confirmPassword) return setError("The two passwords do not match.");
    setLoading(true);
    try {
      await base44.auth.register({ email: email.trim().toLowerCase(), password });
      setOtpCode("");
      setShowOtp(true);
    } catch (err) {
      const message = err.message || "";
      if (/already|exists|registered/i.test(message)) {
        setMode("signin");
        setError("This email already has an account. Sign in below — or, if you never received the confirmation code, send a new one.");
      } else {
        setError(message || "We could not set up your password. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (verified) {
        await finishSetup();
        return;
      }
      const result = await base44.auth.verifyOtp({ email: email.trim().toLowerCase(), otpCode });
      if (result?.mfa_required) {
        setMfaChallenge(result);
        return;
      }
      if (result?.access_token) {
        base44.auth.setToken(result.access_token);
      } else {
        const login = await loginWithMfa(email.trim().toLowerCase(), password);
        if (login?.mfa_required) {
          setMfaChallenge(login);
          return;
        }
      }
      setVerified(true);
      await finishSetup();
    } catch (err) {
      setError(err.message || "That code did not work. Please check your email for the newest code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setLoading(true);
    try {
      await base44.auth.resendOtp(email.trim().toLowerCase());
      setOtpCode("");
    } catch (err) {
      setError(err.message || "Could not resend the code.");
    } finally {
      setLoading(false);
    }
  };

  // Sends a fresh confirmation code — the way back in for an account whose
  // first code never arrived.
  const handleSendCode = async () => {
    setError("");
    setLoading(true);
    try {
      await base44.auth.resendOtp(email.trim().toLowerCase());
      setOtpCode("");
      setShowOtp(true);
    } catch (err) {
      setError(err.message || "Could not send a new code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await loginWithMfa(email.trim().toLowerCase(), password);
      if (result?.mfa_required) {
        setMfaChallenge(result);
        return;
      }
      await finishSetup();
    } catch (err) {
      const message = err?.message || "";
      // The account exists but was never confirmed — send a new code and show
      // the code box instead of leaving the member stuck.
      if (/verify your email/i.test(message)) {
        try {
          await base44.auth.resendOtp(email.trim().toLowerCase());
          setOtpCode("");
          setShowOtp(true);
          setError("Your email is not confirmed yet. We just sent a fresh 6-digit code — enter it below.");
          return;
        } catch {
          setError("This email is not confirmed yet and no code could be sent to it. Ask your board contact to check the email address on your board member card.");
          return;
        }
      }
      setError(message || "That email and password did not match.");
    } finally {
      setLoading(false);
    }
  };

  if (completing) return <BoardSignInCompletion onComplete={finishSetup} />;

  if (mfaChallenge) {
    return (
      <MfaScreen>
        <MfaFlow challenge={mfaChallenge} returnTo={completionPath} />
      </MfaScreen>
    );
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
      </div>
    );
  }

  if (showOtp) {
    return (
      <RegistrationVerification
        email={email}
        signInPath="/board-login"
        code={otpCode}
        onCodeChange={setOtpCode}
        onVerify={handleVerify}
        onResend={handleResend}
        loading={loading}
        error={error}
        verified={verified}
        onRestart={() => {
          setShowOtp(false);
          setOtpCode("");
          setError("");
          setVerified(false);
        }}
      />
    );
  }

  if (inviteToken && !member) {
    return (
      <AuthLayout icon={ShieldAlert} title="Board portal" subtitle="This login link cannot be used">
        <p className="text-sm text-muted-foreground text-center">{invalidReason}</p>
        <p className="text-sm text-muted-foreground text-center mt-4">
          Already set up? <Link to="/board-login" className="text-primary font-medium hover:underline">Sign in instead</Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={Gavel}
      title="Board portal"
      subtitle={
        mode === "setup"
          ? "Create your password to open the board portal"
          : "Sign in with the email your board invitation was sent to"
      }
      footer={
        <span className="text-xs">
          Staff sign-in is separate. <Link to="/login" className="text-primary font-medium hover:underline">Go to staff login</Link>
        </span>
      }
    >
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>
      )}

      {notice && <p role="status" className="mb-4 rounded-lg bg-muted p-3 text-sm text-muted-foreground">{notice}</p>}

      <BoardProviderSignIn disabled={loading} onSignIn={handleProvider} />

      {mode === "setup" ? (
        <form onSubmit={handleSetup} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="board-email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
              <Input id="board-email" type="email" value={email} readOnly className="pl-10 h-12 bg-muted text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground">This is the email on your board member card.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="board-password">Create password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
              <Input
                id="board-password"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 h-12"
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="board-confirm">Confirm password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
              <Input
                id="board-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="pl-10 h-12"
                required
              />
            </div>
          </div>
          <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
            {loading ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</>) : "Continue"}
          </Button>
          <p className="text-xs text-muted-foreground text-center">
            Next we email you a 6-digit code to confirm this address.
          </p>
        </form>
      ) : (
        <form onSubmit={handleSignIn} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="board-signin-email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
              <Input
                id="board-signin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10 h-12"
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="board-signin-password">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
              <Input
                id="board-signin-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 h-12"
                required
              />
            </div>
          </div>
          <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
            {loading ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" />Signing in...</>) : "Sign in"}
          </Button>
          <p className="text-xs text-muted-foreground text-center">
            Forgot your password? <Link to="/forgot-password" className="text-primary font-medium hover:underline">Reset your password</Link>
          </p>
          {!member?.email_verified && <p className="text-xs text-muted-foreground text-center">
            Never received your confirmation code?{" "}
            <button type="button" disabled={loading || !email.trim()} onClick={handleSendCode} className="text-primary font-medium hover:underline disabled:opacity-50">
              Send a new one
            </button>
          </p>}
        </form>
      )}
    </AuthLayout>
  );
}